-- ============================================================
-- Mtropy Phase 3B — Supabase PostgreSQL Schema, RLS & Atomic RPC
-- Supabase Dashboard -> SQL Editor -> New Query에 붙여넣고 Run 실행
-- ============================================================

-- 1. 연도/테마별 행성 테이블 (기본 12면체, 커스텀 이름 지원)
create table if not exists public.planets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  year int not null,
  name text not null default '',
  polyhedron_type int not null default 12 check (polyhedron_type in (12, 32, 42, 92)),
  orbit_radius real not null default 15.2,
  theme_color text not null default '#d4af37',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. 행성 타일(영화) 테이블
-- tile_index 0..9 = TOP 10 순위 타일 (rank 1..10)
-- tile_index 10..91 = 일반 기록 타일 (rank NULL)
create table if not exists public.movie_tiles (
  id uuid primary key default gen_random_uuid(),
  planet_id uuid not null references public.planets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tile_index int not null check (tile_index >= 0 and tile_index < 92),
  is_pentagon boolean not null default false,
  rank int check (rank is null or (rank >= 1 and rank <= 10)),
  tmdb_id int not null,
  title text not null,
  image_url text not null,
  backdrop_url text,
  image_crop jsonb,
  rating real check (rating is null or (rating >= 0 and rating <= 5)),
  review text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (planet_id, tile_index)
);

-- 3. 조회 성능 인덱스
create index if not exists idx_planets_user_year
  on public.planets(user_id, year);

create index if not exists idx_movie_tiles_planet_tile
  on public.movie_tiles(planet_id, tile_index);

-- 4. RLS (Row Level Security) 활성화 및 소유자 전용 정책
alter table public.planets enable row level security;
alter table public.movie_tiles enable row level security;

drop policy if exists "planets_owner_all" on public.planets;
create policy "planets_owner_all" on public.planets
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "movie_tiles_owner_all" on public.movie_tiles;
create policy "movie_tiles_owner_all" on public.movie_tiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. 도미노 순위 밀림 / TOP 10 배치 시 (planet_id, tile_index) 유니크 충돌 방지용
--    단일 트랜잭션 원자적 동기화 RPC (security invoker -> RLS 그대로 준수)
create or replace function public.sync_planet_tiles(
  p_planet_id uuid,
  p_tiles jsonb
)
returns void
language plpgsql
security invoker
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.planets
    where id = p_planet_id and user_id = v_uid
  ) then
    raise exception 'Planet not found or access denied';
  end if;

  -- 단일 트랜잭션 내에서 교체하므로 다중 타일 밀림 시 유니크 제약 위반이 발생하지 않음
  delete from public.movie_tiles
  where planet_id = p_planet_id and user_id = v_uid;

  if jsonb_typeof(p_tiles) = 'array' and jsonb_array_length(p_tiles) > 0 then
    insert into public.movie_tiles (
      planet_id,
      user_id,
      tile_index,
      is_pentagon,
      rank,
      tmdb_id,
      title,
      image_url,
      backdrop_url,
      image_crop,
      rating,
      review,
      updated_at
    )
    select
      p_planet_id,
      v_uid,
      (elem->>'tile_index')::int,
      coalesce((elem->>'is_pentagon')::boolean, ((elem->>'tile_index')::int < 12)),
      case
        when (elem->>'tile_index')::int < 10 then ((elem->>'tile_index')::int + 1)
        else null
      end,
      (elem->>'tmdb_id')::int,
      elem->>'title',
      elem->>'image_url',
      nullif(elem->>'backdrop_url', ''),
      case
        when elem->'image_crop' is null or elem->'image_crop' = 'null'::jsonb then null
        else elem->'image_crop'
      end,
      case
        when elem->>'rating' is null or elem->>'rating' = '' then null
        else (elem->>'rating')::real
      end,
      coalesce(elem->>'review', ''),
      now()
    from jsonb_array_elements(p_tiles) as elem;
  end if;

  update public.planets
  set updated_at = now()
  where id = p_planet_id and user_id = v_uid;
end;
$$;

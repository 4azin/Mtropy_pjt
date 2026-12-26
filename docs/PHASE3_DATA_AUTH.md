# Phase 3: 실제 데이터 연동 (3A 로컬 프로토타입 완성 → 3B Supabase & 진화)

> 상위 컨텍스트: [GUIDE.md](../GUIDE.md)  
> 선행 단계: [PHASE2_2D_RANKING.md](./PHASE2_2D_RANKING.md)

## 목표
Phase 3을 **3A(1차 프로토타입 완성)**와 **3B(클라우드 동기화 & 행성 진화)** 두 단계로 나눈다.  
먼저 **Phase 3A**에서 로그인 없이도 실제 한국어 영화 검색(TMDB), 순위 고민 없는 빠른 기록, 상세 수정·삭제, `localStorage` 새로고침 복원을 완성해 핵심 제품 가설을 조기 검증한 뒤, **Phase 3B**에서 Supabase Auth/DB와 행성 규격 진화를 연결한다.

---

## Phase 3A: TMDB 검색, 빠른 기록 & `localStorage` 영속성 *(1차 프로토타입 종료 지점)*

### 1. 첫 사용자 온보딩 & 빠른 기록 흐름 (핵심 UX)
평소 영화를 보고 기록할 때 "몇 위에 넣어야 하지?"를 먼저 고민하지 않도록 기록 마찰을 최소화한다.

- **첫 방문 자동 초기화:**
  - `localStorage`에 저장된 사용자 데이터가 없으면 **현재 연도(2026)의 32면체 행성 1개를 자동 생성**한다.
  - 연도 이동(태양계 탐색) 경험을 체험할 수 있도록 **이전 연도 샘플 행성 1개(예: 2025, 읽기/체험용)**를 함께 두거나 온보딩 안내로 제공한다.
  - 올해 행성이 비어 있을 때 화면 하단에 *"올해 본 첫 영화를 기록해 행성을 채워보세요"* 미니멀 가이드 1줄을 표시한다.
- **첫 화면 `[+ 영화 기록]` 빠른 추가 플로우:**
  1. 첫 화면 HUD(태양계/행성 포커스 모두 접근 가능)의 **`[+ 영화 기록]`** 탭 → `MovieSearchModal` 오픈.
  2. 영화 제목 검색(300ms 디바운스) → 영화 선택 시 **기본 스틸컷(`backdrop_path`, 없으면 `poster_path`)으로 올해 행성의 가장 앞선 빈 슬롯(`min empty tileIndex`)에 즉시 저장**.
  3. 저장 직후 **3D 행성이 방금 채워진 타일의 법선(`normal`) 방향으로 자동 회전**해 기록의 보상을 바로 보여준다.
  4. 하단 미니멀 토스트로 **`"올해 N번째 영화로 기록됨 · 순위는 2D 순위판에서 변경 가능"`** + **`[감상 남기기]`** 버튼 표시 (별점·한줄평은 원할 때 바로 입력하거나 나중에 타일을 열어 작성).
- **특정 슬롯 지정 추가 (기존 경로 유지):**
  - 3D 포커스 모드에서 빈 타일 1탭 또는 2D `VIEW` 모드에서 빈 슬롯 1탭 시에는 해당 `tileIndex`에 직접 영화가 저장되도록 지원.

### 2. TMDB API 클라이언트 (`src/lib/tmdb.ts`)
- 인증: `Authorization: Bearer ${import.meta.env.VITE_TMDB_ACCESS_TOKEN}` 헤더 사용.
- 주요 함수:
  - `searchMovies(query: string)`: `GET /3/search/movie?query=...&language=ko-KR&include_adult=false`
  - `getMovieImages(tmdbId: number)`: 해당 영화의 `backdrop_path`(가로형 스틸컷)와 `poster_path`(포스터) 후보 반환.
- 이미지 URL 헬퍼:
  - 기본 타일용: `https://image.tmdb.org/t/p/w300${path}` (모바일 메모리 절약)
  - 상세 모달용: `https://image.tmdb.org/t/p/w500${path}`
  - 육각 타일은 가로형 스틸컷(`backdrop_path`)을 기본 추천하되, 없으면 `poster_path`로 폴백하고 상세 모달에서 사용자가 이미지 후보를 바꿀 수 있게 한다.
  - 모든 `<img>` 및 텍스처 로딩에 `crossOrigin="anonymous"` 필수.

### 3. 타일 상세 / 수정 모달 (`src/components/modal/TileDetailModal.tsx`)
- 2D `VIEW` 모드에서 채워진 타일 1탭(또는 3D 포커스 타일 미리보기 토스트 탭) 시 오픈.
- 표시 및 편집 항목: 영화 제목, 현재 순위(`#N`), 이미지 교체(스틸컷/포스터 선택), 별점(`0.5`점 단위), 짧은 한줄평, 타일 삭제 버튼.

### 4. `localStorage` 영속성 (`src/lib/storage.ts`)
- `useCineStore`의 `planets` 상태를 `localStorage`에 자동 저장·복원한다(버전 키 포함, 예: `mtropy_state_v1`).
- 영화 추가, 이미지·별점·한줄평 수정, 삭제, 2D Tap-to-Swap 결과가 브라우저 새로고침 후에도 100% 복원되어야 한다.

### Phase 3A 완료 조건 (1차 프로토타입 사용자 테스트 기준)
- [ ] 첫 방문 시 올해(2026) 32면체 행성이 자동 생성되고, `[+ 영화 기록]`으로 검색 → 탭 한 번에 기본 이미지로 저장되며 방금 채워진 타일이 3D 행성 정면으로 보인다.
- [ ] **핵심 사용자 테스트 통과:** *"올해 본 영화 세 편을 담고, 가장 좋았던 한 편을 1위로 바꾼 뒤, 앱을 새로고침해 그 영화의 한줄평을 찾아 수정하는"* 흐름이 로그인 없이 막힘 없이 완료된다.
- [ ] 상세 보기(`VIEW`)와 순위 편집(`EDIT`) 사이에 제스처 혼동이 발생하지 않는다.

---

## Phase 3B: Supabase Auth/DB 동기화 & 행성 규격 진화

### 1. Supabase 연동 & 데이터 매핑 (`src/lib/supabase.ts`, `src/lib/mappers.ts`)
- **매퍼 분리 (`mappers.ts`):** DB의 `snake_case`(`planet_id`, `tile_index`, `is_pentagon`, `tmdb_id`, `image_url`, `polyhedron_type`, `orbit_radius`, `theme_color`)와 앱의 `camelCase`(`MovieTile`, `Planet`) 간 변환 전담.
- **게스트(`localStorage`) → 로그인 동기화:**
  - 비로그인 상태에서는 Phase 3A의 `localStorage` 모드로 그대로 사용.
  - 상단 프로필 아이콘에서 Google/Kakao 로그인 시 기존 로컬 기록을 Supabase DB로 안전하게 이관/병합한다.
- **낙관적 업데이트 (Optimistic UI):**
  - 타일 추가, 수정, 삭제, 2D 순위 Swap 시 Zustand 상태를 먼저 즉시 업데이트하고, 백그라운드에서 Supabase `upsert`/`delete` 수행. 실패 시 이전 상태로 롤백 + 에러 토스트.
- **Swap DB 충돌 방지:**
  - `(planet_id, tile_index)` 유니크 제약 때문에 두 타일을 직접 Swap 업데이트하면 일시적 충돌이 발생할 수 있다. 두 타일을 교환할 때는 트랜잭션/RPC 또는 임시 슬롯/순차 업데이트 패턴으로 유니크 위반 에러가 나지 않게 처리한다.

### 2. 새 연도 행성 생성 & 행성 규격 진화 (`CreatePlanetModal.tsx`)
- **새 연도 행성 생성:** 하단 타임라인의 `[+ NEW]` 탭 시 연도, 초기 규격(`12 | 32 | 42 | 92`, 기본 `32`), 행성 대기 색상 선택 후 생성.
- **행성 규격 진화 (Upgrade Polyhedron):**
  - 현재 행성의 빈 칸이 모두 차거나 사용자가 설정에서 업그레이드를 요청하면 `12 → 32 → 42 → 92`로 `polyhedronType` 변경.
  - `GUIDE.md` 규칙에 따라 **기존 영화의 `tileIndex`와 `rank`는 전 구간 그대로 보존**되며, TOP 12 오각형(`0..11`)은 구면 중심 위치를 유지하고 13위 이후 육각형은 새 격자에 맞춰 자연스럽게 재배치된다.

### Phase 3B 완료 조건 (DoD)
- [ ] Google/Kakao 로그인 시 기존 `localStorage` 기록이 유실 없이 Supabase DB에 동기화되고, 다른 기기/브라우저에서도 동일하게 복원된다.
- [ ] 2D 순위판에서 두 영화의 순위를 Swap한 뒤 새로고침해도 `(planet_id, tile_index)` 유니크 제약 에러 없이 바뀐 순위가 유지된다.
- [ ] 행성 규격을 `32 → 42` 또는 `42 → 92`로 확장해도 기존 영화들의 순위(`rank`)와 오각형 TOP 12 배치가 깨지지 않는다.

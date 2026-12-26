# Mtropy — Vibe Coding Main Guide (Always Reference)

## 1. 프로젝트 개요
- **서비스명:** Mtropy (가칭) — 나만의 영화 태양계 3D 아카이브 & 랭킹 시뮬레이터
- **타겟 환경:** 모바일 웹 우선 (Mobile-First SPA, 세로 화면 9:16 기준, `100dvh`)
- **핵심 콘셉트:** 매년 본 영화를 오각·육각 타일로 채워 '연도별 행성'을 만들고, 해가 쌓일수록 '나만의 태양계'를 완성해 가는 인터랙티브 웹 앱.
- **핵심 사용 주기 (3-Cycle UX):**
  1. **평소 (간편 기록):** 순위나 행성 구조를 고민하지 않고 `[+ 영화 기록]`으로 바로 저장 → 내 행성 표면에 타일이 즉시 채워지는 보상 체감.
  2. **가끔 (회고·감상):** 3D 태양계와 행성을 돌려보며 과거 기록과 한줄평을 다시 찾아봄.
  3. **연말 (선정·결산):** 2D 순위판(`ALL GRID` / `TOP 10 삼각형`)에서 순위를 다듬고 올해의 TOP 10을 완성·공유.

## 2. 비주얼 톤앤매너 (필수 준수)
- **무드:** 실제 천체 시뮬레이터처럼 절제되고 과학적인 다크 우주 공간.
- **금지 사항:** 과장된 게임 UI, 애니메이션풍 그래픽, 두꺼운 박스 테두리, 과도한 네온 글로우.
- **디테일:** 매트 다크 우주 배경(`#05070d`), 1px 얇은 궤도선, 미니멀한 모노스페이스/산세리프 HUD, 태양의 자연스러운 발광 및 광원.
- **첫 화면 미감 기준:** 더미 행성 3개가 꽉 찬 화면뿐 아니라, **32칸 중 단 1칸만 채워진 신규 유저의 행성**에서도 방금 기록한 영화가 또렷하고 매력적으로 보여야 함.

## 3. 고정 기술 스택
- **Core:** Vite + React + TypeScript + Tailwind CSS v4
- **3D:** Three.js, `@react-three/fiber` (R3F), `@react-three/drei`
- **Gesture / Motion / DnD:** `@use-gesture/react`, `framer-motion`, `@dnd-kit/core` *(Phase 4 드래그 편집용, `@dnd-kit/sortable` 사용 금지)*
- **State / Export:** Zustand, `html-to-image` *(Phase 4 PNG 공유용)*
- **Backend / API:** TMDB API v3 (`Bearer` v4 토큰 사용), Supabase (PostgreSQL + Auth — Phase 3B)

## 4. 핵심 도메인 규칙 & 3D↔2D 고정 매핑
1. **태양 (Sun):** 태양계 원점 `(0, 0, 0)`에 배치하며 모든 행성보다 반지름이 최소 2.5배 이상 커야 함. (내부 콘텐츠는 추후 확장 예정이므로 MVP는 시각적 코어만 구현)
2. **골드버그 다면체 규격 (엔진 4단계 / 1차 프로토타입은 32면체 노출):**
   - 엔진 허용 규격: `12` (오각 12), `32` (오각 12 + 육각 20), `42` (오각 12 + 육각 30), `92` (오각 12 + 육각 80).
   - **금지:** `hexasphere.js` 등 구형 외부 패키지 사용 금지. 반드시 `src/geometry/goldberg.ts`에 순수 Three.js 수학 알고리즘으로 구현.
   - **단계적 노출:** `goldberg.ts` 엔진은 처음부터 4종을 모두 지원하되, **1차 프로토타입(Phase 1~3A)에서는 초기 행성을 `32면체`로 고정**하고 규격 선택 및 자동 진화 UI는 Phase 3B에서 제공한다.
3. **TOP 10 순위 타일 vs 일반 기록(Archive) 분리 규칙:**
   - 모든 영화에 강제로 순위를 매기지 않는다.
   - `tile_index` **`0 ~ 9`**는 **TOP 10 순위 타일** (`rank = tile_index + 1`, 1~10위)이며 3D 행성 최상단(북극 `#1` 포함) 샴페인 골드 테두리로 강조된다.
   - `tile_index` **`10 ~ (N-1)`**은 **일반 기록 타일 (순위 없음 / Archive)**이며, UI에 순위 번호를 붙이지 않는다. (일반 기록 할당 순서는 북반구 상단 육각형 `12..(N-1)`부터 채운 뒤 `10, 11`을 사용해 첫 기록이 행성 정면 상단에 보이게 한다.)
   - **규격 진화(`12 → 32 → 42 → 92`) 시 보존 범위 구분:**
     - **TOP 10 순위 및 오각형 중심 위치 보존:** `0 ~ 9` TOP 10은 순위와 3D 구면 중심 방향을 모두 유지한다 *(단, 32면체는 Class II 구조이므로 오각형 자체의 회전각만 36° 달라짐)*. 일반 기록 육각형(`12 ~ N-1`)은 새 격자 구조에 맞춰 자연스럽게 확장·재배치된다.
4. **영화 기록 선택 규칙 (순위 부담 제거):**
   - `[+ 영화 기록]` 시 사용자는 **`[그냥 기록하기]`**(순위 없이 일반 기록 빈칸에 즉시 저장) 또는 **`[TOP 10 순위 타일에 넣기]`**(삼각형 순위판 + 분리된 타일 배치 스테이지에서 원하는 칸에 직접 드래그/탭 배치) 중 선택한다.
   - 일반 기록으로 저장한 영화도 나중에 타일 상세 모달의 **`[TOP 10 순위 타일로 이동]`**을 통해 언제든 TOP 10 배치 스테이지로 올려 순위를 매길 수 있다.
   - TOP 10에 삽입 시 변경되는 칸부터 뒤 순위들은 한 칸씩 뒤로 밀리며 빈 칸이 있으면 채우고 멈춘다. TOP 10이 10/10 꽉 찬 경우 밀려난 `#10`위는 유실되지 않고 자동으로 일반 기록 빈 칸으로 이동한다.
5. **타일 이미지 규칙:** 영화 포스터 비율을 강제하지 않고 육각/오각 타일에 꽉 차게(`cover`) 크롭한다.

## 5. 개발 로드맵 요약 (1차 프로토타입 종료 지점 = Phase 3A)

| 단계 | 문서 | 핵심 범위 | 검증 목적 |
| :--- | :--- | :--- | :--- |
| **Phase 1** | [PHASE1_3D_CORE.md](./docs/PHASE1_3D_CORE.md) | `goldberg.ts` 4종(32면체 Edge Flip), 32면체 노출, 3D 태양계, 실제 샘플 이미지(1/5/15/32편), 모바일 제스처 | 만지는 재미 · 시각 밀도 · 모바일 60fps |
| **Phase 2** | [PHASE2_2D_RANKING.md](./docs/PHASE2_2D_RANKING.md) | 3D↔2D 전환, `TOP 10 삼각형` + `ALL GRID`, 조회/편집 모드 분리, Tap-to-Swap | 순위 정리 · TOP 10 결산 경험 |
| **Phase 3A** | [PHASE3_DATA_AUTH.md](./docs/PHASE3_DATA_AUTH.md) | ***(1차 프로토타입 완료)*** TMDB 검색, `localStorage` 영속성, 빠른 기록, 상세 수정/삭제, 첫 사용자 온보딩 | 평소 기록 → 회고 → 순위 편집 전체 루프 |
| **Phase 3B** | [PHASE3_DATA_AUTH.md](./docs/PHASE3_DATA_AUTH.md) | Supabase Auth/DB 동기화, Swap 충돌 방지 RPC, 새 연도 행성 생성·규격 진화 UI | 장기 아카이브 · 멀티 디바이스 |
| **Phase 4** | [PHASE4_POLISH_DEPLOY.md](./docs/PHASE4_POLISH_DEPLOY.md) | `TOP 16 마름모`, `@dnd-kit` 드래그 Swap, PNG 공유, Texture Atlas 최적화, Vercel 배포 | 완성도 · 바이럴 공유 · 대용량 확장성 |

> 모바일 성능 병목이 발견될 경우 필요한 WebGL 최적화는 Phase 4를 기다리지 않고 Phase 1부터 즉시 선반영한다.

## 6. 모바일 WebGL & CORS 필수 방어 규칙
- **GPU 과부하 방지:** `<Canvas dpr={[1, 2]} gl={{ antialias: true, powerPreference: 'high-performance' }}>` 필수 적용.
- **OS 기본 롱프레스 차단:** 3D 캔버스 및 타일 요소에 `touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;` 필수 적용.
- **CORS(Tainted Canvas) 방지:** 프로젝트 내 **모든** TMDB `<img>` 태그, `new Image()`, Three.js `TextureLoader`에 반드시 `crossOrigin="anonymous"`를 일관 적용한다. (하나라도 누락되면 브라우저 캐시 충돌로 WebGL 텍스처 및 PNG 캡처가 실패함)

## 7. 공통 TypeScript 계약 (`src/types/cinema.ts`)
모든 Phase에서 아래 타입을 단일 진실 공급원(SSOT)으로 사용한다. (필드명 임의 변경 금지)

```ts
export type PolyhedronType = 12 | 32 | 42 | 92;
export type ViewMode = 'SOLAR_SYSTEM' | 'PLANET_FOCUS' | 'UNFOLD_2D';
export type RankingLayout = 'TOP10_TRIANGLE' | 'TOP16_DIAMOND' | 'ALL_GRID';
export type UnfoldInteractionMode = 'VIEW' | 'EDIT'; // VIEW: 탭=상세, EDIT: 탭=Tap-to-Swap(Phase 4 드래그 포함)

export interface MovieTile {
  id: string;
  planetId: string;
  tileIndex: number;      // 0..9 = TOP 10 순위 타일, 10..N-1 = 일반 기록(순위 없음)
  isPentagon: boolean;    // tileIndex < 12 (3D 기하학 구분)
  rank?: number;          // 1..10 (tileIndex < 10일 때만 부여, 일반 기록은 undefined)
  tmdbId: number;
  title: string;
  imageUrl: string;       // TMDB w300 또는 w500 URL (Phase 1은 로컬 샘플 이미지)
  rating?: number;        // 0.0 ~ 5.0
  review?: string;
}

export interface Planet {
  id: string;
  year: number;
  polyhedronType: PolyhedronType;
  orbitRadius: number;
  themeColor: string;
  tiles: Record<number, MovieTile>; // key = tileIndex
}
```

## 8. 표준 디렉토리 구조
```text
src/
├── types/cinema.ts              # 공통 타입 (SSOT)
├── store/useCineStore.ts        # Zustand 전역 스토어 (Phase 3A: localStorage 영속성)
├── geometry/goldberg.ts         # 순수 Three.js 다면체(12/32/42/92) 생성기
├── components/
│   ├── canvas/                  # 3D 씬 (SolarScene, SunMesh, PlanetMesh, CameraRig)
│   ├── hud/                     # 3D 위 오버레이 HUD (상단 바, 빠른 기록 CTA, 연도 타임라인, 롱프레스 링)
│   ├── ranking/                 # 2D 순위판 (UnfoldOverlay, HexTile, Triangle/All + Phase 4 Diamond)
│   └── modal/                   # 빠른 영화 검색/기록, 타일 상세/수정, 행성 생성, 로그인 모달
├── lib/
│   ├── tmdb.ts                  # Phase 3A: TMDB API 클라이언트
│   ├── storage.ts               # Phase 3A: localStorage 영속성 헬퍼
│   ├── supabase.ts              # Phase 3B: Supabase 클라이언트
│   ├── mappers.ts               # Phase 3B: DB(snake_case) <-> App(camelCase) 변환기
│   └── textureAtlas.ts          # Phase 4: Canvas Texture Atlas 빌더
└── data/mockPlanets.ts          # Phase 1~2 개발용 실제 이미지 기반 샘플 데이터
```

## 9. AI 코딩 에이전트 작업 원칙
- 요청받은 `docs/PHASE*.md`의 범위만 구현하고, 이후 Phase의 코드나 불필요한 추상화를 미리 작성하지 말 것.
- 3D 애니메이션 루프(`useFrame`) 안에서 React `setState` 호출을 금지하고 `ref` 또는 `useCineStore.getState()`를 사용할 것.

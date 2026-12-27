# Mtropy — 3D Cinema Solar Archive

> 영화 한 편을 기록할 때마다 나만의 다면체 행성 표면이 채워지는 **모바일 퍼스트 3D 영화 아카이브 & TOP 10 랭킹 웹앱**

- **Live (Production):** https://mtropy.vercel.app
- **Repository:** https://github.com/4azin/Mtropy_pjt
- **Design Tone:** 차분한 다크 우주관측소(`#05070d`), 1px 헤어라인 궤도선, 절제된 샴페인 골드(`#d4af37`) 강조

---

## 1. 핵심 기능

| 영역 | 주요 기능 |
| --- | --- |
| **3D 태양계 & 다면체 행성** | • 태양(fBM 셰이더 + 프레넬 코로나) 주위를 공전하는 연도/테마별 골드버그 다면체 행성<br>• **12 → 32 → 42 → 92면체** 진화 (다면체가 커질수록 행성 반지름도 비례 확대)<br>• 1탭(행성 포커스 / 타일 정면 정렬), 0.6초 롱프레스(2D 전개), 핀치 줌 충돌 방지<br>• 행성 커스텀 이름·우주선 디지털 폰트(`Orbitron`)·테마 색상·2단계 행성 폭파 애니메이션<br>• 태양계 공전 속도 조절 (`PAUSED` / `1X` / `5X`) |
| **2D 순위판 & 기록 관리** | • **`TOP 10 삼각형`**: 드래그 앤 드롭(`@dnd-kit`) 또는 한 손 2탭 도미노 밀림 순위 편집<br>• **`전체 기록`**: 행성 규격(N칸)과 1:1 일치하는 단일 육각형 그리드 + 골드 TOP 10 배지 + 미니 필터(`전체` / `일반만` / `TOP 10`)<br>• **TOP 10 배치 스테이지**: 기록 직후 또는 상세 모달에서 영화를 떼어내 원하는 `#1~#10` 칸에 직관 배치<br>• **SNS 공유 이미지 저장**: 9:16 인스타 스토리 / 4:5 피드·X용 고화질 PNG 내보내기 (`html-to-image` + Web Share API) |
| **TMDB & 감상 기록** | • TMDB 한국어 영화 검색, 트렌딩 추천, 스틸컷·포스터 다중 선택<br>• 타일 전용 위치·줌 크롭 에디터 (상세 모달 상단은 16:9 원본 스틸컷 유지)<br>• 0.5점 단위 별점, 한줄평, 2단계 삭제 |
| **게스트 & 클라우드 동기화** | • **무로그인 게스트 모드** 기본 지원 (`localStorage` 자동 저장)<br>• **Google OAuth** 및 **이메일 + 비밀번호** 로그인/회원가입 (카카오 버튼은 비즈앱 전환 전까지 `준비 중` 비활성 상태)<br>• 최초 로그인 시 로컬 게스트 기록 → Supabase 자동 이관, `sync_planet_tiles` 원자적 RPC 동기화 + 실패 시 Optimistic UI 롤백 |
| **온보딩 가이드** | • 태양계(`SOLAR_SYSTEM`), 행성 포커스(`PLANET_FOCUS`), 2D 순위판(`UNFOLD_2D`)별 최초 1회 스포트라이트 툴팁 + 건너뛰기 + 상단 `?` 다시 보기 버튼 |

---

## 2. 기술 스택

- **Core:** React 19, TypeScript 5.7, Vite 6
- **3D / WebGL:** Three.js 0.174, `@react-three/fiber` 9, `@react-three/drei` 10 (`CameraControls`)
- **State / Styling:** Zustand 5, Tailwind CSS v4, Framer Motion 12, Lucide React
- **2D Interaction / Export:** `@dnd-kit/core`, `html-to-image`
- **Backend / API:** Supabase (PostgreSQL + RLS + RPC + Auth), TMDB REST API (v4 Bearer / v3 Key 모두 지원)
- **Deploy:** Vercel (`main` → Production, `dev` → Preview)

---

## 3. 디렉토리 구조 (유지보수 파일 맵)

```text
Mtropy/
├── README.md                         # 개발자/유지보수 가이드 (이 문서)
├── GUIDE.md                          # 초기 제품 콘셉트 & UX 설계 기준서
├── SETUP.md                          # 초기 외부 서비스 세팅 메모
├── vercel.json                       # SPA 리라이트 설정
├── vite.config.ts                    # manualChunks 번들 분리 설정
├── supabase/
│   └── schema.sql                    # planets / movie_tiles 테이블, RLS, sync_planet_tiles RPC
└── src/
    ├── App.tsx                       # 앱 루트 (2D 오버레이·모달 React.lazy 지연 로딩)
    ├── index.css                     # 다크 테마 전역 스타일, .font-spacecraft, .no-scrollbar
    ├── types/
    │   └── cinema.ts                 # Planet, MovieTile, PolyhedronType, ImageCrop 등 핵심 타입
    ├── store/
    │   └── useCineStore.ts           # Zustand 전역 스토어 (3D/2D 상태, 기록, 진화, 인증·동기화)
    ├── geometry/
    │   └── goldberg.ts               # 12/32/42/92면체 골드버그 다면체 순수 수학 생성기
    ├── lib/
    │   ├── rankingShift.ts           # TOP 10 도미노 밀림 & 일반 기록 슬롯 재배치 순수 로직
    │   ├── textureAtlas.ts           # 행성별 단일 CanvasTexture LOD 아틀라스 & 병합 지오메트리
    │   ├── textureCache.ts           # 2D HexTile / CropEditor용 CSS 크롭 변환 헬퍼
    │   ├── cloudSync.ts              # Supabase CRUD, sync_planet_tiles RPC, 게스트 이관
    │   ├── mappers.ts                # DB(snake_case) ↔ 앱(camelCase) 모델 매퍼
    │   ├── supabase.ts               # Supabase 클라이언트 초기화 (URL origin 정규화 포함)
    │   ├── storage.ts                # localStorage 영속화 & 초기 12면체 온보딩 행성 생성
    │   └── tmdb.ts                   # TMDB 영화 검색, 스틸컷/포스터, 백드롭 보충 로더
    └── components/
        ├── canvas/
        │   ├── SolarScene.tsx        # R3F <Canvas>, Starfield, OrbitRing, WebGL 컨텍스트 복구
        │   ├── SunMesh.tsx           # 태양 fBM 셰이더 + 프레넬 코로나
        │   ├── PlanetMesh.tsx        # 행성 병합 메시(5 Draw Calls), 1탭/롱프레스 제스처, 폭파
        │   ├── CameraRig.tsx         # 비율 대응 카메라 거리, 북극/남극 정면 수평 정렬
        │   ├── PlanetExplosionEffect.tsx # 3-Draw-Call 경량 3D 행성 폭파 이펙트
        │   └── planetRegistry.ts     # 행성 실시간 위치/회전 레지스트리 & 규격별 반지름 맵
        ├── hud/
        │   ├── HudOverlay.tsx        # 상단/하단 HUD, 우주선 폰트 행성 타이틀, 타임라인 바
        │   ├── OnboardingTour.tsx    # 화면별 SVG 스포트라이트 툴팁 가이드
        │   ├── LongPressRing.tsx     # 0.6초 롱프레스 진행 링 UI
        │   └── gestureBus.ts         # 멀티터치 포인터 추적 & 롱프레스 이벤트 버스
        ├── ranking/
        │   ├── UnfoldOverlay.tsx     # 2D 순위판 컨테이너, DndContext, TOP 10 배치 스테이지
        │   ├── Top10Triangle.tsx     # 1-2-3-4 삼각형 TOP 10 피라미드
        │   ├── AllGrid.tsx           # 단일 N칸 전체 기록 그리드 + 전체/일반만/TOP 10 필터
        │   ├── HexTile.tsx           # 육각형 타일 (드래그/드롭, 골드 TOP 10 배지)
        │   └── ExportModal.tsx       # 9:16 / 4:5 SNS 공유 PNG 생성 및 저장 모달
        └── modal/
            ├── MovieSearchModal.tsx  # TMDB 검색 → 스틸컷/크롭 → 일반 기록 or TOP 10 배치
            ├── TileDetailModal.tsx   # 16:9 원본 배너, 별점/한줄평 수정, TOP 10 이동/제외, 삭제
            ├── TileCropEditor.tsx    # 타일 전용 드래그 팬 & 줌 크롭 에디터
            ├── AuthModal.tsx         # Google OAuth, 카카오(준비 중), 이메일+비밀번호 로그인/가입
            ├── CreatePlanetModal.tsx # 새 행성 생성 (이름, 기준 연도, 테마 색상, 기본 12면체)
            ├── PlanetSettingsModal.tsx # 행성 이름/색상 변경, 다면체 진화, 2단계 폭파
            └── EvolutionPromptModal.tsx # 용량 초과(예: 13번째 영화) 시 진화 안내 모달
```

---

## 4. 핵심 아키텍처 & 도메인 규칙 (유지보수 시 필독)

### ① `tileIndex`와 `rank`의 분리 규칙 (`src/lib/rankingShift.ts`)
- **TOP 10 여부의 단일 기준은 `tile.rank` (`1..10`)** 입니다. (`rank === undefined`이면 일반 기록)
- **TOP 10 영화**는 항상 3D 행성 상단 골드 오각형 슬롯 `tileIndex = rank - 1` (`0..9`)에 위치합니다.
- **일반 기록 영화**는 `12..N-1` → `10, 11` → `비어 있는 9..0` 순서로 채워집니다. 덕분에 **12면체 행성에서도 TOP 10 없이 일반 기록만으로 12칸을 모두 채울 수 있습니다.**
- 추후 새 영화나 기존 일반 영화를 TOP 10(`0..9`)에 배치할 때, 그 자리에 임시로 있던 일반 기록 영화는 덮어쓰지 않고 남은 빈 칸으로 자동 재배치됩니다.
- **진화 팝업(`12 → 32 → 42 → 92`)**은 기존 영화를 옮길 때는 절대 뜨지 않으며, **행성이 꽉 찬 상태에서 `N+1`번째 새 영화를 추가하려 할 때만** 노출됩니다.

### ② 32면체 골드버그 생성 규칙 (`src/geometry/goldberg.ts`)
- 정이십면체의 삼각형을 무게중심으로 단순 3분할해 쌍대화하면 `삼각형 20 + 십각형 12`가 됩니다.
- 정확한 축구공형 **절두 정이십면체(오각형 12 + 육각형 20)**를 얻기 위해, 3분할 후 기존 정이십면체의 30개 변을 제거하고 인접 무게중심끼리 연결하는 **Edge Flip(오각십이면체 구성)** 후 쌍대화합니다.
- 꼭짓점 0번을 북극 `(0, 1, 0)`으로 회전시켜 `tileIndex 0`(#1위)이 항상 행성 최상단에 오도록 고정합니다.

### ③ 3D 렌더링 & 번들 최적화 구조
- **행성당 5 Draw Calls:** 채워진 타일 전체를 단일 `BufferGeometry` + 행성별 단일 `CanvasTexture` 아틀라스(`SOLAR_SYSTEM` `512px` ↔ 포커스 `2048px`)로 병합해 92면체도 5 드로우콜로 렌더링합니다.
- **O(1) 레이캐스트:** `buildMergedTilesGeometry()`가 삼각형 `faceIndex → tileIndex` 매핑 테이블(`Uint16Array`)을 생성합니다.
- **2D 화면 시 GPU 절전:** `viewMode === 'UNFOLD_2D'`일 때 `<Canvas frameloop="demand">`로 전환해 뒤쪽 60fps 3D 루프를 멈춥니다.
- **지연 로딩:** `App.tsx`에서 `UnfoldOverlay`(`@dnd-kit`), `ExportModal`(`html-to-image`), 모달 6종을 `React.lazy` + `useEverActive` 래치로 지연 로딩해 초기 번들을 최소화하면서 `AnimatePresence` 종료 애니메이션을 유지합니다.

### ④ CORS 필수 규칙
- WebGL `CanvasTexture` 아틀라스와 `html-to-image` PNG 캡처가 tainted canvas 오류를 내지 않도록, **모든 `<img>` 태그와 `new Image()` 로더에 `crossOrigin="anonymous"`를 반드시 유지**해야 합니다.

---

## 5. 로컬 개발 & 환경변수

### 설치 및 실행
```bash
npm install
npm run dev      # 로컬 개발 서버 (Vite)
npm run build    # TypeScript 타입 검사(tsc -b) + 프로덕션 빌드
npm run preview  # 빌드 결과 로컬 미리보기
```

### `.env.local` 설정 (Git 제외됨)
`.env.example`을 복사해 `.env.local`을 만들고 아래 값을 입력합니다.

```env
# TMDB v4 읽기 액세스 토큰 (eyJ... 형태 권장, v3 API Key도 자동 판별 지원)
VITE_TMDB_ACCESS_TOKEN=your_tmdb_token

# Supabase 프로젝트 URL (반드시 도메인 루트만 입력, /rest/v1 등 경로 제외)
VITE_SUPABASE_URL=https://<project-ref>.supabase.co

# Supabase Legacy Anon Public Key (eyJ... 또는 publishable key)
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

## 6. 외부 서비스 설정 체크리스트

### Supabase
1. **DB 스키마 & RPC 적용:** Supabase Dashboard → `SQL Editor`에서 [`supabase/schema.sql`](supabase/schema.sql) 전체 실행
2. **이메일 + 비밀번호 즉시 가입:** `Authentication → Sign In / Providers → Email` → **`Confirm email` OFF** *(무료 플랜 시간당 2통 메일 발송 한도 우회)*
3. **URL 설정:** `Authentication → URL Configuration`
   - **Site URL:** `https://mtropy.vercel.app`
   - **Redirect URLs:** `https://mtropy.vercel.app/**`, `http://localhost:5173/**`
4. **Google OAuth:** Google Cloud Console → OAuth 2.0 웹 클라이언트 생성 후 Supabase `Providers → Google`에 Client ID / Secret 등록
   - 리디렉션 URI: `https://<project-ref>.supabase.co/auth/v1/callback`
5. **카카오 OAuth (추후 재활성화 시):**
   - 카카오 디벨로퍼스에서 앱 아이콘 등록 → **개인 개발자 비즈 앱 전환** → `동의항목`에서 `카카오계정(이메일)` 활성화 (미설정 시 `KOE205` 발생)
   - `제품 설정 → 카카오 로그인` 활성화 ON + Redirect URI 등록
   - `앱 → 플랫폼 키 → REST API 키` 상세에서 Client ID & Client Secret 복사 → Supabase `Providers → Kakao` 등록
   - 코드에서 `src/components/modal/AuthModal.tsx`의 카카오 버튼 `disabled` 속성과 `준비 중` 배지 제거

### Vercel 배포 & 환경변수 주의사항
- `VITE_` 접두사 환경변수는 브라우저 번들에 포함되므로, Vercel 환경변수 등록 시 유형을 **비밀(Secret)**이 아닌 **구성(Config)**으로 저장해야 합니다.
- 환경변수 수정 후에는 반드시 **재배포(Redeploy)** 해야 Vite 빌드에 반영됩니다.

---

## 7. Git 브랜치 전략

| 브랜치 | 용도 | Vercel 연동 |
| --- | --- | --- |
| `main` | 실서비스 안정 버전 | Production (`https://mtropy.vercel.app`) 자동 배포 |
| `dev` | 기본 작업 및 검증 브랜치 | Preview URL 자동 배포 |

작업 흐름: `dev`에서 커밋 & 테스트 → 이상 없을 때 `main`으로 fast-forward 병합 후 푸시.

---

## 8. 주요 트러블슈팅 기록

| 증상 | 원인 | 해결 방법 |
| --- | --- | --- |
| 로그인 요청 시 `Invalid path specified in request URL` | `VITE_SUPABASE_URL` 끝에 `/rest/v1/` 경로가 붙어 있음 | 도메인 루트만 입력 (`src/lib/supabase.ts`에서도 `new URL().origin`으로 자동 정규화) |
| 이메일 가입/로그인 시 `email rate limit exceeded` | Supabase 무료 플랜 기본 SMTP 시간당 2통 제한 | 이메일+비밀번호 방식으로 전환 + Supabase `Confirm email` OFF |
| 카카오 로그인 시 `KOE004` / `KOE205` | `KOE004`: 카카오 로그인 비활성 / `KOE205`: 비즈앱 미전환으로 `account_email` 미설정 | 카카오 로그인 ON + 개인 개발자 비즈 앱 전환 후 이메일 동의항목 활성화 |
| 3D 행성 타일 중앙에 검은 타원이 뚫려 보임 | 내부 코어 구체 반지름이 다면체 평면 내접 거리보다 큼 | `PlanetMesh.tsx`에서 `minCenterDist * 0.92`로 동적 계산 |
| 모바일 온보딩 중앙 카드가 오른쪽으로 잘림 | Framer Motion `animate`가 인라인 `transform: translate(-50%, -50%)`을 덮어씀 | `OnboardingTour.tsx`에서 `flex items-center justify-center` 래퍼로 중앙 정렬 |

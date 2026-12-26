# Phase 4: 확장 레이아웃·드래그, 모바일 WebGL 최적화, PNG 공유 & 프로덕션 배포

> 상위 컨텍스트: [GUIDE.md](../GUIDE.md)  
> 선행 단계: [PHASE3_DATA_AUTH.md](./PHASE3_DATA_AUTH.md)

## 목표
1차 프로토타입(Phase 3A) 및 클라우드 연동(Phase 3B) 이후, 확장 2D 기능(`TOP 16 마름모`, 드래그 Swap)과 SNS용 PNG 공유를 추가하고, 모바일 실기기(iOS Safari / Android Chrome)에서 다수의 행성과 42~92개 영화 타일을 로드해도 메모리 크래시 없이 부드럽게 동작하도록 최적화한 뒤 Vercel에 배포한다.

## 1. 확장 2D 레이아웃 & 터치 드래그 Swap (`src/components/ranking/`)
Phase 2의 `TOP 10 삼각형` / `ALL GRID` 및 `순위 편집(EDIT)` 모드 위에 아래 기능을 확장 결합한다.

- **`TOP16_DIAMOND` (1~16위 대칭 다이아몬드) 추가:**
  - 행당 `[1, 2, 3, 4, 3, 2, 1]`개 대칭 다이아몬드 배치.
  - 모바일 360px 폭에서도 4열이 넘치지 않도록 반응형 타일 크기(`clamp` 또는 `vw` 기반) 적용.
- **터치 드래그 Swap (`@dnd-kit/core`) 결합:**
  - **`@dnd-kit/sortable` 사용 금지:** 육각형 벌집 구조에서는 정렬 위치 계산이 꼬이므로 반드시 **고정 슬롯 Swap 방식**으로 구현한다.
  - **`EDIT`(순위 편집) 모드에서만 드래그 활성화**하여 `VIEW` 모드 스크롤·상세 보기와 충돌하지 않게 한다. (기존 Tap-to-Swap도 보조 인터랙션으로 함께 유지)
  - 각 순위 칸(`slotIndex = 0..N-1`)을 `useDroppable`, 영화가 들어 있는 타일을 `useDraggable`로 등록하고 `DndContext`에 `collisionDetection={closestCenter}` 적용.
  - 센서 설정:
    - `TouchSensor`: `activationConstraint: { delay: 180, tolerance: 8 }` (스크롤과 드래그 충돌 방지)
    - `MouseSensor`: `activationConstraint: { distance: 6 }`
  - 드래그 중인 타일은 `<DragOverlay>`로 손가락 아래에 살짝 확대(`scale: 1.08`)되어 따라다니며, 드롭 시 `swapTiles` 호출.

## 2. 모바일 WebGL 메모리 & 드로우 콜 최적화 (`src/lib/textureAtlas.ts`)
> Phase 1~3A 중 모바일 실기기에서 프레임 저하나 메모리 경고가 먼저 발생하면 이 섹션의 최적화 항목을 앞당겨 선반영한다.

- **문제 예방:** 타일 1개당 개별 WebGL 텍스처와 개별 `Mesh`를 유지하면 42~92타일 + 다중 행성 환경에서 모바일 브라우저 메모리가 급증한다.
- **Texture Atlas 적용:**
  - 행성 1개당 오프스크린 `<canvas>`(예: `1024x1024` 또는 `2048x2048`, 8x8 또는 10x10 그리드)에 해당 행성의 영화 타일 이미지(`w300`, `crossOrigin="anonymous"`)를 격자로 병합해 **단일 `THREE.CanvasTexture`**로 생성한다.
  - 각 타일 메쉬의 UV 좌표를 해당 아틀라스 셀 영역으로 리매핑하여 GPU 텍스처 바인딩과 메모리를 대폭 절감한다.
  - 컴포넌트 언마운트 또는 행성 변경 시 기존 `CanvasTexture`와 `BufferGeometry`에 반드시 `.dispose()` 호출(메모리 누수 방지).
- **지연 로딩 (LOD / Lazy Loading):**
  - `SOLAR_SYSTEM` 전체 뷰에서는 저해상도 아틀라스(`512x512`) 또는 대표 테마 컬러 셰이딩으로 가볍게 렌더링.
  - 특정 행성을 1탭해 `PLANET_FOCUS`로 진입할 때만 선명한 아틀라스(`2048x2048`)를 비동기 빌드해 교체.

## 3. CORS 검증 & 2D 아카이브 PNG 내보내기 (`src/components/ranking/ExportModal.tsx`)
- `html-to-image`의 `toPng()`을 사용해 **TOP 10 삼각형** 또는 **TOP 16 마름모** 2D 순위판을 SNS 공유용 세로 카드(9:16 또는 4:5)로 캡처.
- 캡처 전용 래퍼에는 편집용 `+` 버튼, 모드 토글 등을 숨기고, 상단 `2026 MTROPY` 타이틀·하단 통계(`N FILMS ARCHIVED`)만 깔끔하게 포함.
- **CORS 전수 점검:**
  - 모든 TMDB `<img>`에 `crossOrigin="anonymous"`가 빠짐없이 들어갔는지 확인.
  - iOS Safari에서 `toPng()` 첫 호출 시 간헐적으로 이미지가 비는 버그 대응을 위해 `pixelRatio: 2`, `cacheBust: true` 옵션 및 프리로드 확인 로직 적용.
- **모바일 공유 연동:**
  - `navigator.share` (Web Share API, 파일 공유 가능 시) 우선 호출, 미지원 브라우저는 `<a download="mtropy-2026.png">` 자동 다운로드 폴백.

## 4. 시뮬레이터 디테일 폴리싱
- 태양계 공전 속도 조절 토글(`일시정지 | 1x | 5x`) — 기본값은 아주 느리고 안정적인 `1x`.
- 3D 캔버스 로딩 중 깜빡임 방지를 위한 미니멀 스켈레톤/스피너 및 WebGL 컨텍스트 손실(`webglcontextlost`) 복구 핸들러 추가.

## 5. 최종 실기기 검수 & Vercel 배포
- `npm run build` 실행 시 TypeScript 에러·미사용 번들 경고 0건 확인.
- Vercel 프로덕션 배포 후 **iOS Safari**와 **Android Chrome**에서 아래 항목 직접 테스트:
  - [ ] 3개 이상 행성 + 32/42/92면체 전환 시 앱 튕김(리로드) 없이 60fps에 가깝게 유지됨.
  - [ ] 1탭 포커스 / 0.6초 롱프레스(원형 게이지) / 핀치 줌 / 2D 조회·편집 모드(Tap-to-Swap & 드래그 Swap)가 모두 충돌 없이 동작함.
  - [ ] TOP 10·TOP 16 PNG 저장 시 영화 이미지가 하얗게 날아가지 않고(CORS 정상) 선명하게 저장됨.
  - [ ] Google/Kakao 로그인 및 새로고침 후 데이터 영속성 정상 확인.

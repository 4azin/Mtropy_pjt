# Mtropy — 개발자 초기 세팅 가이드

바이브코딩을 시작하기 전, 로컬 환경과 외부 서비스(TMDB, Supabase, Vercel)를 연결하기 위해 직접 진행하는 체크리스트입니다.

---

## Step 1. 프로젝트 생성 및 패키지 설치 (Node.js v18+)

```bash
# 1. Vite + React + TypeScript 프로젝트 생성
npm create vite@latest Mtropy -- --template react-ts
cd Mtropy

# 2. 3D 엔진 & 타입
npm install three @react-three/fiber @react-three/drei
npm install -D @types/three

# 3. 제스처, 애니메이션, DnD, 상태관리, 이미지 캡처
npm install @use-gesture/react framer-motion @dnd-kit/core @dnd-kit/utilities zustand html-to-image

# 4. Supabase 클라이언트 & 아이콘
npm install @supabase/supabase-js lucide-react

# 5. Tailwind CSS v4 설치
npm install tailwindcss @tailwindcss/vite
```

### Tailwind CSS v4 연결
1. `vite.config.ts`에 플러그인 등록:
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
```

2. `src/index.css` 상단에 임포트 및 모바일 터치 기본 규칙 추가:
```css
@import "tailwindcss";

html, body, #root {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background-color: #05070d;
  color: #f1f5f9;
  overscroll-behavior: none;
  -webkit-tap-highlight-color: transparent;
}
```

---

## Step 2. 외부 API 및 DB 키 발급

### A. TMDB API 키 발급 (영화 검색 & 스틸컷)
1. [themoviedb.org](https://www.themoviedb.org/) 가입 및 로그인
2. 프로필 → **설정(Settings)** → 좌측 **API** → **API 키 요청** (`Developer` 선택, URL은 `http://localhost:5173`)
3. 발급된 **`API 읽기 액세스 토큰 (v4 auth)`** 복사

### B. Supabase 프로젝트 생성 & SQL 스키마 실행
1. [supabase.com](https://supabase.com/) 로그인 → **New Project** (Region: `Northeast Asia (Seoul)`)
2. 좌측 **Project Settings → API Keys**에서 **`Project URL`**과 **`Publishable key` (`sb_publishable_...`)** 복사
3. 좌측 **SQL Editor → New Query**를 열고 프로젝트 루트의 [`supabase/schema.sql`](./supabase/schema.sql) 전체를 붙여넣어 **Run** 실행 (테이블, RLS, 도미노 순위 밀림용 `sync_planet_tiles` 원자적 RPC 포함)

4. *(로그인 활성화)* 좌측 **Authentication → Providers**에서 Email(기본 활성) 또는 Google/Kakao 활성화, **URL Configuration**의 Redirect URLs에 `http://localhost:5173`, 로컬 테스트 IP(`http://172.30.1.35:5173` 등), 추후 Vercel 도메인 등록.

---

## Step 3. 환경 변수 파일 (`.env.local`) 작성
프로젝트 루트에 `.env.local`을 생성하고 복사한 값을 입력합니다. (`.gitignore`에 `.env*.local` 포함 여부 확인)

```env
VITE_TMDB_ACCESS_TOKEN=여기에_TMDB_v4_읽기_액세스_토큰
VITE_SUPABASE_URL=여기에_Supabase_Project_URL
VITE_SUPABASE_ANON_KEY=여기에_Supabase_anon_public_키
```

---

## Step 4. 모바일 실기기 실시간 테스트
PC와 스마트폰을 같은 Wi-Fi에 연결한 뒤 서버를 실행합니다.

```bash
npm run dev -- --host
```
- 터미널에 표시되는 `Network: http://192.168.x.x:5173` 주소로 스마트폰에서 접속해 터치감과 60fps를 확인합니다.

---

## Step 5. Vercel 배포
1. GitHub 저장소 생성 후 푸시
2. [vercel.com](https://vercel.com/) → **Add New Project** → 저장소 Import
3. **Environment Variables**에 `.env.local`의 3개 키를 동일하게 입력 후 **Deploy**
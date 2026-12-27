import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import {
  TOP_RANK_LIMIT,
  getNextPolyhedronTier,
  getPlanetLabel,
  type ImageCrop,
  type MovieTile,
  type Planet,
  type PolyhedronType,
  type RankingLayout,
  type UnfoldInteractionMode,
  type ViewMode,
} from '../types/cinema';
import {
  demoteTileToArchive,
  findNextEmptyArchiveSlot,
  isRankedTile,
  placeIntoTop10,
  reorderWithinTop10,
} from '../lib/rankingShift';
import {
  createInitialOnboardingPlanets,
  getCompactOrbitRadius,
  loadStoredPlanets,
  saveStoredPlanets,
} from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  createCloudPlanet,
  deleteCloudPlanet,
  syncCloudPlanetTiles,
  syncLocalAndCloudOnSignIn,
  updateCloudPlanetName,
  updateCloudPlanetPolyhedron,
  updateCloudPlanetThemeColor,
} from '../lib/cloudSync';

export type OrbitSpeedMode = 'PAUSED' | '1X' | '5X';

export interface AuthUserSummary {
  id: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
}

export interface TileFocusRequest {
  planetId: string;
  tileIndex: number;
  seq: number;
}

export interface PendingPlacement {
  planetId: string;
  movie: MovieTile;
  sourceTileIndex?: number;
}

export interface MovieSearchRequest {
  planetId: string;
  targetSlotIndex?: number;
}

export interface NewMoviePayload {
  tmdbId: number;
  title: string;
  imageUrl: string;
  backdropUrl?: string;
  imageCrop?: ImageCrop;
  rating?: number;
  review?: string;
}

export interface UpdateMoviePatch {
  imageUrl?: string;
  backdropUrl?: string;
  imageCrop?: ImageCrop;
  rating?: number;
  review?: string;
}

export interface CreatePlanetInput {
  year: number;
  name?: string;
  polyhedronType: PolyhedronType;
  themeColor: string;
}

export interface EvolutionPrompt {
  planetId: string;
  fromType: PolyhedronType;
  toType: PolyhedronType;
  reason: 'ALL_FILLED' | 'ARCHIVE_FULL';
  /** Optional movie waiting to be saved right after evolving */
  pendingArchiveMovie?: NewMoviePayload;
  /** Optional TOP 10 movie waiting to be placed right after evolving */
  pendingTop10Movie?: {
    movie: NewMoviePayload;
    toRankIndex: number;
  };
}

interface CineStoreState {
  planets: Planet[];
  viewMode: ViewMode;
  selectedPlanetId: string | null;
  tileFocusRequest: TileFocusRequest | null;
  previewTile: MovieTile | null;
  toastMessage: string | null;

  // 2D Ranking Board & Placement Stage
  rankingLayout: RankingLayout;
  unfoldMode: UnfoldInteractionMode;
  swapSourceIndex: number | null;
  detailTile: MovieTile | null;
  pendingPlacement: PendingPlacement | null;
  movieSearchRequest: MovieSearchRequest | null;
  exportModalOpen: boolean;

  // Auth, Sync, Planet Creation, Settings & Auto-Evolution Prompt
  authUser: AuthUserSummary | null;
  authReady: boolean;
  syncStatus: 'idle' | 'syncing' | 'error';
  authModalOpen: boolean;
  createPlanetModalOpen: boolean;
  planetSettingsOpen: boolean;
  evolutionPrompt: EvolutionPrompt | null;
  activeTourScreen: ViewMode | null;
  detonatingPlanet: {
    id: string;
    label: string;
    themeColor: string;
    radius: number;
    startedAt: number;
  } | null;
  orbitSpeedMode: OrbitSpeedMode;

  focusPlanet: (planetId: string) => void;
  focusTile: (planetId: string, tileIndex: number) => void;
  returnToSolarSystem: () => void;
  openUnfold2D: (planetId?: string) => void;
  closeUnfold2D: () => void;
  setPreviewTile: (tile: MovieTile | null) => void;
  setToast: (message: string | null) => void;

  // Movie Search, Recording, Editing & Deleting
  openMovieSearch: (planetId?: string, targetSlotIndex?: number) => void;
  closeMovieSearch: () => void;
  recordMovieAsArchive: (planetId: string, movie: NewMoviePayload) => void;
  recordMovieToSlot: (
    planetId: string,
    tileIndex: number,
    movie: NewMoviePayload
  ) => void;
  startPlacementForNewMovie: (planetId: string, movie: NewMoviePayload) => void;
  startPlacementFromExistingTile: (planetId: string, sourceTileIndex: number) => void;
  commitPendingPlacement: (toRankIndex: number) => void;
  cancelPendingPlacement: () => void;
  demoteFromTop10: (planetId: string, tileIndex: number) => void;
  updateMovieTile: (
    planetId: string,
    tileIndex: number,
    patch: UpdateMoviePatch
  ) => void;
  deleteMovieTile: (planetId: string, tileIndex: number) => void;

  // 2D Board & Share Export Actions
  setRankingLayout: (layout: RankingLayout) => void;
  setUnfoldMode: (mode: UnfoldInteractionMode) => void;
  setSwapSourceIndex: (tileIndex: number | null) => void;
  setDetailTile: (tile: MovieTile | null) => void;
  setExportModalOpen: (open: boolean) => void;
  swapTiles: (planetId: string, fromIndex: number, toIndex: number) => void;

  // Auth, Planet Creation, Rename & Evolution
  initializeAuth: () => () => void;
  setAuthModalOpen: (open: boolean) => void;
  setCreatePlanetModalOpen: (open: boolean) => void;
  setPlanetSettingsOpen: (open: boolean) => void;
  setActiveTourScreen: (screen: ViewMode | null) => void;
  dismissEvolutionPrompt: () => void;
  confirmEvolutionPrompt: () => Promise<void>;
  signInWithOAuth: (provider: 'google' | 'kakao') => Promise<void>;
  signInWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }>;
  signOut: () => Promise<void>;
  createNewPlanet: (
    input: CreatePlanetInput
  ) => Promise<{ ok: boolean; error?: string }>;
  renamePlanet: (
    planetId: string,
    name: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updatePlanetThemeColor: (planetId: string, themeColor: string) => Promise<void>;
  upgradePlanetPolyhedron: (
    planetId: string,
    nextType: PolyhedronType
  ) => Promise<void>;
  startPlanetDetonation: (planetId: string, radius: number) => void;
  finishPlanetDetonation: (planetId: string) => Promise<void>;
  setOrbitSpeedMode: (mode: OrbitSpeedMode) => void;
}

let focusSeq = 1;
let syncedUserId: string | null = null;

function mapAuthUser(user: User | null): AuthUserSummary | null {
  if (!user) return null;
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  return {
    id: user.id,
    email: user.email,
    name:
      (meta?.full_name as string | undefined) ||
      (meta?.name as string | undefined) ||
      (meta?.preferred_username as string | undefined) ||
      user.email?.split('@')[0],
    avatarUrl:
      (meta?.avatar_url as string | undefined) ||
      (meta?.picture as string | undefined),
  };
}

function getInitialPlanets(): Planet[] {
  const stored = loadStoredPlanets();
  if (stored) return stored;
  const fresh = createInitialOnboardingPlanets();
  saveStoredPlanets(fresh);
  return fresh;
}

function getDefaultCurrentPlanetId(planets: Planet[]): string | null {
  const currentYear = Math.max(2026, new Date().getFullYear());
  return (
    planets.find((p) => p.year === currentYear)?.id ??
    planets[planets.length - 1]?.id ??
    null
  );
}

/**
 * 12/32/42/92면체 용량을 방금 막 채웠을 때(N-1 → N)만 1회 안내 토스트 문구를 반환합니다.
 * - 기존 영화의 순위 이동(N → N) 시에는 절대 호출/노출되지 않습니다.
 * - 실제 진화 모달은 용량이 꽉 찬 상태에서 N+1번째 새 영화를 기록하려 할 때만 열립니다.
 */
function getJustCompletedHint(
  prevCount: number,
  nextCount: number,
  capacity: PolyhedronType
): string | null {
  if (prevCount >= capacity || nextCount < capacity) return null;
  const nextTier = getNextPolyhedronTier(capacity);
  if (!nextTier) return `${capacity}칸을 모두 채웠습니다!`;
  return `${capacity}칸 완성! 다음 영화 기록 시 ${nextTier}면체로 진화할 수 있어요`;
}

export const useCineStore = create<CineStoreState>((set, get) => {
  /**
   * Optimistic UI 동기화 헬퍼:
   * 로컬 상태와 localStorage는 즉시 반영하고, 로그인 상태라면 백그라운드로
   * Supabase `sync_planet_tiles` 원자적 RPC를 호출합니다. 실패 시 이전 상태로 롤백합니다.
   */
  const syncPlanetTilesInBackground = (
    planetId: string,
    nextTiles: Record<number, MovieTile>,
    prevPlanets: Planet[]
  ) => {
    const user = get().authUser;
    if (!user || !supabase) return;

    set({ syncStatus: 'syncing' });
    syncCloudPlanetTiles(user.id, planetId, nextTiles)
      .then(() => {
        set({ syncStatus: 'idle' });
      })
      .catch((err) => {
        console.error('[Mtropy Cloud Sync Error]', err);
        saveStoredPlanets(prevPlanets);
        set({
          planets: prevPlanets,
          syncStatus: 'error',
          toastMessage: '클라우드 저장에 실패해 이전 상태로 복구되었습니다.',
        });
      });
  };

  /**
   * Supabase 인증 세션 변경 처리 & 최초 로그인 게스트 데이터 이관:
   * - `syncedUserId`로 같은 유저의 중복 동기화(초기 getSession + onAuthStateChange 동시 발화)를 방지합니다.
   * - 클라우드 병합 후 행성 ID가 로컬 ID → DB UUID로 바뀌므로 (year + name) 기준으로 선택 행성을 재매칭합니다.
   */
  const handleUserSession = async (user: User | null) => {
    const summary = mapAuthUser(user);
    if (!summary) {
      syncedUserId = null;
      set({ authUser: null, authReady: true, syncStatus: 'idle' });
      return;
    }

    set({ authUser: summary, authReady: true });

    if (syncedUserId === summary.id) return;
    syncedUserId = summary.id;

    set({ syncStatus: 'syncing' });
    try {
      const localPlanets = get().planets;
      const { planets: cloudPlanets, migratedCount } =
        await syncLocalAndCloudOnSignIn(summary.id, localPlanets);

      saveStoredPlanets(cloudPlanets);

      const prevSelected = localPlanets.find(
        (p) => p.id === get().selectedPlanetId
      );
      const matchedSelected = prevSelected
        ? cloudPlanets.find(
            (p) =>
              p.year === prevSelected.year &&
              (p.name ?? '') === (prevSelected.name ?? '')
          )?.id ?? null
        : null;

      set({
        planets: cloudPlanets,
        selectedPlanetId: matchedSelected,
        syncStatus: 'idle',
        authModalOpen: false,
        toastMessage:
          migratedCount > 0
            ? `로그인 완료 · 로컬 기록 ${migratedCount}편을 클라우드에 동기화했습니다`
            : '클라우드 계정에 연결되었습니다',
      });
    } catch (err) {
      console.error('[Mtropy Sign-In Sync Error]', err);
      syncedUserId = null;
      set({
        syncStatus: 'error',
        toastMessage:
          '클라우드 동기화에 실패했습니다. Supabase SQL 테이블을 확인해 주세요.',
      });
    }
  };

  return {
    planets: getInitialPlanets(),
    viewMode: 'SOLAR_SYSTEM',
    selectedPlanetId: null,
    tileFocusRequest: null,
    previewTile: null,
    toastMessage: null,

    rankingLayout: 'TOP10_TRIANGLE',
    unfoldMode: 'VIEW',
    swapSourceIndex: null,
    detailTile: null,
    pendingPlacement: null,
    movieSearchRequest: null,
    exportModalOpen: false,

    authUser: null,
    authReady: !isSupabaseConfigured(),
    syncStatus: 'idle',
    authModalOpen: false,
    createPlanetModalOpen: false,
    planetSettingsOpen: false,
    evolutionPrompt: null,
    activeTourScreen: null,
    detonatingPlanet: null,
    orbitSpeedMode: '1X',

    // ──────────────────────────────────────────────────────────────
    // 1. 3D 카메라 / 뷰 전환 액션 (SOLAR_SYSTEM ↔ PLANET_FOCUS ↔ UNFOLD_2D)
    // ──────────────────────────────────────────────────────────────
    focusPlanet: (planetId) =>
      set({
        selectedPlanetId: planetId,
        viewMode: 'PLANET_FOCUS',
        tileFocusRequest: null,
        previewTile: null,
      }),

    focusTile: (planetId, tileIndex) =>
      set({
        selectedPlanetId: planetId,
        viewMode: 'PLANET_FOCUS',
        tileFocusRequest: {
          planetId,
          tileIndex,
          seq: ++focusSeq,
        },
      }),

    returnToSolarSystem: () =>
      set({
        viewMode: 'SOLAR_SYSTEM',
        selectedPlanetId: null,
        tileFocusRequest: null,
        previewTile: null,
        unfoldMode: 'VIEW',
        swapSourceIndex: null,
        detailTile: null,
        pendingPlacement: null,
        exportModalOpen: false,
      }),

    openUnfold2D: (planetId) => {
      const state = get();
      const targetId =
        planetId ??
        state.selectedPlanetId ??
        getDefaultCurrentPlanetId(state.planets);
      if (!targetId) return;
      set({
        selectedPlanetId: targetId,
        viewMode: 'UNFOLD_2D',
        previewTile: null,
        unfoldMode: 'VIEW',
        swapSourceIndex: null,
        detailTile: null,
        pendingPlacement: null,
      });
    },

    closeUnfold2D: () =>
      set((state) => ({
        viewMode: state.selectedPlanetId ? 'PLANET_FOCUS' : 'SOLAR_SYSTEM',
        unfoldMode: 'VIEW',
        swapSourceIndex: null,
        detailTile: null,
        pendingPlacement: null,
        exportModalOpen: false,
      })),

    setPreviewTile: (tile) => set({ previewTile: tile }),
    setToast: (message) => set({ toastMessage: message }),

    // ──────────────────────────────────────────────────────────────
    // 2. 영화 기록 · 수정 · 삭제 & TOP 10 배치 스테이지 액션
    // ──────────────────────────────────────────────────────────────
    openMovieSearch: (planetId, targetSlotIndex) => {
      const state = get();
      const resolvedPlanetId =
        planetId ??
        state.selectedPlanetId ??
        getDefaultCurrentPlanetId(state.planets);
      if (!resolvedPlanetId) return;
      set({
        movieSearchRequest: {
          planetId: resolvedPlanetId,
          targetSlotIndex,
        },
      });
    },

    closeMovieSearch: () => set({ movieSearchRequest: null }),

    recordMovieAsArchive: (planetId, movie) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      if (!target) return;

      const slot = findNextEmptyArchiveSlot(target.tiles, target.polyhedronType);
      if (slot === -1) {
        const nextTier = getNextPolyhedronTier(target.polyhedronType);
        if (nextTier) {
          set({
            movieSearchRequest: null,
            selectedPlanetId: planetId,
            evolutionPrompt: {
              planetId,
              fromType: target.polyhedronType,
              toType: nextTier,
              reason: 'ALL_FILLED',
              pendingArchiveMovie: movie,
            },
          });
        } else {
          set({
            movieSearchRequest: null,
            toastMessage:
              '행성의 92칸이 모두 가득 찼습니다. 기존 타일을 정리하거나 새 행성을 만들어 주세요.',
          });
        }
        return;
      }

      const newTile: MovieTile = {
        id: `${planetId}-tile-${slot}-${Date.now()}`,
        planetId,
        tileIndex: slot,
        isPentagon: slot < 12,
        rank: undefined,
        tmdbId: movie.tmdbId,
        title: movie.title,
        imageUrl: movie.imageUrl,
        backdropUrl: movie.backdropUrl,
        imageCrop: movie.imageCrop,
        rating: movie.rating,
        review: movie.review,
      };

      const prevCount = Object.keys(target.tiles).length;
      const prevPlanets = state.planets;
      const nextTiles = { ...target.tiles, [slot]: newTile };
      const updatedTarget: Planet = { ...target, tiles: nextTiles };
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? updatedTarget : p
      );
      saveStoredPlanets(nextPlanets);

      const completedHint = getJustCompletedHint(
        prevCount,
        Object.keys(nextTiles).length,
        target.polyhedronType
      );

      set({
        planets: nextPlanets,
        selectedPlanetId: planetId,
        viewMode: 'PLANET_FOCUS',
        movieSearchRequest: null,
        previewTile: newTile,
        tileFocusRequest: {
          planetId,
          tileIndex: slot,
          seq: ++focusSeq,
        },
        toastMessage:
          completedHint ??
          `'${newTile.title}' 기록됨 · 감상 수정이나 TOP 10 이동은 언제든 가능`,
      });

      syncPlanetTilesInBackground(planetId, nextTiles, prevPlanets);
    },

    recordMovieToSlot: (planetId, tileIndex, movie) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      if (!target) return;

      const isTop10 = tileIndex < TOP_RANK_LIMIT;
      const draftTile: MovieTile = {
        id: `${planetId}-tile-${tileIndex}-${Date.now()}`,
        planetId,
        tileIndex,
        isPentagon: tileIndex < 12,
        rank: isTop10 ? tileIndex + 1 : undefined,
        tmdbId: movie.tmdbId,
        title: movie.title,
        imageUrl: movie.imageUrl,
        backdropUrl: movie.backdropUrl,
        imageCrop: movie.imageCrop,
        rating: movie.rating,
        review: movie.review,
      };

      const prevPlanets = state.planets;
      let nextTiles: Record<number, MovieTile>;

      if (isTop10) {
        // Safely relocate any unranked film temporarily occupying `tileIndex` on a 12-face planet
        const placed = placeIntoTop10(
          target.tiles,
          target.polyhedronType,
          draftTile,
          tileIndex
        );
        if (placed.blockedFull) {
          const nextTier = getNextPolyhedronTier(target.polyhedronType);
          if (nextTier) {
            set({
              movieSearchRequest: null,
              evolutionPrompt: {
                planetId,
                fromType: target.polyhedronType,
                toType: nextTier,
                reason: 'ALL_FILLED',
                pendingTop10Movie: {
                  movie,
                  toRankIndex: tileIndex,
                },
              },
            });
          } else {
            set({
              movieSearchRequest: null,
              toastMessage: '행성의 92칸이 모두 차 있어 더 이상 추가할 수 없습니다.',
            });
          }
          return;
        }
        nextTiles = placed.nextTiles;
      } else {
        nextTiles = { ...target.tiles, [tileIndex]: draftTile };
      }

      const prevCount = Object.keys(target.tiles).length;
      const updatedTarget: Planet = { ...target, tiles: nextTiles };
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? updatedTarget : p
      );
      saveStoredPlanets(nextPlanets);

      const completedHint = getJustCompletedHint(
        prevCount,
        Object.keys(nextTiles).length,
        target.polyhedronType
      );
      const savedTile = nextTiles[tileIndex] ?? draftTile;

      set((prev) => ({
        planets: nextPlanets,
        movieSearchRequest: null,
        previewTile: prev.viewMode === 'PLANET_FOCUS' ? savedTile : prev.previewTile,
        tileFocusRequest:
          prev.viewMode === 'PLANET_FOCUS'
            ? { planetId, tileIndex, seq: ++focusSeq }
            : prev.tileFocusRequest,
        toastMessage:
          completedHint ??
          (isTop10
            ? `TOP 10 #${tileIndex + 1}위에 '${savedTile.title}' 등록됨`
            : `'${savedTile.title}' 일반 기록에 저장됨`),
      }));

      syncPlanetTilesInBackground(planetId, nextTiles, prevPlanets);
    },

    startPlacementForNewMovie: (planetId, movie) => {
      const draftTile: MovieTile = {
        id: `${planetId}-draft-${Date.now()}`,
        planetId,
        tileIndex: -1,
        isPentagon: true,
        rank: undefined,
        tmdbId: movie.tmdbId,
        title: movie.title,
        imageUrl: movie.imageUrl,
        backdropUrl: movie.backdropUrl,
        imageCrop: movie.imageCrop,
        rating: movie.rating,
        review: movie.review,
      };

      set({
        selectedPlanetId: planetId,
        viewMode: 'UNFOLD_2D',
        rankingLayout: 'TOP10_TRIANGLE',
        unfoldMode: 'VIEW',
        movieSearchRequest: null,
        detailTile: null,
        previewTile: null,
        swapSourceIndex: null,
        pendingPlacement: {
          planetId,
          movie: draftTile,
        },
      });
    },

    startPlacementFromExistingTile: (planetId, sourceTileIndex) => {
      const target = get().planets.find((p) => p.id === planetId);
      const movie = target?.tiles[sourceTileIndex];
      if (!target || !movie) return;

      set({
        selectedPlanetId: planetId,
        viewMode: 'UNFOLD_2D',
        rankingLayout: 'TOP10_TRIANGLE',
        unfoldMode: 'VIEW',
        detailTile: null,
        previewTile: null,
        swapSourceIndex: null,
        pendingPlacement: {
          planetId,
          movie,
          sourceTileIndex,
        },
      });
    },

    commitPendingPlacement: (toRankIndex) => {
      const state = get();
      const pending = state.pendingPlacement;
      if (!pending) return;

      const target = state.planets.find((p) => p.id === pending.planetId);
      if (!target) return;

      const result = placeIntoTop10(
        target.tiles,
        target.polyhedronType,
        pending.movie,
        toRankIndex,
        pending.sourceTileIndex
      );

      if (result.blockedFull) {
        const nextTier = getNextPolyhedronTier(target.polyhedronType);
        if (nextTier) {
          set({
            pendingPlacement: null,
            evolutionPrompt: {
              planetId: target.id,
              fromType: target.polyhedronType,
              toType: nextTier,
              reason: 'ALL_FILLED',
              pendingTop10Movie:
                pending.sourceTileIndex === undefined
                  ? {
                      movie: {
                        tmdbId: pending.movie.tmdbId,
                        title: pending.movie.title,
                        imageUrl: pending.movie.imageUrl,
                        backdropUrl: pending.movie.backdropUrl,
                        imageCrop: pending.movie.imageCrop,
                        rating: pending.movie.rating,
                        review: pending.movie.review,
                      },
                      toRankIndex,
                    }
                  : undefined,
            },
          });
        } else {
          set({
            pendingPlacement: null,
            toastMessage: '행성의 92칸이 모두 차 있어 더 이상 추가할 수 없습니다.',
          });
        }
        return;
      }

      let message = `'${pending.movie.title}' → TOP 10 #${toRankIndex + 1}위 등록 완료`;
      if (result.demotedToArchive) {
        message = `'${pending.movie.title}' → #${toRankIndex + 1}위 ('${result.demotedToArchive.title}'은 일반 기록으로 이동)`;
      } else if (result.shiftedCount > 0) {
        message = `'${pending.movie.title}' → #${toRankIndex + 1}위 (뒤 순위 ${result.shiftedCount}편 자동 밀림)`;
      }

      const prevCount = Object.keys(target.tiles).length;
      const prevPlanets = state.planets;
      const updatedTarget: Planet = { ...target, tiles: result.nextTiles };
      const nextPlanets = prevPlanets.map((p) =>
        p.id === target.id ? updatedTarget : p
      );
      saveStoredPlanets(nextPlanets);

      const completedHint =
        pending.sourceTileIndex === undefined
          ? getJustCompletedHint(
              prevCount,
              Object.keys(result.nextTiles).length,
              target.polyhedronType
            )
          : null;

      set({
        planets: nextPlanets,
        pendingPlacement: null,
        toastMessage: completedHint ?? message,
      });

      syncPlanetTilesInBackground(target.id, result.nextTiles, prevPlanets);
    },

    cancelPendingPlacement: () => set({ pendingPlacement: null }),

    demoteFromTop10: (planetId, tileIndex) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      const movie = target?.tiles[tileIndex];
      if (!target || !movie || tileIndex >= TOP_RANK_LIMIT) return;

      const { nextTiles, targetArchiveSlot } = demoteTileToArchive(
        target.tiles,
        target.polyhedronType,
        tileIndex
      );

      if (targetArchiveSlot === -1) {
        const nextTier = getNextPolyhedronTier(target.polyhedronType);
        if (nextTier) {
          set({
            detailTile: null,
            evolutionPrompt: {
              planetId,
              fromType: target.polyhedronType,
              toType: nextTier,
              reason: 'ARCHIVE_FULL',
            },
          });
        } else {
          set({
            toastMessage: '일반 기록 빈 칸이 없어 이동할 수 없습니다.',
          });
        }
        return;
      }

      const prevPlanets = state.planets;
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? { ...p, tiles: nextTiles } : p
      );
      saveStoredPlanets(nextPlanets);

      set({
        planets: nextPlanets,
        detailTile: null,
        previewTile: null,
        toastMessage: `'${movie.title}'이(가) TOP 10에서 일반 기록으로 이동했습니다`,
      });

      syncPlanetTilesInBackground(planetId, nextTiles, prevPlanets);
    },

    updateMovieTile: (planetId, tileIndex, patch) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      const existing = target?.tiles[tileIndex];
      if (!target || !existing) return;

      const updatedTile: MovieTile = {
        ...existing,
        ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl } : {}),
        ...(patch.backdropUrl !== undefined ? { backdropUrl: patch.backdropUrl } : {}),
        ...(patch.imageCrop !== undefined ? { imageCrop: patch.imageCrop } : {}),
        rating: patch.rating,
        review: patch.review,
      };

      const prevPlanets = state.planets;
      const nextTiles = { ...target.tiles, [tileIndex]: updatedTile };
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? { ...p, tiles: nextTiles } : p
      );
      saveStoredPlanets(nextPlanets);

      set((prev) => ({
        planets: nextPlanets,
        detailTile:
          prev.detailTile?.planetId === planetId &&
          prev.detailTile?.tileIndex === tileIndex
            ? updatedTile
            : prev.detailTile,
        previewTile:
          prev.previewTile?.planetId === planetId &&
          prev.previewTile?.tileIndex === tileIndex
            ? updatedTile
            : prev.previewTile,
        toastMessage: `'${updatedTile.title}' 기록이 저장되었습니다`,
      }));

      syncPlanetTilesInBackground(planetId, nextTiles, prevPlanets);
    },

    deleteMovieTile: (planetId, tileIndex) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      const existing = target?.tiles[tileIndex];
      if (!target || !existing) return;

      const prevPlanets = state.planets;
      const nextTiles = { ...target.tiles };
      delete nextTiles[tileIndex];

      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? { ...p, tiles: nextTiles } : p
      );
      saveStoredPlanets(nextPlanets);

      set((prev) => ({
        planets: nextPlanets,
        detailTile: null,
        previewTile:
          prev.previewTile?.planetId === planetId &&
          prev.previewTile?.tileIndex === tileIndex
            ? null
            : prev.previewTile,
        toastMessage: `'${existing.title}' 기록이 삭제되었습니다`,
      }));

      syncPlanetTilesInBackground(planetId, nextTiles, prevPlanets);
    },

    // ──────────────────────────────────────────────────────────────
    // 3. 2D 순위판 상태 & 한 손/드래그 순위 이동 액션
    // ──────────────────────────────────────────────────────────────
    setRankingLayout: (layout) =>
      set({
        rankingLayout: layout,
        swapSourceIndex: null,
        pendingPlacement: null,
      }),

    setUnfoldMode: (mode) =>
      set({
        unfoldMode: mode,
        swapSourceIndex: null,
        detailTile: mode === 'EDIT' ? null : get().detailTile,
        pendingPlacement: null,
      }),

    setSwapSourceIndex: (tileIndex) => set({ swapSourceIndex: tileIndex }),
    setDetailTile: (tile) => set({ detailTile: tile }),
    setExportModalOpen: (open) => set({ exportModalOpen: open }),

    swapTiles: (planetId, fromIndex, toIndex) => {
      if (fromIndex === toIndex) {
        set({ swapSourceIndex: null });
        return;
      }

      const state = get();
      const prevPlanets = state.planets;
      let statusMessage: string | null = null;
      let updatedTargetTiles: Record<number, MovieTile> | null = null;

      const nextPlanets = prevPlanets.map((planet) => {
        if (planet.id !== planetId) return planet;
        const moving = planet.tiles[fromIndex];
        if (!moving) return planet;

        if (isRankedTile(moving) && toIndex < TOP_RANK_LIMIT) {
          const { nextTiles, shiftedCount } = reorderWithinTop10(
            planet.tiles,
            planet.polyhedronType,
            fromIndex,
            toIndex
          );
          updatedTargetTiles = nextTiles;
          statusMessage =
            shiftedCount > 0
              ? `'${moving.title}' → #${toIndex + 1}위 (뒤 순위 ${shiftedCount}편 자동 밀림)`
              : `'${moving.title}' → #${toIndex + 1}위로 이동했습니다`;
          return { ...planet, tiles: nextTiles };
        }

        if (!isRankedTile(moving) && toIndex < TOP_RANK_LIMIT) {
          const res = placeIntoTop10(
            planet.tiles,
            planet.polyhedronType,
            moving,
            toIndex,
            fromIndex
          );
          if (res.blockedFull) return planet;
          updatedTargetTiles = res.nextTiles;
          statusMessage = res.demotedToArchive
            ? `'${moving.title}' → #${toIndex + 1}위 ('${res.demotedToArchive.title}'은 일반 기록으로 이동)`
            : `'${moving.title}' → TOP 10 #${toIndex + 1}위로 이동했습니다`;
          return { ...planet, tiles: res.nextTiles };
        }

        return planet;
      });

      if (!updatedTargetTiles) {
        set({ swapSourceIndex: null });
        return;
      }

      saveStoredPlanets(nextPlanets);

      set({
        planets: nextPlanets,
        swapSourceIndex: null,
        toastMessage: statusMessage ?? state.toastMessage,
      });

      syncPlanetTilesInBackground(planetId, updatedTargetTiles, prevPlanets);
    },

    // ──────────────────────────────────────────────────────────────
    // 4. 인증(Google / 이메일·비밀번호) · 행성 생성/설정/진화/폭파 액션
    // ──────────────────────────────────────────────────────────────
    initializeAuth: () => {
      if (!supabase) {
        set({ authReady: true });
        return () => {};
      }

      supabase.auth.getSession().then(({ data }) => {
        void handleUserSession(data.session?.user ?? null);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        void handleUserSession(session?.user ?? null);
      });

      return () => subscription.unsubscribe();
    },

    setAuthModalOpen: (open) => set({ authModalOpen: open }),
    setCreatePlanetModalOpen: (open) => set({ createPlanetModalOpen: open }),
    setPlanetSettingsOpen: (open) => set({ planetSettingsOpen: open }),
    setActiveTourScreen: (screen) => set({ activeTourScreen: screen }),
    dismissEvolutionPrompt: () => set({ evolutionPrompt: null }),

    confirmEvolutionPrompt: async () => {
      const prompt = get().evolutionPrompt;
      if (!prompt) return;
      set({ evolutionPrompt: null });
      await get().upgradePlanetPolyhedron(prompt.planetId, prompt.toType);
      if (prompt.pendingArchiveMovie) {
        get().recordMovieAsArchive(prompt.planetId, prompt.pendingArchiveMovie);
      } else if (prompt.pendingTop10Movie) {
        get().recordMovieToSlot(
          prompt.planetId,
          prompt.pendingTop10Movie.toRankIndex,
          prompt.pendingTop10Movie.movie
        );
      }
    },

    signInWithOAuth: async (provider) => {
      if (!supabase) {
        set({ toastMessage: '.env.local에 Supabase URL/Key를 먼저 입력해 주세요.' });
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) {
        set({
          toastMessage: `${provider === 'google' ? 'Google' : 'Kakao'} 로그인 오류: ${error.message}`,
        });
      }
    },

    signInWithEmailPassword: async (email, password) => {
      if (!supabase) {
        return {
          ok: false,
          error: '.env.local에 Supabase URL/Key가 설정되어 있지 않습니다.',
        };
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login credentials')) {
          return {
            ok: false,
            error: '이메일 또는 비밀번호가 올바르지 않습니다.',
          };
        }
        if (msg.includes('email not confirmed')) {
          return {
            ok: false,
            error: '이메일 인증이 필요합니다. 메일함을 확인해 주세요.',
          };
        }
        return { ok: false, error: error.message };
      }
      set({ authModalOpen: false });
      return { ok: true };
    },

    signUpWithEmailPassword: async (email, password) => {
      if (!supabase) {
        return {
          ok: false,
          error: '.env.local에 Supabase URL/Key가 설정되어 있지 않습니다.',
        };
      }
      if (password.length < 6) {
        return {
          ok: false,
          error: '비밀번호는 6자 이상으로 입력해 주세요.',
        };
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('already registered')) {
          return {
            ok: false,
            error: '이미 가입된 이메일입니다. 로그인 탭을 이용해 주세요.',
          };
        }
        if (msg.includes('password')) {
          return {
            ok: false,
            error: '비밀번호는 6자 이상으로 입력해 주세요.',
          };
        }
        if (msg.includes('rate limit')) {
          return {
            ok: false,
            error:
              '인증 메일 발송 한도에 도달했습니다. Supabase Email 설정에서 Confirm email을 끄면 메일 발송 없이 바로 가입됩니다.',
          };
        }
        return { ok: false, error: error.message };
      }

      // Supabase returns empty identities when email already exists (with enumeration protection)
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        return {
          ok: false,
          error: '이미 가입된 이메일입니다. 로그인 탭을 이용해 주세요.',
        };
      }

      if (data.session) {
        set({ authModalOpen: false });
        return { ok: true, needsEmailConfirmation: false };
      }
      return { ok: true, needsEmailConfirmation: true };
    },

    signOut: async () => {
      if (supabase) {
        await supabase.auth.signOut();
      }
      syncedUserId = null;
      set({
        authUser: null,
        syncStatus: 'idle',
        authModalOpen: false,
        toastMessage: '로그아웃되었습니다 (로컬 게스트 모드로 전환)',
      });
    },

    createNewPlanet: async (input) => {
      const state = get();
      const trimmedName = input.name?.trim() || undefined;
      const newLabel = trimmedName || String(input.year);

      if (
        state.planets.some(
          (p) => getPlanetLabel(p).toLowerCase() === newLabel.toLowerCase()
        )
      ) {
        const msg = `'${newLabel}' 행성이 이미 존재합니다.`;
        set({ toastMessage: msg });
        return { ok: false, error: msg };
      }

      const orbitRadius = getCompactOrbitRadius(state.planets.length);
      const user = state.authUser;
      const prevPlanets = state.planets;

      if (user && supabase) {
        set({ syncStatus: 'syncing' });
        try {
          const created = await createCloudPlanet(user.id, {
            year: input.year,
            name: trimmedName,
            polyhedronType: input.polyhedronType,
            orbitRadius,
            themeColor: input.themeColor,
          });
          const nextPlanets = [...prevPlanets, created];
          saveStoredPlanets(nextPlanets);
          set({
            planets: nextPlanets,
            selectedPlanetId: created.id,
            viewMode: 'PLANET_FOCUS',
            createPlanetModalOpen: false,
            syncStatus: 'idle',
            toastMessage: `'${getPlanetLabel(created)}' 행성(${created.polyhedronType}면체)이 생성되었습니다`,
          });
          return { ok: true };
        } catch (err) {
          console.error('[Mtropy Create Planet Error]', err);
          const e = err as { code?: string; message?: string };
          let friendly = `행성 생성 실패 (${e.code ?? 'ERROR'}): ${e.message ?? '알 수 없는 오류'}`;
          if (e.code === '23505') {
            friendly =
              '같은 연도 중복 제한(planets_user_id_year_key)이 DB에 남아 있습니다. Supabase SQL Editor에서 제약 삭제 SQL을 실행하거나 다른 기준 연도를 선택해 주세요.';
          } else if (
            e.code === 'PGRST204' ||
            (e.message ?? '').toLowerCase().includes('schema cache')
          ) {
            friendly =
              'Supabase에 name 컬럼이 아직 반영되지 않았습니다. SQL 마이그레이션 실행 후 다시 시도해 주세요.';
          }
          // Keep cloud session healthy instead of leaving sync badge permanently red
          set({
            syncStatus: 'idle',
            toastMessage: friendly,
          });
          return { ok: false, error: friendly };
        }
      }

      const localPlanet: Planet = {
        id: `planet-${input.year}-${Date.now()}`,
        year: input.year,
        name: trimmedName,
        polyhedronType: input.polyhedronType,
        orbitRadius,
        themeColor: input.themeColor,
        tiles: {},
      };
      const nextPlanets = [...prevPlanets, localPlanet];
      saveStoredPlanets(nextPlanets);
      set({
        planets: nextPlanets,
        selectedPlanetId: localPlanet.id,
        viewMode: 'PLANET_FOCUS',
        createPlanetModalOpen: false,
        toastMessage: `'${getPlanetLabel(localPlanet)}' 행성(${localPlanet.polyhedronType}면체)이 생성되었습니다`,
      });
      return { ok: true };
    },

    renamePlanet: async (planetId, name) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      if (!target) return { ok: false, error: '행성을 찾을 수 없습니다.' };

      const trimmed = name.trim();
      const prevPlanets = state.planets;
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? { ...p, name: trimmed || undefined } : p
      );
      saveStoredPlanets(nextPlanets);

      const displayLabel = trimmed || String(target.year);
      set({
        planets: nextPlanets,
        toastMessage: `행성 이름이 '${displayLabel}'(으)로 변경되었습니다`,
      });

      const user = state.authUser;
      if (user && supabase) {
        set({ syncStatus: 'syncing' });
        try {
          await updateCloudPlanetName(user.id, planetId, trimmed);
          set({ syncStatus: 'idle' });
        } catch (err) {
          console.error('[Mtropy Rename Planet Error]', err);
          const e = err as { code?: string; message?: string };
          const friendly =
            e.code === 'PGRST204' || (e.message ?? '').toLowerCase().includes('name')
              ? 'Supabase planets 테이블에 name 컬럼이 없습니다. SQL 마이그레이션을 먼저 실행해 주세요.'
              : `이름 저장 실패 (${e.code ?? 'ERROR'}): ${e.message ?? '알 수 없는 오류'}`;
          saveStoredPlanets(prevPlanets);
          set({
            planets: prevPlanets,
            syncStatus: 'idle',
            toastMessage: friendly,
          });
          return { ok: false, error: friendly };
        }
      }
      return { ok: true };
    },

    updatePlanetThemeColor: async (planetId, themeColor) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      if (!target || target.themeColor === themeColor) return;

      const prevPlanets = state.planets;
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? { ...p, themeColor } : p
      );
      saveStoredPlanets(nextPlanets);
      set({ planets: nextPlanets });

      const user = state.authUser;
      if (user && supabase) {
        set({ syncStatus: 'syncing' });
        try {
          await updateCloudPlanetThemeColor(user.id, planetId, themeColor);
          set({ syncStatus: 'idle' });
        } catch (err) {
          console.error('[Mtropy Update Theme Color Error]', err);
          saveStoredPlanets(prevPlanets);
          set({
            planets: prevPlanets,
            syncStatus: 'idle',
            toastMessage: '행성 색상 동기화에 실패해 이전 색상으로 복구되었습니다.',
          });
        }
      }
    },

    upgradePlanetPolyhedron: async (planetId, nextType) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      if (!target) return;

      if (nextType <= target.polyhedronType) {
        set({ toastMessage: '현재 규격보다 큰 다면체로만 진화할 수 있습니다.' });
        return;
      }

      const prevPlanets = state.planets;
      const nextPlanets = prevPlanets.map((p) =>
        p.id === planetId ? { ...p, polyhedronType: nextType } : p
      );
      saveStoredPlanets(nextPlanets);

      set({
        planets: nextPlanets,
        planetSettingsOpen: false,
        toastMessage: `'${getPlanetLabel(target)}' 행성이 ${nextType}면체로 진화했습니다!`,
      });

      const user = state.authUser;
      if (user && supabase) {
        set({ syncStatus: 'syncing' });
        try {
          await updateCloudPlanetPolyhedron(user.id, planetId, nextType);
          set({ syncStatus: 'idle' });
        } catch (err) {
          console.error('[Mtropy Upgrade Polyhedron Error]', err);
          saveStoredPlanets(prevPlanets);
          set({
            planets: prevPlanets,
            syncStatus: 'error',
            toastMessage: '행성 진화 동기화에 실패해 이전 규격으로 복구되었습니다.',
          });
        }
      }
    },

    startPlanetDetonation: (planetId, radius) => {
      const state = get();
      if (state.planets.length <= 1) {
        set({ toastMessage: '마지막 남은 행성은 폭파할 수 없습니다.' });
        return;
      }
      const target = state.planets.find((p) => p.id === planetId);
      if (!target || state.detonatingPlanet) return;

      navigator.vibrate?.([30, 35, 65]);
      set({
        planetSettingsOpen: false,
        detailTile: null,
        previewTile: null,
        selectedPlanetId: planetId,
        viewMode: 'PLANET_FOCUS',
        detonatingPlanet: {
          id: target.id,
          label: getPlanetLabel(target),
          themeColor: target.themeColor,
          radius,
          startedAt: performance.now(),
        },
      });
    },

    finishPlanetDetonation: async (planetId) => {
      const state = get();
      const target = state.planets.find((p) => p.id === planetId);
      if (!target) {
        set({ detonatingPlanet: null });
        return;
      }

      const label = getPlanetLabel(target);
      const prevPlanets = state.planets;
      const nextPlanets = prevPlanets.filter((p) => p.id !== planetId);
      saveStoredPlanets(nextPlanets);

      set({
        planets: nextPlanets,
        detonatingPlanet: null,
        selectedPlanetId: null,
        viewMode: 'SOLAR_SYSTEM',
        tileFocusRequest: null,
        previewTile: null,
        toastMessage: `'${label}' 행성이 폭파되었습니다`,
      });

      const user = state.authUser;
      if (user && supabase) {
        set({ syncStatus: 'syncing' });
        try {
          await deleteCloudPlanet(user.id, planetId);
          set({ syncStatus: 'idle' });
        } catch (err) {
          console.error('[Mtropy Delete Planet Error]', err);
          saveStoredPlanets(prevPlanets);
          set({
            planets: prevPlanets,
            syncStatus: 'idle',
            toastMessage: '클라우드 삭제에 실패해 행성이 복구되었습니다.',
          });
        }
      }
    },
    setOrbitSpeedMode: (mode) => set({ orbitSpeedMode: mode }),
  };
});

import { Suspense, lazy, useEffect, useRef } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SolarScene } from './components/canvas/SolarScene';
import { HudOverlay } from './components/hud/HudOverlay';
import { LongPressRing } from './components/hud/LongPressRing';
import { OnboardingTour } from './components/hud/OnboardingTour';
import { useCineStore } from './store/useCineStore';

const UnfoldOverlay = lazy(() =>
  import('./components/ranking/UnfoldOverlay').then((m) => ({
    default: m.UnfoldOverlay,
  }))
);
const ExportModal = lazy(() =>
  import('./components/ranking/ExportModal').then((m) => ({
    default: m.ExportModal,
  }))
);
const MovieSearchModal = lazy(() =>
  import('./components/modal/MovieSearchModal').then((m) => ({
    default: m.MovieSearchModal,
  }))
);
const TileDetailModal = lazy(() =>
  import('./components/modal/TileDetailModal').then((m) => ({
    default: m.TileDetailModal,
  }))
);
const AuthModal = lazy(() =>
  import('./components/modal/AuthModal').then((m) => ({
    default: m.AuthModal,
  }))
);
const CreatePlanetModal = lazy(() =>
  import('./components/modal/CreatePlanetModal').then((m) => ({
    default: m.CreatePlanetModal,
  }))
);
const PlanetSettingsModal = lazy(() =>
  import('./components/modal/PlanetSettingsModal').then((m) => ({
    default: m.PlanetSettingsModal,
  }))
);
const EvolutionPromptModal = lazy(() =>
  import('./components/modal/EvolutionPromptModal').then((m) => ({
    default: m.EvolutionPromptModal,
  }))
);

/**
 * Latches true once `active` becomes true, so heavy overlays/modals are NOT downloaded
 * on initial page load, yet remain mounted after first open for smooth AnimatePresence exits.
 */
function useEverActive(active: boolean): boolean {
  const ref = useRef(active);
  if (active) ref.current = true;
  return ref.current;
}

export function App() {
  const initializeAuth = useCineStore((s) => s.initializeAuth);

  const showUnfold = useEverActive(useCineStore((s) => s.viewMode === 'UNFOLD_2D'));
  const showExport = useEverActive(useCineStore((s) => s.exportModalOpen));
  const showMovieSearch = useEverActive(
    useCineStore((s) => s.movieSearchRequest !== null)
  );
  const showTileDetail = useEverActive(useCineStore((s) => s.detailTile !== null));
  const showAuth = useEverActive(useCineStore((s) => s.authModalOpen));
  const showCreatePlanet = useEverActive(
    useCineStore((s) => s.createPlanetModalOpen)
  );
  const showPlanetSettings = useEverActive(
    useCineStore((s) => s.planetSettingsOpen)
  );
  const showEvolution = useEverActive(
    useCineStore((s) => s.evolutionPrompt !== null)
  );

  useEffect(() => {
    return initializeAuth();
  }, [initializeAuth]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#05070d]">
      <SolarScene />
      <HudOverlay />
      <LongPressRing />
      <OnboardingTour />
      <Suspense fallback={null}>
        {showUnfold && <UnfoldOverlay />}
        {showExport && <ExportModal />}
        {showMovieSearch && <MovieSearchModal />}
        {showTileDetail && <TileDetailModal />}
        {showAuth && <AuthModal />}
        {showCreatePlanet && <CreatePlanetModal />}
        {showPlanetSettings && <PlanetSettingsModal />}
        {showEvolution && <EvolutionPromptModal />}
      </Suspense>
      <Analytics />
    </div>
  );
}

export default App;

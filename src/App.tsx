import { useEffect } from 'react';
import { SolarScene } from './components/canvas/SolarScene';
import { HudOverlay } from './components/hud/HudOverlay';
import { LongPressRing } from './components/hud/LongPressRing';
import { OnboardingTour } from './components/hud/OnboardingTour';
import { UnfoldOverlay } from './components/ranking/UnfoldOverlay';
import { ExportModal } from './components/ranking/ExportModal';
import { MovieSearchModal } from './components/modal/MovieSearchModal';
import { TileDetailModal } from './components/modal/TileDetailModal';
import { AuthModal } from './components/modal/AuthModal';
import { CreatePlanetModal } from './components/modal/CreatePlanetModal';
import { PlanetSettingsModal } from './components/modal/PlanetSettingsModal';
import { EvolutionPromptModal } from './components/modal/EvolutionPromptModal';
import { useCineStore } from './store/useCineStore';

export function App() {
  const initializeAuth = useCineStore((s) => s.initializeAuth);

  useEffect(() => {
    return initializeAuth();
  }, [initializeAuth]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#05070d]">
      <SolarScene />
      <HudOverlay />
      <LongPressRing />
      <OnboardingTour />
      <UnfoldOverlay />
      <ExportModal />
      <MovieSearchModal />
      <TileDetailModal />
      <AuthModal />
      <CreatePlanetModal />
      <PlanetSettingsModal />
      <EvolutionPromptModal />
    </div>
  );
}

export default App;

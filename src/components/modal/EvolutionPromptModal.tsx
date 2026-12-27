import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { getPlanetLabel } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';

export function EvolutionPromptModal() {
  const prompt = useCineStore((s) => s.evolutionPrompt);
  const planets = useCineStore((s) => s.planets);
  const dismissEvolutionPrompt = useCineStore((s) => s.dismissEvolutionPrompt);
  const confirmEvolutionPrompt = useCineStore((s) => s.confirmEvolutionPrompt);

  const [evolving, setEvolving] = useState(false);

  const planet = useMemo(
    () => (prompt ? planets.find((p) => p.id === prompt.planetId) ?? null : null),
    [planets, prompt]
  );

  const addedSlots = prompt ? prompt.toType - prompt.fromType : 0;

  const handleConfirm = async () => {
    if (evolving) return;
    setEvolving(true);
    await confirmEvolutionPrompt();
    setEvolving(false);
  };

  return (
    <AnimatePresence>
      {prompt && planet && (
        <motion.div
          key="evolution-prompt-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={dismissEvolutionPrompt}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#05070d]/80 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#d4af37]/50 bg-[#080d18] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>PLANET EVOLUTION</span>
              </div>
              <button
                type="button"
                onClick={dismissEvolutionPrompt}
                aria-label="닫기"
                className="rounded-full p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#d4af37]/50 bg-[#d4af37]/15 text-[#d4af37]">
                <Sparkles className="h-6 w-6" />
              </div>

              <h3 className="mt-3 text-base font-semibold text-slate-100">
                {prompt.reason === 'ALL_FILLED'
                  ? `'${getPlanetLabel(planet)}' ${prompt.fromType}칸을 모두 채웠습니다!`
                  : `일반 기록 빈 칸이 모두 찼습니다`}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                행성을 <strong className="text-[#f3dca2]">{prompt.toType}면체</strong>로
                진화해 <strong className="text-[#f3dca2]">+{addedSlots}칸</strong>을 더
                열어볼까요?
                <br />
                기존 TOP 10 순위와 기록은 그대로 보존됩니다.
              </p>

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={evolving}
                  onClick={() => void handleConfirm()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d4af37]/65 bg-[#d4af37]/20 py-3 text-xs font-semibold text-[#f3dca2] transition active:scale-[0.98] disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4 text-[#d4af37]" />
                  <span>
                    {evolving
                      ? '진화 중...'
                      : prompt.pendingArchiveMovie || prompt.pendingTop10Movie
                        ? `${prompt.toType}면체로 진화하고 바로 기록`
                        : `${prompt.toType}면체로 진화하기 (+${addedSlots}칸)`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={dismissEvolutionPrompt}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/60 py-2.5 text-xs font-medium text-slate-400 transition active:scale-[0.98]"
                >
                  나중에 할게요
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

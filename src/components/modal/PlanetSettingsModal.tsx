import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Flame, PencilLine, Sparkles, X } from 'lucide-react';
import { getPlanetLabel, type PolyhedronType } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';
import { getPlanetRadius } from '../canvas/planetRegistry';

const TIERS: { value: PolyhedronType; title: string; subtitle: string }[] = [
  { value: 12, title: '12면체', subtitle: '시작 규격 · TOP 10 + 일반 2칸' },
  { value: 32, title: '32면체', subtitle: '오각 12 + 육각 20 · +20칸 확장' },
  { value: 42, title: '42면체', subtitle: '오각 12 + 육각 30 · +10칸 확장' },
  { value: 92, title: '92면체', subtitle: '오각 12 + 육각 80 · 시네필 규격' },
];

const THEME_COLORS = [
  { hex: '#d4af37', name: 'Gold' },
  { hex: '#60a5fa', name: 'Cobalt' },
  { hex: '#34d399', name: 'Emerald' },
  { hex: '#a78bfa', name: 'Violet' },
  { hex: '#f472b6', name: 'Rose' },
  { hex: '#fb923c', name: 'Amber' },
];

export function PlanetSettingsModal() {
  const open = useCineStore((s) => s.planetSettingsOpen);
  const planets = useCineStore((s) => s.planets);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);
  const setPlanetSettingsOpen = useCineStore((s) => s.setPlanetSettingsOpen);
  const renamePlanet = useCineStore((s) => s.renamePlanet);
  const updatePlanetThemeColor = useCineStore((s) => s.updatePlanetThemeColor);
  const upgradePlanetPolyhedron = useCineStore((s) => s.upgradePlanetPolyhedron);
  const startPlanetDetonation = useCineStore((s) => s.startPlanetDetonation);

  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [upgrading, setUpgrading] = useState(false);
  const [confirmDetonate, setConfirmDetonate] = useState(false);

  const planet = useMemo(
    () => planets.find((p) => p.id === selectedPlanetId) ?? null,
    [planets, selectedPlanetId]
  );

  useEffect(() => {
    if (open && planet) {
      setNameDraft(planet.name ?? '');
      setNameError(null);
      setConfirmDetonate(false);
    }
  }, [open, planet]);

  const filledCount = planet ? Object.keys(planet.tiles).length : 0;
  const isNameDirty =
    planet !== null && nameDraft.trim() !== (planet.name ?? '').trim();

  const handleSaveName = async () => {
    if (!planet || savingName || !isNameDirty) return;
    setSavingName(true);
    setNameError(null);
    const res = await renamePlanet(planet.id, nameDraft);
    setSavingName(false);
    if (!res.ok && res.error) {
      setNameError(res.error);
    }
  };

  const handleUpgrade = async (nextType: PolyhedronType) => {
    if (!planet || upgrading || nextType <= planet.polyhedronType) return;
    setUpgrading(true);
    await upgradePlanetPolyhedron(planet.id, nextType);
    setUpgrading(false);
  };

  return (
    <AnimatePresence>
      {open && planet && (
        <motion.div
          key="planet-settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setPlanetSettingsOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#05070d]/80 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#080d18] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
                  PLANET SETTINGS
                </p>
                <h3 className="text-sm font-semibold text-slate-100">
                  {getPlanetLabel(planet)} ({filledCount}/{planet.polyhedronType})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPlanetSettingsOpen(false)}
                aria-label="닫기"
                className="rounded-full p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-4">
              {/* Planet Name Editor */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1 font-mono text-[10px] tracking-wider text-slate-400">
                    <PencilLine className="h-3 w-3 text-[#d4af37]" />
                    <span>PLANET NAME</span>
                  </span>
                  <span className="text-[10px] text-slate-500">
                    비우면 기본 연도({planet.year})
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={16}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder={`${planet.year} · 예: 인생영화, 봉준호 감독전`}
                    className="min-w-0 flex-1 rounded-xl border border-slate-700/80 bg-[#0b1120] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!isNameDirty || savingName}
                    onClick={() => void handleSaveName()}
                    className="shrink-0 rounded-xl border border-[#d4af37]/55 bg-[#d4af37]/15 px-3.5 py-2 text-xs font-semibold text-[#f3dca2] transition active:scale-95 disabled:opacity-40"
                  >
                    {savingName ? '저장...' : '저장'}
                  </button>
                </div>
                {nameError && (
                  <p className="mt-1.5 text-[11px] text-rose-300">{nameError}</p>
                )}
              </div>

              {/* Planet Display / Atmosphere Color */}
              <div>
                <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                  DISPLAY COLOR
                </div>
                <div className="flex items-center gap-2.5">
                  {THEME_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => void updatePlanetThemeColor(planet.id, c.hex)}
                      aria-label={c.name}
                      style={{ backgroundColor: c.hex }}
                      className={`h-7 w-7 rounded-full transition ${
                        planet.themeColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#080d18]'
                          : 'opacity-65 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Polyhedron Evolution Section */}
              <div className="border-t border-slate-800/80 pt-3.5">
                <div className="mb-2 font-mono text-[10px] tracking-wider text-slate-400">
                  POLYHEDRON EVOLUTION
                </div>
                <p className="mb-3 rounded-xl border border-slate-800/90 bg-[#0b1120]/80 p-3 text-[11px] leading-relaxed text-slate-300">
                  칸을 다 채우면 다음 규격으로 진화할 수 있습니다.{' '}
                  <strong className="text-[#f3dca2]">
                    기존 TOP 10 순위와 모든 기록은 그대로 보존
                  </strong>
                  됩니다.
                </p>

                <div className="space-y-2">
                  {TIERS.map((tier) => {
                    const isCurrent = tier.value === planet.polyhedronType;
                    const isLower = tier.value < planet.polyhedronType;
                    const canUpgrade = tier.value > planet.polyhedronType;

                    return (
                      <button
                        key={tier.value}
                        type="button"
                        disabled={!canUpgrade || upgrading}
                        onClick={() => void handleUpgrade(tier.value)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition ${
                          isCurrent
                            ? 'border-[#d4af37]/70 bg-[#d4af37]/12 text-[#f3dca2]'
                            : canUpgrade
                              ? 'border-slate-700/80 bg-[#0b1120] text-slate-100 hover:border-[#d4af37]/50 active:scale-[0.98]'
                              : 'cursor-default border-slate-800/60 bg-[#0b1120]/40 text-slate-500 opacity-55'
                        }`}
                      >
                        <div>
                          <div className="font-mono text-xs font-semibold">
                            {tier.title}
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {tier.subtitle}
                          </div>
                        </div>

                        {isCurrent ? (
                          <span className="flex items-center gap-1 rounded-full bg-[#d4af37]/20 px-2 py-0.5 font-mono text-[10px] text-[#f3dca2]">
                            <Check className="h-3 w-3" />
                            현재
                          </span>
                        ) : canUpgrade ? (
                          <span className="flex items-center gap-1 rounded-full border border-[#d4af37]/45 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#f3dca2]">
                            <Sparkles className="h-3 w-3 text-[#d4af37]" />
                            진화
                          </span>
                        ) : isLower ? (
                          <span className="font-mono text-[10px] text-slate-600">
                            완료
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Danger Zone: Planet Detonation */}
              <div className="border-t border-slate-800/80 pt-3.5">
                <div className="mb-2 font-mono text-[10px] tracking-wider text-rose-400/85">
                  DANGER ZONE
                </div>

                {planets.length <= 1 ? (
                  <p className="rounded-xl border border-slate-800/80 bg-[#0b1120]/60 px-3 py-2.5 text-[11px] text-slate-500">
                    태양계에 마지막으로 남은 행성은 폭파할 수 없습니다.
                  </p>
                ) : !confirmDetonate ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDetonate(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 py-2.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 active:scale-[0.98]"
                  >
                    <Flame className="h-3.5 w-3.5 text-rose-400" />
                    <span>행성 폭파</span>
                  </button>
                ) : (
                  <div className="space-y-2.5 rounded-xl border border-rose-500/50 bg-rose-500/12 p-3">
                    <p className="text-[11px] leading-relaxed text-rose-200">
                      정말 <strong>'{getPlanetLabel(planet)}'</strong> 행성과
                      기록된 영화 <strong>{filledCount}편</strong>을 영구 폭파할까요?
                      이 작업은 되돌릴 수 없습니다.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDetonate(false)}
                        className="flex-1 rounded-lg border border-slate-700/80 bg-slate-900/80 py-2 text-xs font-medium text-slate-300 active:scale-95"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startPlanetDetonation(
                            planet.id,
                            getPlanetRadius(planet.polyhedronType)
                          )
                        }
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-500/80 bg-rose-600/85 py-2 text-xs font-semibold text-white active:scale-95"
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>폭파 실행</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

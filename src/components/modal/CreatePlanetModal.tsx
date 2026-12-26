import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Orbit, X } from 'lucide-react';
import type { PolyhedronType } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';

const POLYHEDRON_OPTIONS: { value: PolyhedronType; label: string; desc: string }[] = [
  { value: 12, label: '12면체', desc: '기본 시작 · 12칸 다 채우면 32면체 진화' },
  { value: 32, label: '32면체', desc: '확장형 · TOP 10 + 일반 22칸' },
  { value: 42, label: '42면체', desc: '대용량 · TOP 10 + 일반 32칸' },
  { value: 92, label: '92면체', desc: '시네필 · TOP 10 + 일반 82칸' },
];

const THEME_SUGGESTIONS = ['인생영화', '봉준호 감독전', 'SF 명작선', '지브리 컬렉션'];

const THEME_COLORS = [
  { hex: '#d4af37', name: 'Gold' },
  { hex: '#60a5fa', name: 'Cobalt' },
  { hex: '#34d399', name: 'Emerald' },
  { hex: '#a78bfa', name: 'Violet' },
  { hex: '#f472b6', name: 'Rose' },
  { hex: '#fb923c', name: 'Amber' },
];

const YEARS = [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020];

export function CreatePlanetModal() {
  const open = useCineStore((s) => s.createPlanetModalOpen);
  const planets = useCineStore((s) => s.planets);
  const setCreatePlanetModalOpen = useCineStore((s) => s.setCreatePlanetModalOpen);
  const createNewPlanet = useCineStore((s) => s.createNewPlanet);

  const existingYears = useMemo(() => new Set(planets.map((p) => p.year)), [planets]);

  const [name, setName] = useState('');
  const [year, setYear] = useState<number>(2026);
  const [polyhedronType, setPolyhedronType] = useState<PolyhedronType>(12);
  const [themeColor, setThemeColor] = useState<string>('#60a5fa');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setPolyhedronType(12);
      setErrorMsg(null);
      const firstUnusedYear = YEARS.find((y) => !existingYears.has(y)) ?? 2026;
      setYear(firstUnusedYear);
    }
  }, [open, existingYears]);

  const previewLabel = name.trim() || String(year);

  const handleCreate = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const res = await createNewPlanet({
      year,
      name: name.trim() || undefined,
      polyhedronType,
      themeColor,
    });
    setSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="create-planet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setCreatePlanetModalOpen(false)}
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
                  NEW PLANET
                </p>
                <h3 className="text-sm font-semibold text-slate-100">
                  새 행성 만들기
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreatePlanetModalOpen(false)}
                aria-label="닫기"
                className="rounded-full p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-4">
              {/* Custom Curation Name */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-wider text-slate-400">
                    PLANET NAME (OPTIONAL)
                  </span>
                  <span className="text-[10px] text-slate-500">
                    비우면 연도로 표시
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={16}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 인생영화, 봉준호 감독전, 2025..."
                  className="w-full rounded-xl border border-slate-700/80 bg-[#0b1120] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {THEME_SUGGESTIONS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setName(tag)}
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] transition ${
                        name === tag
                          ? 'border-[#d4af37]/60 bg-[#d4af37]/15 text-[#f3dca2]'
                          : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Base Year Picker */}
              <div>
                <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                  BASE YEAR
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {YEARS.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setYear(y)}
                      className={`rounded-lg border py-1.5 font-mono text-xs transition ${
                        year === y
                          ? 'border-[#d4af37]/70 bg-[#d4af37]/15 text-[#f3dca2]'
                          : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>

              {/* Polyhedron Spec Picker (Default 12) */}
              <div>
                <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                  STARTING SPEC
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {POLYHEDRON_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPolyhedronType(opt.value)}
                      className={`rounded-xl border px-3 py-2 text-left transition ${
                        polyhedronType === opt.value
                          ? 'border-[#d4af37]/70 bg-[#d4af37]/12 text-[#f3dca2]'
                          : 'border-slate-800 bg-[#0b1120] text-slate-300'
                      }`}
                    >
                      <div className="font-mono text-xs font-semibold">
                        {opt.label}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme Color Picker */}
              <div>
                <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                  ATMOSPHERE TINT
                </div>
                <div className="flex items-center gap-2.5">
                  {THEME_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setThemeColor(c.hex)}
                      aria-label={c.name}
                      style={{ backgroundColor: c.hex }}
                      className={`h-7 w-7 rounded-full transition ${
                        themeColor === c.hex
                          ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#080d18]'
                          : 'opacity-65 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/12 p-3 text-[11px] leading-relaxed text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCreate()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d4af37]/60 bg-[#d4af37]/18 py-3 text-xs font-semibold text-[#f3dca2] transition active:scale-[0.98] disabled:opacity-50"
              >
                <Orbit className="h-4 w-4 text-[#d4af37]" />
                <span>
                  {submitting ? '생성 중...' : `'${previewLabel}' 행성 궤도에 올리기`}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

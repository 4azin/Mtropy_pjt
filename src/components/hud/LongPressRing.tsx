import { useEffect, useState } from 'react';
import { longPressBus, type LongPressSnapshot } from './gestureBus';

const RADIUS = 28;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function LongPressRing() {
  const [snap, setSnap] = useState<LongPressSnapshot>({
    active: false,
    x: 0,
    y: 0,
    progress: 0,
  });

  useEffect(() => {
    return longPressBus.subscribe(setSnap);
  }, []);

  if (!snap.active) return null;

  const dashOffset = CIRCUMFERENCE * (1 - snap.progress);

  return (
    <div
      className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2"
      style={{ left: snap.x, top: snap.y }}
    >
      <svg width="72" height="72" viewBox="0 0 72 72" className="-rotate-90">
        <circle
          cx="36"
          cy="36"
          r={RADIUS}
          fill="none"
          stroke="rgba(148, 163, 184, 0.25)"
          strokeWidth="2"
        />
        <circle
          cx="36"
          cy="36"
          r={RADIUS}
          fill="none"
          stroke="#d4af37"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
        />
      </svg>
    </div>
  );
}

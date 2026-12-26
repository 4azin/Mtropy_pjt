export interface LongPressSnapshot {
  active: boolean;
  x: number;
  y: number;
  progress: number; // 0..1
}

type Listener = (snapshot: LongPressSnapshot) => void;

const listeners = new Set<Listener>();
let current: LongPressSnapshot = { active: false, x: 0, y: 0, progress: 0 };

export const longPressBus = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    listener(current);
    return () => {
      listeners.delete(listener);
    };
  },
  emit(next: LongPressSnapshot) {
    current = next;
    for (const l of listeners) l(next);
  },
  reset() {
    if (!current.active && current.progress === 0) return;
    current = { active: false, x: 0, y: 0, progress: 0 };
    for (const l of listeners) l(current);
  },
};

/**
 * Tracks active touch/pointer IDs globally on the 3D canvas
 * so multi-touch (pinch zoom) immediately cancels tap & long-press.
 */
export const activePointerIds = new Set<number>();

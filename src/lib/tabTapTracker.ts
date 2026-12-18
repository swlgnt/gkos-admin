import type { TabName } from './tabPrefsLogic';

export function createTabTapTracker(opts: {
  windowMs?: number;
  onDoubleTap: (tab: TabName) => void;
  onTripleTap: (tab: TabName) => void;
}) {
  const windowMs = opts.windowMs ?? 450;
  let lastTab: TabName | null = null;
  let lastAt = 0;
  let count = 0;

  return {
    recordTap(tab: TabName, now = Date.now()): 1 | 2 | 3 {
      if (tab === lastTab && now - lastAt <= windowMs) {
        count += 1;
      } else {
        count = 1;
      }
      lastTab = tab;
      lastAt = now;

      if (count === 2) {
        opts.onDoubleTap(tab);
        return 2;
      }
      if (count >= 3) {
        count = 0;
        lastAt = 0;
        opts.onTripleTap(tab);
        return 3;
      }
      return 1;
    },
    reset() {
      lastTab = null;
      lastAt = 0;
      count = 0;
    },
  };
}

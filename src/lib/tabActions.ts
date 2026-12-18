import { useEffect, useRef } from 'react';
import type { TabName } from './tabPrefsLogic';

export type TabActionKind = 'scrollTop' | 'refresh';
type Handler = (action: TabActionKind) => void;

const bus = new Map<TabName, Set<Handler>>();

export function emitTabAction(tab: TabName, action: TabActionKind): void {
  const listeners = bus.get(tab);
  if (!listeners) return;
  for (const fn of listeners) fn(action);
}

export function useTabAction(
  tab: TabName | undefined,
  handlers: { onScrollTop?: () => void; onRefresh?: () => void }
): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!tab) return;
    let set = bus.get(tab);
    if (!set) {
      set = new Set<Handler>();
      bus.set(tab, set);
    }
    const listener: Handler = (action) => {
      if (action === 'scrollTop') ref.current.onScrollTop?.();
      else if (action === 'refresh') ref.current.onRefresh?.();
    };
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  }, [tab]);
}

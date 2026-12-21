import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import {
  DEFAULT_HIDDEN_TABS,
  DEFAULT_TAB_ORDER,
  firstVisibleTab,
  migrateTabPrefsV2ToV3,
  moveTabInOrder,
  normalizeHiddenTabs,
  normalizeTabOrder,
  resolveDeepLinkRoute,
  resolveTabRoute,
  TAB_CHOICES,
  TAB_STANDALONE_ROUTES,
  tabRouteOf,
  type ConfigurableTabName,
  type TabName,
} from './tabPrefsLogic';

export {
  DEFAULT_HIDDEN_TABS,
  DEFAULT_TAB_ORDER,
  firstVisibleTab,
  migrateTabPrefsV2ToV3,
  moveTabInOrder,
  resolveDeepLinkRoute,
  resolveTabRoute,
  TAB_CHOICES,
  TAB_STANDALONE_ROUTES,
  tabRouteOf,
  type ConfigurableTabName,
  type TabName,
};

const KEY_V3 = 'gkos.tabs.prefs.v3';
const KEY_V2 = 'gkos.tabs.prefs.v2';
const LEGACY_KEY = 'gkos.tabs.hidden.v1';

interface TabPrefsSnapshot {
  hidden: ConfigurableTabName[];
  order: ConfigurableTabName[];
  loaded: boolean;
}

let snapshot: TabPrefsSnapshot = {
  hidden: [...DEFAULT_HIDDEN_TABS],
  order: [...DEFAULT_TAB_ORDER],
  loaded: false,
};

const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

async function persist(hidden: ConfigurableTabName[], order: ConfigurableTabName[]) {
  snapshot = { hidden, order, loaded: true };
  emit();
  try {
    await AsyncStorage.setItem(KEY_V3, JSON.stringify({ hidden, order }));
  } catch {
    // Kept in memory even if AsyncStorage fails
  }
}

async function load() {
  try {
    const rawV3 = await AsyncStorage.getItem(KEY_V3);
    if (rawV3 !== null) {
      const parsed = JSON.parse(rawV3) as { hidden?: unknown; order?: unknown } | null;
      const order = normalizeTabOrder(parsed?.order);
      const hidden = normalizeHiddenTabs(parsed?.hidden);
      snapshot = { hidden, order, loaded: true };
      emit();
      return;
    }

    const rawV2 = await AsyncStorage.getItem(KEY_V2);
    if (rawV2 !== null) {
      const parsed = JSON.parse(rawV2) as { hidden?: unknown; order?: unknown } | null;
      const migrated = migrateTabPrefsV2ToV3(parsed);
      snapshot = { hidden: migrated.hidden, order: migrated.order, loaded: true };
      emit();
      AsyncStorage.setItem(
        KEY_V3,
        JSON.stringify({ hidden: snapshot.hidden, order: snapshot.order })
      ).catch(() => {});
      return;
    }

    const legacyRaw = await AsyncStorage.getItem(LEGACY_KEY);
    if (legacyRaw !== null) {
      const legacyArr = JSON.parse(legacyRaw) as unknown;
      const mergedHidden = Array.isArray(legacyArr)
        ? normalizeHiddenTabs([...legacyArr.filter((x) => x !== 'pesan'), 'orders', 'beranda'])
        : [...DEFAULT_HIDDEN_TABS];
      snapshot = {
        hidden: mergedHidden,
        order: [...DEFAULT_TAB_ORDER],
        loaded: true,
      };
      emit();
      AsyncStorage.setItem(
        KEY_V3,
        JSON.stringify({ hidden: snapshot.hidden, order: snapshot.order })
      ).catch(() => {});
      return;
    }
  } catch {
    // Fallback to defaults
  }
  snapshot = {
    hidden: [...DEFAULT_HIDDEN_TABS],
    order: [...DEFAULT_TAB_ORDER],
    loaded: true,
  };
  emit();
}
load();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTabPrefs(): TabPrefsSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}

export function useHiddenTabs(): { hidden: ConfigurableTabName[]; loaded: boolean } {
  const s = useTabPrefs();
  return { hidden: s.hidden, loaded: s.loaded };
}

/** Shows or hides a tab. At least one tab besides "Lainnya" stays visible. */
export async function setTabVisible(name: TabName, visible: boolean): Promise<boolean> {
  if (name === 'more') return false;
  const next = visible
    ? snapshot.hidden.filter((n) => n !== name)
    : Array.from(new Set([...snapshot.hidden, name]));
  if (next.length >= TAB_CHOICES.length) return false;
  await persist(next, snapshot.order);
  return true;
}

export async function setTabOrder(nextOrder: ConfigurableTabName[]): Promise<void> {
  const clean = normalizeTabOrder(nextOrder);
  await persist(snapshot.hidden, clean);
}

export async function resetTabPrefs(): Promise<void> {
  await persist([...DEFAULT_HIDDEN_TABS], [...DEFAULT_TAB_ORDER]);
}

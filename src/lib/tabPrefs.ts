import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** Bottom tabs the admin can show or hide. "Lainnya" always stays, since tab settings live there. */
export const TAB_CHOICES = [
  { name: 'beranda', title: 'Beranda', note: 'Halaman depan web' },
  { name: 'index', title: 'Hari ini', note: 'Yang perlu ditindaklanjuti' },
  { name: 'orders', title: 'Pesanan', note: 'Pesanan dan bukti transfer' },
  { name: 'rooms', title: 'Kamar', note: 'Peta dan daftar kamar' },
  { name: 'keuangan', title: 'Keuangan', note: 'Ringkasan, grafik, transaksi, tunggakan' },
] as const;

export type TabName = (typeof TAB_CHOICES)[number]['name'] | 'more';

const KEY = 'gkos.tabs.hidden.v1';
const DEFAULT_HIDDEN: TabName[] = Platform.OS === 'ios' ? ['beranda'] : [];
let hidden: TabName[] = [...DEFAULT_HIDDEN];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

async function load() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw === null) {
      hidden = [...DEFAULT_HIDDEN];
    } else {
      const arr = JSON.parse(raw) as unknown;
      const valid = new Set<string>(TAB_CHOICES.map((t) => t.name));
      hidden = Array.isArray(arr) ? (arr.filter((x) => typeof x === 'string' && valid.has(x)) as TabName[]) : [];
    }
  } catch {
    hidden = [...DEFAULT_HIDDEN];
  }
  loaded = true;
  emit();
}
load();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useHiddenTabs(): { hidden: TabName[]; loaded: boolean } {
  const h = useSyncExternalStore(subscribe, () => hidden);
  const l = useSyncExternalStore(subscribe, () => loaded);
  return { hidden: h, loaded: l };
}

/** Shows or hides a tab. At least one tab besides "Lainnya" stays visible. */
export async function setTabVisible(name: TabName, visible: boolean): Promise<boolean> {
  if (name === 'more') return false;
  const next = visible ? hidden.filter((n) => n !== name) : Array.from(new Set([...hidden, name]));
  if (next.length >= TAB_CHOICES.length) return false;
  hidden = next;
  emit();
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(hidden));
  } catch {
    // Kept in memory for this session even if storage fails.
  }
  return true;
}

/** Path of the first visible tab, used when the default "Hari ini" is hidden. */
export function firstVisibleTab(h: TabName[]): string {
  const t = TAB_CHOICES.find((c) => !h.includes(c.name));
  if (!t) return '/more';
  return t.name === 'index' ? '/' : `/${t.name}`;
}

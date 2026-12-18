export const TAB_CHOICES = [
  { name: 'index', title: 'Hari ini', note: 'Yang perlu ditindaklanjuti', icon: 'today-outline' },
  { name: 'orders', title: 'Pesanan', note: 'Pesanan dan bukti transfer', icon: 'receipt-outline' },
  { name: 'rooms', title: 'Kamar', note: 'Peta, harga, dan daftar kamar', icon: 'bed-outline' },
  { name: 'keuangan', title: 'Keuangan', note: 'Ringkasan, grafik, transaksi, tunggakan', icon: 'wallet-outline' },
  { name: 'beranda', title: 'Beranda', note: 'Halaman depan web', icon: 'globe-outline' },
] as const;

export type ConfigurableTabName = (typeof TAB_CHOICES)[number]['name'];
export type TabName = ConfigurableTabName | 'more';

export const DEFAULT_TAB_ORDER: ConfigurableTabName[] = ['index', 'orders', 'rooms', 'keuangan', 'beranda'];

/** "Beranda" web tab starts disabled by default on both Android and iOS. */
export const DEFAULT_HIDDEN_TABS: ConfigurableTabName[] = ['beranda'];

const VALID_SET = new Set<string>(DEFAULT_TAB_ORDER);

export function normalizeTabOrder(raw: unknown): ConfigurableTabName[] {
  const seen = new Set<ConfigurableTabName>();
  const out: ConfigurableTabName[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && VALID_SET.has(item)) {
        const name = item as ConfigurableTabName;
        if (!seen.has(name)) {
          seen.add(name);
          out.push(name);
        }
      }
    }
  }
  for (const name of DEFAULT_TAB_ORDER) {
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  return out;
}

export function normalizeHiddenTabs(raw: unknown): ConfigurableTabName[] {
  if (!Array.isArray(raw)) return [...DEFAULT_HIDDEN_TABS];
  const seen = new Set<ConfigurableTabName>();
  const out: ConfigurableTabName[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_SET.has(item)) {
      const name = item as ConfigurableTabName;
      if (!seen.has(name)) {
        seen.add(name);
        out.push(name);
      }
    }
  }
  // Keep at least 1 configurable tab visible alongside "Lainnya".
  if (out.length >= DEFAULT_TAB_ORDER.length) {
    return out.filter((x) => x !== DEFAULT_TAB_ORDER[0]);
  }
  return out;
}

export function moveTabInOrder(
  order: ConfigurableTabName[],
  fromIndex: number,
  toIndex: number
): ConfigurableTabName[] {
  const base = normalizeTabOrder(order);
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= base.length ||
    toIndex >= base.length
  ) {
    return base;
  }
  const next = [...base];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function firstVisibleTab(
  hidden: TabName[],
  order: ConfigurableTabName[] = DEFAULT_TAB_ORDER
): string {
  const ordered = normalizeTabOrder(order);
  const first = ordered.find((name) => !hidden.includes(name));
  if (!first) return '/more';
  return first === 'index' ? '/' : `/${first}`;
}

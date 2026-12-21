export const TAB_CHOICES = [
  { name: 'index', title: 'Hari ini', note: 'Yang perlu ditindaklanjuti', icon: 'today-outline' },
  { name: 'pesan', title: 'Pesan WA', note: 'Template & pengumuman grup WA', icon: 'logo-whatsapp' },
  { name: 'rooms', title: 'Kamar', note: 'Peta, harga, dan daftar kamar', icon: 'bed-outline' },
  { name: 'keuangan', title: 'Keuangan', note: 'Ringkasan, grafik, transaksi, tunggakan', icon: 'wallet-outline' },
  { name: 'orders', title: 'Pesanan', note: 'Pesanan dan bukti transfer', icon: 'receipt-outline' },
  { name: 'beranda', title: 'Beranda', note: 'Halaman depan web', icon: 'globe-outline' },
] as const;

export type ConfigurableTabName = (typeof TAB_CHOICES)[number]['name'];
export type TabName = ConfigurableTabName | 'more';

export const DEFAULT_TAB_ORDER: ConfigurableTabName[] = ['index', 'pesan', 'rooms', 'keuangan', 'orders', 'beranda'];

/** "Pesanan" and "Beranda" start disabled by default so "Pesan WA" replaces "Pesanan" on the tab bar. */
export const DEFAULT_HIDDEN_TABS: ConfigurableTabName[] = ['orders', 'beranda'];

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

export const TAB_STANDALONE_ROUTES: Record<ConfigurableTabName, string> = {
  index: '/today',
  pesan: '/templates',
  rooms: '/kamar',
  keuangan: '/finance',
  orders: '/pesanan',
  beranda: '/web',
};

const TAB_PATH_ALIASES: Record<string, ConfigurableTabName> = {
  '/': 'index',
  '/index': 'index',
  '/pesan': 'pesan',
  '/rooms': 'rooms',
  '/keuangan': 'keuangan',
  '/orders': 'orders',
  '/beranda': 'beranda',
};

export function tabRouteOf(tab: ConfigurableTabName): string {
  return tab === 'index' ? '/' : `/${tab}`;
}

export function resolveTabRoute(
  tab: ConfigurableTabName,
  hidden: readonly ConfigurableTabName[],
  query?: string
): string {
  const base = hidden.includes(tab) ? TAB_STANDALONE_ROUTES[tab] : tabRouteOf(tab);
  const cleanQuery = query ? query.replace(/^\?+/, '').trim() : '';
  return cleanQuery ? `${base}?${cleanQuery}` : base;
}

export function resolveDeepLinkRoute(
  url: string,
  hidden: readonly ConfigurableTabName[]
): string {
  const qIdx = url.indexOf('?');
  const rawPath = qIdx >= 0 ? url.slice(0, qIdx) : url;
  const query = qIdx >= 0 ? url.slice(qIdx + 1) : '';
  const normalizedPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
  const tab = TAB_PATH_ALIASES[normalizedPath];
  if (tab && hidden.includes(tab)) {
    return resolveTabRoute(tab, hidden, query);
  }
  return url;
}

export function firstVisibleTab(
  hidden: TabName[],
  order: ConfigurableTabName[] = DEFAULT_TAB_ORDER
): string {
  const ordered = normalizeTabOrder(order);
  const first = ordered.find((name) => !hidden.includes(name));
  if (!first) return '/more';
  return tabRouteOf(first);
}

/**
 * One-time migration from v2 tab prefs (before "pesan" tab existed):
 * swaps "pesan" into "orders"'s slot (keeping user order for other tabs),
 * enables "pesan", and hides "orders" by default.
 */
export function migrateTabPrefsV2ToV3(
  v2: { hidden?: unknown; order?: unknown } | null
): { hidden: ConfigurableTabName[]; order: ConfigurableTabName[] } {
  const rawOrder = Array.isArray(v2?.order) ? v2.order.filter((x): x is string => typeof x === 'string') : [];
  const nextOrder: string[] = [];
  if (rawOrder.length > 0) {
    let insertedPesan = false;
    for (const item of rawOrder) {
      if (item === 'orders') {
        if (!insertedPesan) {
          nextOrder.push('pesan');
          insertedPesan = true;
        }
      } else if (item !== 'pesan') {
        nextOrder.push(item);
      }
    }
    if (!insertedPesan) {
      nextOrder.splice(1, 0, 'pesan');
    }
    const berandaIdx = nextOrder.indexOf('beranda');
    if (berandaIdx >= 0) nextOrder.splice(berandaIdx, 0, 'orders');
    else nextOrder.push('orders');
  }

  const rawHidden = Array.isArray(v2?.hidden)
    ? v2.hidden.filter((x): x is string => typeof x === 'string' && x !== 'pesan')
    : ['beranda'];
  if (!rawHidden.includes('orders')) {
    rawHidden.push('orders');
  }

  return {
    order: normalizeTabOrder(rawOrder.length > 0 ? nextOrder : DEFAULT_TAB_ORDER),
    hidden: normalizeHiddenTabs(rawHidden),
  };
}

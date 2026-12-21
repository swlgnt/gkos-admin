import { normalizeAppIconId, type AppIconId } from './appIconCatalog';

export type AppPaletteId =
  | 'emerald'
  | 'royal'
  | 'ocean'
  | 'sunrise'
  | 'berry'
  | 'violet'
  | 'custom';

export type AppSurfaceStyle = 'soft3d' | '3d' | 'glass' | 'clean';

export interface AppThemePrefs {
  palette: AppPaletteId;
  surface: AppSurfaceStyle;
  customHex?: string;
  appIcon?: AppIconId;
}

export interface ThemeChartColors {
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
}

export interface AppPaletteColors {
  id: AppPaletteId;
  label: string;
  bg: string;
  bgGrad: readonly [string, string, string];
  surface: string;
  soft: string;
  line: string;
  bevel: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  accentLip: string;
  accentSoft: string;
  mint: string;
  mintSoft: string;
  heroGrad: readonly [string, string, string];
  amber: string;
  amberSoft: string;
  rose: string;
  roseSoft: string;
  roseLip: string;
  sky: string;
  skySoft: string;
  violet: string;
  violetSoft: string;
  shadowColor: string;
}

const SHARED_SEMANTIC = {
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  rose: '#BE123C',
  roseSoft: '#FFE4E6',
  roseLip: '#9F1239',
  sky: '#0369A1',
  skySoft: '#E0F2FE',
  violet: '#6D28D9',
  violetSoft: '#EDE9FE',
} as const;

export function normalizeHex(input: string): string | null {
  const raw = String(input || '').trim().replace(/^#/, '');
  if (/^[0-9A-Fa-f]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }
  if (/^[0-9A-Fa-f]{3}$/.test(raw)) {
    const expanded = raw
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

export function hexToHsl(rawHex: string): { h: number; s: number; l: number } {
  const hex = normalizeHex(rawHex) || '#2563EB';
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const a = ss * Math.min(ll, 1 - ll);
  const f = (n: number) => {
    const k = (n + hh / 30) % 12;
    const color = ll - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function generatePaletteFromHex(
  rawHex: string,
  label = 'Warna Pilihan'
): AppPaletteColors {
  const hex = normalizeHex(rawHex) || '#2563EB';
  const { h, s, l } = hexToHsl(hex);
  const isNeutral = s < 10;
  const accentS = isNeutral ? s : Math.max(42, s);
  const accentL = Math.max(30, Math.min(52, l));

  const accent = hslToHex(h, accentS, accentL);
  const accent2 = hslToHex((h + 6) % 360, Math.min(95, accentS + 5), Math.min(62, accentL + 9));
  const accentLip = hslToHex(h, accentS, Math.max(18, accentL - 12));
  const heroStart = hslToHex((h - 8 + 360) % 360, Math.min(92, accentS + 4), Math.max(24, accentL - 9));
  const heroEnd = hslToHex((h + 14) % 360, Math.min(95, accentS + 6), Math.min(66, accentL + 13));

  const bgStart = hslToHex(h, isNeutral ? 4 : Math.min(20, Math.max(8, s * 0.25)), 97);
  const bgEnd = hslToHex((h + 24) % 360, isNeutral ? 4 : 12, 96);

  return {
    id: 'custom',
    label,
    bg: hslToHex(h, isNeutral ? 4 : Math.min(18, Math.max(6, s * 0.22)), 97),
    bgGrad: [bgStart, '#FAFAFA', bgEnd],
    surface: '#FFFFFF',
    soft: hslToHex(h, isNeutral ? 5 : Math.min(22, Math.max(8, s * 0.28)), 94),
    line: hslToHex(h, isNeutral ? 6 : Math.min(16, Math.max(6, s * 0.2)), 88),
    bevel: hslToHex(h, isNeutral ? 8 : Math.min(18, Math.max(8, s * 0.22)), 81),
    ink: hslToHex(h, isNeutral ? 8 : Math.min(32, Math.max(8, s * 0.32)), 11),
    muted: hslToHex(h, isNeutral ? 6 : Math.min(20, Math.max(6, s * 0.22)), 38),
    accent,
    accent2,
    accentLip,
    accentSoft: hslToHex(h, isNeutral ? 8 : Math.min(62, Math.max(18, s * 0.62)), 92),
    mint: hslToHex((h + 10) % 360, isNeutral ? 12 : Math.min(72, Math.max(22, s * 0.72)), 86),
    mintSoft: hslToHex(h, isNeutral ? 6 : Math.min(40, Math.max(12, s * 0.4)), 97),
    heroGrad: [heroStart, accent, heroEnd],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  };
}

export const APP_PALETTES: Record<Exclude<AppPaletteId, 'custom'>, AppPaletteColors> = {
  emerald: {
    id: 'emerald',
    label: 'Zamrud Segar',
    bg: '#F4F6F5',
    bgGrad: ['#F2F6F4', '#F8F9F8', '#F2F5F4'],
    surface: '#FFFFFF',
    soft: '#ECF1EE',
    line: '#DFE6E2',
    bevel: '#CFD8D3',
    ink: '#111815',
    muted: '#4B5952',
    accent: '#059669',
    accent2: '#10B981',
    accentLip: '#047857',
    accentSoft: '#E3F5ED',
    mint: '#A7F3D0',
    mintSoft: '#F0FAF5',
    heroGrad: ['#047857', '#059669', '#0D9488'],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  },
  royal: {
    id: 'royal',
    label: 'Biru Cerah',
    bg: '#F4F6F9',
    bgGrad: ['#F3F5FA', '#F8F9FB', '#F2F5F8'],
    surface: '#FFFFFF',
    soft: '#ECEFF5',
    line: '#DFE4EE',
    bevel: '#CFD6E4',
    ink: '#111621',
    muted: '#4D5668',
    accent: '#2563EB',
    accent2: '#3B82F6',
    accentLip: '#1D4ED8',
    accentSoft: '#E8EFFD',
    mint: '#BFDBFE',
    mintSoft: '#F3F7FE',
    heroGrad: ['#1D4ED8', '#2563EB', '#3B82F6'],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  },
  ocean: {
    id: 'ocean',
    label: 'Samudra Cerah',
    bg: '#F3F6F8',
    bgGrad: ['#F1F5F8', '#F8FAFB', '#F1F6F6'],
    surface: '#FFFFFF',
    soft: '#EBF0F4',
    line: '#DCE4EA',
    bevel: '#CBD6DE',
    ink: '#0F1A22',
    muted: '#4A5B66',
    accent: '#0284C7',
    accent2: '#0EA5E9',
    accentLip: '#0369A1',
    accentSoft: '#E4F2FA',
    mint: '#BAE6FD',
    mintSoft: '#F2F8FC',
    heroGrad: ['#0369A1', '#0284C7', '#0EA5E9'],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  },
  sunrise: {
    id: 'sunrise',
    label: 'Surya Tropis',
    bg: '#F7F5F2',
    bgGrad: ['#F8F4EF', '#FAF9F7', '#F6F4EF'],
    surface: '#FFFFFF',
    soft: '#F0ECE6',
    line: '#E4DDD4',
    bevel: '#D5CCC0',
    ink: '#1F1610',
    muted: '#615246',
    accent: '#C2410C',
    accent2: '#EA580C',
    accentLip: '#9A3412',
    accentSoft: '#FCEEE6',
    mint: '#FED7AA',
    mintSoft: '#FDF7F2',
    heroGrad: ['#9A3412', '#C2410C', '#EA580C'],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  },
  berry: {
    id: 'berry',
    label: 'Koral Cerah',
    bg: '#F7F4F5',
    bgGrad: ['#F8F3F5', '#FAF8F9', '#F6F3F6'],
    surface: '#FFFFFF',
    soft: '#F1EBEE',
    line: '#E5DCE0',
    bevel: '#D7CBD0',
    ink: '#211317',
    muted: '#634C54',
    accent: '#BE123C',
    accent2: '#E11D48',
    accentLip: '#9F1239',
    accentSoft: '#FBE8EE',
    mint: '#FECDD3',
    mintSoft: '#FDF4F6',
    heroGrad: ['#9F1239', '#BE123C', '#E11D48'],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  },
  violet: {
    id: 'violet',
    label: 'Lavender Segar',
    bg: '#F5F4F8',
    bgGrad: ['#F4F2F8', '#F9F8FB', '#F2F4F8'],
    surface: '#FFFFFF',
    soft: '#ECEAF3',
    line: '#E0DCE9',
    bevel: '#D1CBDE',
    ink: '#181424',
    muted: '#564E68',
    accent: '#6D28D9',
    accent2: '#7C3AED',
    accentLip: '#5B21B6',
    accentSoft: '#EFEAFA',
    mint: '#DDD6FE',
    mintSoft: '#F6F4FC',
    heroGrad: ['#5B21B6', '#6D28D9', '#7C3AED'],
    shadowColor: '#0F172A',
    ...SHARED_SEMANTIC,
  },
};

export const APP_PALETTE_LIST: AppPaletteColors[] = [
  APP_PALETTES.emerald,
  APP_PALETTES.royal,
  APP_PALETTES.ocean,
  APP_PALETTES.sunrise,
  APP_PALETTES.berry,
  APP_PALETTES.violet,
];

export const APP_SURFACE_STYLES: { id: AppSurfaceStyle; label: string; note: string }[] = [
  { id: 'soft3d', label: 'Soft 3D Pastel', note: 'Latar pastel cerah, kartu mengambang lembut, dan ubin 3D modern.' },
  { id: '3d', label: '3D Timbul', note: 'Kartu & tombol berdimensi dengan tepi bawah timbul yang tegas.' },
  { id: 'glass', label: 'Liquid Glass', note: 'Kartu kaca transparan seragam di atas latar pastel lembut.' },
  { id: 'clean', label: 'Datar Ringkas', note: 'Kartu datar minimalis dengan garis tipis.' },
];

export function getThemeChartColors(colors: AppPaletteColors): ThemeChartColors {
  const income = colors.accent;
  const incomeSoft = colors.accentSoft;
  const { h, s } = hexToHsl(colors.accent);
  if (s < 12) {
    return {
      income,
      incomeSoft,
      expense: '#64748B',
      expenseSoft: '#F1F5F9',
    };
  }
  const shifted = (h + 42) % 360;
  const expenseHue = shifted >= 45 && shifted <= 75 ? (h - 38 + 360) % 360 : shifted;
  const expenseSat = Math.max(52, Math.min(82, s));
  const softSat = Math.max(36, Math.min(70, s));
  return {
    income,
    incomeSoft,
    expense: hslToHex(expenseHue, expenseSat, 46),
    expenseSoft: hslToHex(expenseHue, softSat, 93),
  };
}

export const DEFAULT_CUSTOM_HEX = '#2563EB';

export const DEFAULT_APP_THEME: AppThemePrefs = {
  palette: 'emerald',
  surface: 'soft3d',
  customHex: DEFAULT_CUSTOM_HEX,
  appIcon: 'default',
};

export function getAppPalette(id?: string, customHex?: string): AppPaletteColors {
  if (id === 'custom') {
    return generatePaletteFromHex(customHex || DEFAULT_CUSTOM_HEX, 'Warna Bebas');
  }
  if (id && id in APP_PALETTES) {
    return APP_PALETTES[id as Exclude<AppPaletteId, 'custom'>];
  }
  return APP_PALETTES.emerald;
}

export function normalizeAppTheme(raw: unknown): AppThemePrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APP_THEME };
  const obj = raw as { palette?: unknown; surface?: unknown; customHex?: unknown; appIcon?: unknown };
  const customHex = normalizeHex(typeof obj.customHex === 'string' ? obj.customHex : '') || DEFAULT_CUSTOM_HEX;
  const palette: AppPaletteId =
    obj.palette === 'custom'
      ? 'custom'
      : typeof obj.palette === 'string' && obj.palette in APP_PALETTES
        ? (obj.palette as AppPaletteId)
        : DEFAULT_APP_THEME.palette;
  const surface: AppSurfaceStyle =
    obj.surface === 'soft3d' || obj.surface === '3d' || obj.surface === 'glass' || obj.surface === 'clean'
      ? obj.surface
      : DEFAULT_APP_THEME.surface;
  const appIcon = normalizeAppIconId(obj.appIcon);
  return { palette, surface, customHex, appIcon };
}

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

  const bgStart = hslToHex(h, isNeutral ? 8 : Math.min(72, Math.max(22, s * 0.72)), 93);
  const bgEnd = hslToHex((h + 140) % 360, isNeutral ? 12 : 52, 94);

  return {
    id: 'custom',
    label,
    bg: hslToHex(h, isNeutral ? 6 : Math.min(58, Math.max(16, s * 0.55)), 96),
    bgGrad: [bgStart, '#F8FAFF', bgEnd],
    surface: '#FFFFFF',
    soft: hslToHex(h, isNeutral ? 8 : Math.min(60, Math.max(16, s * 0.6)), 92),
    line: hslToHex(h, isNeutral ? 10 : Math.min(48, Math.max(14, s * 0.5)), 84),
    bevel: hslToHex(h, isNeutral ? 12 : Math.min(48, Math.max(16, s * 0.52)), 77),
    ink: hslToHex(h, isNeutral ? 8 : Math.min(45, Math.max(10, s * 0.45)), 12),
    muted: hslToHex(h, isNeutral ? 8 : Math.min(28, Math.max(8, s * 0.3)), 40),
    accent,
    accent2,
    accentLip,
    accentSoft: hslToHex(h, isNeutral ? 8 : Math.min(70, Math.max(20, s * 0.7)), 91),
    mint: hslToHex((h + 10) % 360, isNeutral ? 14 : Math.min(78, Math.max(25, s * 0.8)), 84),
    mintSoft: hslToHex(h, isNeutral ? 8 : Math.min(65, Math.max(18, s * 0.65)), 96),
    heroGrad: [heroStart, accent, heroEnd],
    shadowColor: accent,
    ...SHARED_SEMANTIC,
  };
}

export const APP_PALETTES: Record<Exclude<AppPaletteId, 'custom'>, AppPaletteColors> = {
  emerald: {
    id: 'emerald',
    label: 'Zamrud Segar',
    bg: '#EDF9F3',
    bgGrad: ['#DDF6E8', '#F8FCFA', '#E5F2FF'],
    surface: '#FFFFFF',
    soft: '#DCF4E7',
    line: '#C2E7D4',
    bevel: '#B3DFC8',
    ink: '#0B291E',
    muted: '#4A6E5F',
    accent: '#059669',
    accent2: '#10B981',
    accentLip: '#047857',
    accentSoft: '#D1FAE5',
    mint: '#A7F3D0',
    mintSoft: '#ECFDF5',
    heroGrad: ['#047857', '#059669', '#10B981'],
    shadowColor: '#059669',
    ...SHARED_SEMANTIC,
  },
  royal: {
    id: 'royal',
    label: 'Biru Cerah',
    bg: '#EEF4FF',
    bgGrad: ['#E3EEFF', '#F8FBFF', '#E8FDF5'],
    surface: '#FFFFFF',
    soft: '#E0EBFF',
    line: '#C7DAFF',
    bevel: '#B1C9FF',
    ink: '#0F1F3D',
    muted: '#526585',
    accent: '#2563EB',
    accent2: '#3B82F6',
    accentLip: '#1D4ED8',
    accentSoft: '#DBEAFE',
    mint: '#BFDBFE',
    mintSoft: '#EFF6FF',
    heroGrad: ['#1D4ED8', '#2563EB', '#60A5FA'],
    shadowColor: '#2563EB',
    ...SHARED_SEMANTIC,
  },
  ocean: {
    id: 'ocean',
    label: 'Samudra Cerah',
    bg: '#EDF6FF',
    bgGrad: ['#DEF1FF', '#F8FCFF', '#E9FBF7'],
    surface: '#FFFFFF',
    soft: '#D9EEFF',
    line: '#BFE0FC',
    bevel: '#A9D3F8',
    ink: '#0C2338',
    muted: '#4A667E',
    accent: '#0284C7',
    accent2: '#0EA5E9',
    accentLip: '#0369A1',
    accentSoft: '#E0F2FE',
    mint: '#BAE6FD',
    mintSoft: '#F0F9FF',
    heroGrad: ['#0369A1', '#0284C7', '#38BDF8'],
    shadowColor: '#0284C7',
    ...SHARED_SEMANTIC,
  },
  sunrise: {
    id: 'sunrise',
    label: 'Surya Tropis',
    bg: '#FFF7ED',
    bgGrad: ['#FFEDD8', '#FFFBF7', '#FEF9E7'],
    surface: '#FFFFFF',
    soft: '#FFEDD5',
    line: '#FED7AA',
    bevel: '#FDBA74',
    ink: '#2D1607',
    muted: '#7C5338',
    accent: '#EA580C',
    accent2: '#F97316',
    accentLip: '#C2410C',
    accentSoft: '#FFEDD5',
    mint: '#FDE68A',
    mintSoft: '#FFFBEB',
    heroGrad: ['#C2410C', '#EA580C', '#FB923C'],
    shadowColor: '#EA580C',
    ...SHARED_SEMANTIC,
  },
  berry: {
    id: 'berry',
    label: 'Koral Cerah',
    bg: '#FFF1F5',
    bgGrad: ['#FFE0EA', '#FFF8FA', '#F5EFFF'],
    surface: '#FFFFFF',
    soft: '#FFE0EA',
    line: '#FECDD3',
    bevel: '#FDA4AF',
    ink: '#2F0D18',
    muted: '#7D4A5B',
    accent: '#E11D48',
    accent2: '#F43F5E',
    accentLip: '#BE123C',
    accentSoft: '#FFE4E6',
    mint: '#FECDD3',
    mintSoft: '#FFF1F2',
    heroGrad: ['#BE123C', '#E11D48', '#FB7185'],
    shadowColor: '#E11D48',
    ...SHARED_SEMANTIC,
  },
  violet: {
    id: 'violet',
    label: 'Lavender Segar',
    bg: '#F4F1FF',
    bgGrad: ['#EAE2FF', '#FAF8FF', '#E6F5FF'],
    surface: '#FFFFFF',
    soft: '#EAE3FF',
    line: '#D8CCFE',
    bevel: '#C4B5FD',
    ink: '#1E1038',
    muted: '#5D4E7B',
    accent: '#7C3AED',
    accent2: '#8B5CF6',
    accentLip: '#5B21B6',
    accentSoft: '#EDE9FE',
    mint: '#DDD6FE',
    mintSoft: '#F5F3FF',
    heroGrad: ['#5B21B6', '#7C3AED', '#A78BFA'],
    shadowColor: '#7C3AED',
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

export const DEFAULT_CUSTOM_HEX = '#2563EB';

export const DEFAULT_APP_THEME: AppThemePrefs = {
  palette: 'emerald',
  surface: 'soft3d',
  customHex: DEFAULT_CUSTOM_HEX,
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
  const obj = raw as { palette?: unknown; surface?: unknown; customHex?: unknown };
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
  return { palette, surface, customHex };
}

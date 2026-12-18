export type AppPaletteId = 'emerald' | 'ocean' | 'sunrise' | 'berry' | 'violet';
export type AppSurfaceStyle = '3d' | 'glass' | 'clean';

export interface AppThemePrefs {
  palette: AppPaletteId;
  surface: AppSurfaceStyle;
}

export interface AppPaletteColors {
  id: AppPaletteId;
  label: string;
  bg: string;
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
  heroGrad: [string, string, string];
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

export const APP_PALETTES: Record<AppPaletteId, AppPaletteColors> = {
  emerald: {
    id: 'emerald',
    label: 'Zamrud Segar',
    bg: '#EDF9F3',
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
  ocean: {
    id: 'ocean',
    label: 'Samudra Cerah',
    bg: '#EDF6FF',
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
  APP_PALETTES.ocean,
  APP_PALETTES.sunrise,
  APP_PALETTES.berry,
  APP_PALETTES.violet,
];

export const APP_SURFACE_STYLES: { id: AppSurfaceStyle; label: string; note: string }[] = [
  { id: '3d', label: '3D Timbul', note: 'Kartu & tombol berdimensi dengan bayangan lembut dan efek tekan timbul.' },
  { id: 'glass', label: 'Liquid Glass', note: 'Permukaan transparan bergaya kaca modern.' },
  { id: 'clean', label: 'Datar Ringkas', note: 'Kartu datar minimalis dengan garis tipis.' },
];

export const DEFAULT_APP_THEME: AppThemePrefs = {
  palette: 'emerald',
  surface: '3d',
};

export function getAppPalette(id?: string): AppPaletteColors {
  if (id && id in APP_PALETTES) {
    return APP_PALETTES[id as AppPaletteId];
  }
  return APP_PALETTES[DEFAULT_APP_THEME.palette];
}

export function normalizeAppTheme(raw: unknown): AppThemePrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APP_THEME };
  const obj = raw as { palette?: unknown; surface?: unknown };
  const palette: AppPaletteId =
    typeof obj.palette === 'string' && obj.palette in APP_PALETTES
      ? (obj.palette as AppPaletteId)
      : DEFAULT_APP_THEME.palette;
  const surface: AppSurfaceStyle =
    obj.surface === '3d' || obj.surface === 'glass' || obj.surface === 'clean'
      ? obj.surface
      : DEFAULT_APP_THEME.surface;
  return { palette, surface };
}

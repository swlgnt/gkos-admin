export type AppIconModel = 'classic' | 'monogram' | 'key' | 'shield';

export type AppIconId =
  | 'default'
  | 'royal_home'
  | 'obsidian_home'
  | 'minimal_light'
  | 'emerald_monogram'
  | 'ocean_monogram'
  | 'berry_monogram'
  | 'sunrise_key'
  | 'violet_key'
  | 'gold_shield';

export interface AppIconOption {
  id: AppIconId;
  label: string;
  model: AppIconModel;
  modelLabel: string;
  bg: string;
  fg: string;
  accent: string;
  nativeName: string | null;
}

export const APP_ICON_MODEL_FILTERS: { id: 'all' | AppIconModel; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'classic', label: 'Klasik' },
  { id: 'monogram', label: 'Monogram G' },
  { id: 'key', label: 'Kunci' },
  { id: 'shield', label: 'Perisai' },
];

export const APP_ICON_PACK: AppIconOption[] = [
  {
    id: 'default',
    label: 'Zamrud Klasik',
    model: 'classic',
    modelLabel: 'Klasik',
    bg: '#0F3D2E',
    fg: '#F0FDF4',
    accent: '#6EE7B7',
    nativeName: null,
  },
  {
    id: 'royal_home',
    label: 'Biru Royal',
    model: 'classic',
    modelLabel: 'Klasik',
    bg: '#1D4ED8',
    fg: '#FFFFFF',
    accent: '#BFDBFE',
    nativeName: 'royal_home',
  },
  {
    id: 'obsidian_home',
    label: 'Obsidian Emas',
    model: 'classic',
    modelLabel: 'Klasik',
    bg: '#111827',
    fg: '#F9FAFB',
    accent: '#FBBF24',
    nativeName: 'obsidian_home',
  },
  {
    id: 'minimal_light',
    label: 'Putih Minimal',
    model: 'classic',
    modelLabel: 'Klasik',
    bg: '#F8FAFC',
    fg: '#059669',
    accent: '#047857',
    nativeName: 'minimal_light',
  },
  {
    id: 'emerald_monogram',
    label: 'Monogram Zamrud',
    model: 'monogram',
    modelLabel: 'Monogram G',
    bg: '#047857',
    fg: '#FFFFFF',
    accent: '#A7F3D0',
    nativeName: 'emerald_monogram',
  },
  {
    id: 'ocean_monogram',
    label: 'Monogram Samudra',
    model: 'monogram',
    modelLabel: 'Monogram G',
    bg: '#0369A1',
    fg: '#FFFFFF',
    accent: '#BAE6FD',
    nativeName: 'ocean_monogram',
  },
  {
    id: 'berry_monogram',
    label: 'Monogram Koral',
    model: 'monogram',
    modelLabel: 'Monogram G',
    bg: '#9F1239',
    fg: '#FFFFFF',
    accent: '#FECDD3',
    nativeName: 'berry_monogram',
  },
  {
    id: 'sunrise_key',
    label: 'Kunci Surya',
    model: 'key',
    modelLabel: 'Kunci',
    bg: '#9A3412',
    fg: '#FFFFFF',
    accent: '#FED7AA',
    nativeName: 'sunrise_key',
  },
  {
    id: 'violet_key',
    label: 'Kunci Lavender',
    model: 'key',
    modelLabel: 'Kunci',
    bg: '#5B21B6',
    fg: '#FFFFFF',
    accent: '#DDD6FE',
    nativeName: 'violet_key',
  },
  {
    id: 'gold_shield',
    label: 'Perisai Navy',
    model: 'shield',
    modelLabel: 'Perisai',
    bg: '#0F172A',
    fg: '#F59E0B',
    accent: '#FEF3C7',
    nativeName: 'gold_shield',
  },
];

export const ALTERNATE_ICON_IDS: Exclude<AppIconId, 'default'>[] = APP_ICON_PACK
  .filter((item): item is AppIconOption & { id: Exclude<AppIconId, 'default'> } => item.nativeName !== null)
  .map((item) => item.id);

const VALID_ICON_IDS = new Set<string>(APP_ICON_PACK.map((item) => item.id));

export function normalizeAppIconId(raw: unknown): AppIconId {
  if (typeof raw === 'string' && VALID_ICON_IDS.has(raw)) {
    return raw as AppIconId;
  }
  return 'default';
}

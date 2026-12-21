import type { ImageSourcePropType } from 'react-native';
import { ALTERNATE_ICON_IDS, APP_ICON_PACK, type AppIconId } from './appIconCatalog';
import { setNativeAppIconAsync } from '../../modules/app-icon-switcher';

export {
  ALTERNATE_ICON_IDS,
  APP_ICON_MODEL_FILTERS,
  APP_ICON_PACK,
  normalizeAppIconId,
  type AppIconId,
  type AppIconModel,
  type AppIconOption,
} from './appIconCatalog';

const ICON_SOURCES: Record<AppIconId, ImageSourcePropType> = {
  default: require('../../assets/icon.png'),
  royal_home: require('../../assets/app-icons/royal_home.png'),
  obsidian_home: require('../../assets/app-icons/obsidian_home.png'),
  minimal_light: require('../../assets/app-icons/minimal_light.png'),
  emerald_monogram: require('../../assets/app-icons/emerald_monogram.png'),
  ocean_monogram: require('../../assets/app-icons/ocean_monogram.png'),
  berry_monogram: require('../../assets/app-icons/berry_monogram.png'),
  sunrise_key: require('../../assets/app-icons/sunrise_key.png'),
  violet_key: require('../../assets/app-icons/violet_key.png'),
  gold_shield: require('../../assets/app-icons/gold_shield.png'),
};

export function getAppIconSource(id: AppIconId): ImageSourcePropType {
  return ICON_SOURCES[id] || ICON_SOURCES.default;
}

export async function applyAppIcon(id: AppIconId): Promise<{ applied: boolean; reason?: string }> {
  const option = APP_ICON_PACK.find((item) => item.id === id);
  const nativeName = option?.nativeName ?? null;
  return setNativeAppIconAsync(nativeName, ALTERNATE_ICON_IDS);
}

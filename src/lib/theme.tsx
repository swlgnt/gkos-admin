import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { applyAppIcon, normalizeAppIconId, type AppIconId } from './appIcons';
import {
  DEFAULT_APP_THEME,
  DEFAULT_CUSTOM_HEX,
  getAppPalette,
  normalizeAppTheme,
  normalizeHex,
  type AppPaletteColors,
  type AppPaletteId,
  type AppSurfaceStyle,
  type AppThemePrefs,
} from './themePresets';

const STORAGE_KEY = 'gkos.app.theme.v1';

interface ThemeCtxValue {
  palette: AppPaletteId;
  surface: AppSurfaceStyle;
  customHex: string;
  appIcon: AppIconId;
  colors: AppPaletteColors;
  loaded: boolean;
  setPalette: (palette: AppPaletteId) => Promise<void>;
  setSurface: (surface: AppSurfaceStyle) => Promise<void>;
  setCustomHex: (hex: string) => Promise<void>;
  setAppIcon: (iconId: AppIconId) => Promise<{ applied: boolean; reason?: string }>;
  resetTheme: () => Promise<void>;
}

const ThemeCtx = createContext<ThemeCtxValue>({
  palette: DEFAULT_APP_THEME.palette,
  surface: DEFAULT_APP_THEME.surface,
  customHex: DEFAULT_CUSTOM_HEX,
  appIcon: 'default',
  colors: getAppPalette(DEFAULT_APP_THEME.palette, DEFAULT_CUSTOM_HEX),
  loaded: true,
  setPalette: async () => {},
  setSurface: async () => {},
  setCustomHex: async () => {},
  setAppIcon: async () => ({ applied: false }),
  resetTheme: async () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AppThemePrefs>(DEFAULT_APP_THEME);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          setPrefs(normalizeAppTheme(JSON.parse(raw)));
        }
      } catch {
        // Keep defaults on malformed cache
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback(async (next: AppThemePrefs) => {
    setPrefs(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Kept in memory even if AsyncStorage fails
    }
  }, []);

  const setPalette = useCallback(
    async (palette: AppPaletteId) => {
      await persist({ ...prefs, palette });
    },
    [persist, prefs]
  );

  const setSurface = useCallback(
    async (surface: AppSurfaceStyle) => {
      await persist({ ...prefs, surface });
    },
    [persist, prefs]
  );

  const setCustomHex = useCallback(
    async (hex: string) => {
      const normalized = normalizeHex(hex);
      if (!normalized) return;
      await persist({ ...prefs, palette: 'custom', customHex: normalized });
    },
    [persist, prefs]
  );

  const setAppIcon = useCallback(
    async (iconId: AppIconId) => {
      const clean = normalizeAppIconId(iconId);
      await persist({ ...prefs, appIcon: clean });
      return applyAppIcon(clean);
    },
    [persist, prefs]
  );

  const resetTheme = useCallback(async () => {
    await persist({ ...DEFAULT_APP_THEME });
  }, [persist]);

  const customHex = prefs.customHex || DEFAULT_CUSTOM_HEX;
  const appIcon = normalizeAppIconId(prefs.appIcon);
  const colors = useMemo(() => getAppPalette(prefs.palette, customHex), [prefs.palette, customHex]);

  const value = useMemo<ThemeCtxValue>(
    () => ({
      palette: prefs.palette,
      surface: prefs.surface,
      customHex,
      appIcon,
      colors,
      loaded,
      setPalette,
      setSurface,
      setCustomHex,
      setAppIcon,
      resetTheme,
    }),
    [prefs.palette, prefs.surface, customHex, appIcon, colors, loaded, setPalette, setSurface, setCustomHex, setAppIcon, resetTheme]
  );

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useAppTheme(): ThemeCtxValue {
  return useContext(ThemeCtx);
}

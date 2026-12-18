import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_APP_THEME,
  getAppPalette,
  normalizeAppTheme,
  type AppPaletteColors,
  type AppPaletteId,
  type AppSurfaceStyle,
  type AppThemePrefs,
} from './themePresets';

const STORAGE_KEY = 'gkos.app.theme.v1';

interface ThemeCtxValue {
  palette: AppPaletteId;
  surface: AppSurfaceStyle;
  colors: AppPaletteColors;
  loaded: boolean;
  setPalette: (palette: AppPaletteId) => Promise<void>;
  setSurface: (surface: AppSurfaceStyle) => Promise<void>;
  resetTheme: () => Promise<void>;
}

const ThemeCtx = createContext<ThemeCtxValue>({
  palette: DEFAULT_APP_THEME.palette,
  surface: DEFAULT_APP_THEME.surface,
  colors: getAppPalette(DEFAULT_APP_THEME.palette),
  loaded: true,
  setPalette: async () => {},
  setSurface: async () => {},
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

  const resetTheme = useCallback(async () => {
    await persist({ ...DEFAULT_APP_THEME });
  }, [persist]);

  const colors = useMemo(() => getAppPalette(prefs.palette), [prefs.palette]);

  const value = useMemo<ThemeCtxValue>(
    () => ({
      palette: prefs.palette,
      surface: prefs.surface,
      colors,
      loaded,
      setPalette,
      setSurface,
      resetTheme,
    }),
    [prefs.palette, prefs.surface, colors, loaded, setPalette, setSurface, resetTheme]
  );

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useAppTheme(): ThemeCtxValue {
  return useContext(ThemeCtx);
}

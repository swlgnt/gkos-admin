import { requireOptionalNativeModule } from 'expo-modules-core';

interface NativeAppIconSwitcher {
  isSupported(): boolean;
  getIconNameAsync(): Promise<string | null>;
  setIconNameAsync(iconName: string | null, allNames: string[]): Promise<boolean>;
}

const nativeMod = requireOptionalNativeModule<NativeAppIconSwitcher>('AppIconSwitcher');

export function isAppIconSwitchSupported(): boolean {
  try {
    return Boolean(nativeMod?.isSupported());
  } catch {
    return false;
  }
}

export async function getNativeAppIconAsync(allAlternateNames: string[]): Promise<string | null> {
  if (!nativeMod) return null;
  try {
    return await nativeMod.getIconNameAsync();
  } catch {
    void allAlternateNames;
    return null;
  }
}

export async function setNativeAppIconAsync(
  iconName: string | null,
  allAlternateNames: string[]
): Promise<{ applied: boolean; reason?: string }> {
  if (!nativeMod) {
    return { applied: false, reason: 'native_module_unavailable' };
  }
  try {
    if (!nativeMod.isSupported()) {
      return { applied: false, reason: 'unsupported' };
    }
    const ok = await nativeMod.setIconNameAsync(iconName, allAlternateNames);
    return { applied: Boolean(ok) };
  } catch (err) {
    return {
      applied: false,
      reason: err instanceof Error ? err.message : 'switch_failed',
    };
  }
}

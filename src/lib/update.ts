import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

/** Published by CI next to the AltStore source (scripts/make-site.mjs). */
export const SITE_URL = 'https://swlgnt.github.io/gkos-admin';
const NOTIFIED_KEY = 'gkos_update_notified_build';

export interface LatestRelease {
  version: string;
  build: number;
  date: string;
  apkUrl: string;
  ipaUrl: string;
  altstoreSourceUrl: string;
  pageUrl: string;
  headline?: string;
  items?: string[];
  notes?: string;
}

/** Build number baked into this binary by CI (BUILD_NUMBER -> app.config.js). */
export function currentBuild(): number {
  const cfg = Constants.expoConfig;
  const raw = Platform.OS === 'ios' ? cfg?.ios?.buildNumber : cfg?.android?.versionCode;
  return Number(raw || 0) || 0;
}

export function currentVersionLabel(): string {
  return `${Constants.expoConfig?.version || '1.0.0'} (build ${currentBuild() || '-'})`;
}

export async function fetchLatest(): Promise<LatestRelease | null> {
  try {
    const res = await fetch(`${SITE_URL}/version.json?t=${Date.now()}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const j = (await res.json()) as LatestRelease;
    return j && Number(j.build) ? { ...j, build: Number(j.build) } : null;
  } catch {
    return null;
  }
}

export function isNewer(latest: LatestRelease | null): boolean {
  return Boolean(latest && latest.build > currentBuild());
}

/** iPhone: open the update in AltStore (falls back to the download page). Android: download the APK. */
export async function openUpdate(latest: LatestRelease): Promise<void> {
  if (Platform.OS === 'android') {
    await Linking.openURL(latest.apkUrl || latest.pageUrl);
    return;
  }
  const alt = `altstore://source?url=${encodeURIComponent(latest.altstoreSourceUrl || `${SITE_URL}/apps.json`)}`;
  try {
    if (await Linking.canOpenURL(alt)) {
      await Linking.openURL(alt);
      return;
    }
  } catch {
    // AltStore not installed or scheme not whitelisted
  }
  await Linking.openURL(latest.pageUrl || SITE_URL);
}

/** One local notification per new build. */
export async function notifyUpdateOnce(latest: LatestRelease): Promise<void> {
  const last = Number((await AsyncStorage.getItem(NOTIFIED_KEY)) || 0);
  if (last >= latest.build) return;
  await AsyncStorage.setItem(NOTIFIED_KEY, String(latest.build));
  const summary =
    latest.headline ||
    (Array.isArray(latest.items) && latest.items[0]) ||
    'Ketuk untuk melihat rincian pembaruan.';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Pembaruan G Kost Admin ${latest.version}`,
      body: `Versi ${latest.version} (build ${latest.build}): ${summary}`,
      data: { url: '/update' },
    },
    trigger: null,
  });
}

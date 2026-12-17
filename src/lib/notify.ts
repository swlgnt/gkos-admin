import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { rpc } from './api';
import { DEFAULT_PREFS, diffPulse, type NotifyPrefs, type PulsePayload, type SeenState } from './pulseDiff';
import { getDeviceToken } from './secure';

export { DEFAULT_PREFS, type NotifyPrefs, type PulsePayload };

/**
 * No remote push here (AltStore apps cannot receive it, and Android would need Firebase).
 * Instead the app asks the server for a small "pulse" and shows LOCAL notifications for anything new:
 * - every ~15+ minutes in the background (the OS decides the exact time; on iOS often less often)
 * - every 60 s while the app is open
 * Telegram stays the main, real-time channel.
 */

export const PULSE_TASK = 'gkos-admin-pulse';
const SEEN_KEY = 'gkos_seen_v1';
const PREFS_KEY = 'gkos_notify_prefs_v1';

export async function getNotifyPrefs(): Promise<NotifyPrefs> {
  try {
    return { ...DEFAULT_PREFS, ...(JSON.parse((await AsyncStorage.getItem(PREFS_KEY)) || '{}') as Partial<NotifyPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}
export async function setNotifyPrefs(p: NotifyPrefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(p));
}

async function readSeen(): Promise<SeenState> {
  try {
    const s = JSON.parse((await AsyncStorage.getItem(SEEN_KEY)) || 'null') as SeenState | null;
    if (s && s.orders && Array.isArray(s.feedback)) return s;
  } catch {
    // ignore
  }
  return { orders: {}, feedback: [], primed: false };
}

/** One check: fetch pulse, notify new items, remember state. Returns the pulse (or null). */
export async function runPulse(): Promise<PulsePayload | null> {
  const token = await getDeviceToken();
  if (!token) return null;
  const pulse = await rpc<PulsePayload>('adminPulse', token);
  const [seen, prefs] = await Promise.all([readSeen(), getNotifyPrefs()]);
  const { notes, next } = diffPulse(seen, pulse, prefs);
  for (const n of notes) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: n.data, sound: true },
      trigger: null,
    });
  }
  await AsyncStorage.setItem(SEEN_KEY, JSON.stringify(next));
  const badge = pulse.pendingOrders.filter((o) => o.status === 'WAITING_VERIFICATION').length + pulse.feedbackNew.length;
  try {
    await Notifications.setBadgeCountAsync(badge);
  } catch {
    // badge not supported on every launcher
  }
  return pulse;
}

export async function resetSeen(): Promise<void> {
  await AsyncStorage.removeItem(SEEN_KEY);
}

// Must be defined at module scope so the OS can run it without the UI.
TaskManager.defineTask(PULSE_TASK, async () => {
  try {
    await runPulse();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function setupNotifications(): Promise<boolean> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pesanan & laporan',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#0D4A38',
    });
  }
  const cur = await Notifications.getPermissionsAsync();
  let granted = cur.granted;
  if (!granted && cur.canAskAgain) {
    granted = (await Notifications.requestPermissionsAsync()).granted;
  }
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(PULSE_TASK);
    if (!registered) await BackgroundTask.registerTaskAsync(PULSE_TASK, { minimumInterval: 15 });
  } catch {
    // background tasks restricted (e.g. Low Power Mode); the in-app 60 s check still works
  }
  return granted;
}

export async function stopBackgroundPulse(): Promise<void> {
  try {
    if (await TaskManager.isTaskRegisteredAsync(PULSE_TASK)) await BackgroundTask.unregisterTaskAsync(PULSE_TASK);
  } catch {
    // ignore
  }
}

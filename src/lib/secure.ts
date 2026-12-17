import * as SecureStore from 'expo-secure-store';

/**
 * Device token and PIN live in the phone's Keychain (iOS) / Keystore (Android).
 * AFTER_FIRST_UNLOCK lets the background check read the token while the phone is locked.
 */
const OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

const K_TOKEN = 'gkos_device_token';
const K_EMAIL = 'gkos_device_email';
const K_NAME = 'gkos_device_name';
const K_PIN = 'gkos_pin';
const K_FAILS = 'gkos_pin_fails';

export const MAX_PIN_FAILS = 5;

export async function getDeviceToken(): Promise<string> {
  return (await SecureStore.getItemAsync(K_TOKEN, OPTS)) || '';
}
export async function getDeviceEmail(): Promise<string> {
  return (await SecureStore.getItemAsync(K_EMAIL, OPTS)) || '';
}
export async function getDeviceName(): Promise<string> {
  return (await SecureStore.getItemAsync(K_NAME, OPTS)) || '';
}
export async function saveDevice(token: string, email: string, name = ''): Promise<void> {
  await SecureStore.setItemAsync(K_TOKEN, token, OPTS);
  await SecureStore.setItemAsync(K_EMAIL, email, OPTS);
  await SecureStore.setItemAsync(K_NAME, name, OPTS);
}
export async function getPin(): Promise<string> {
  return (await SecureStore.getItemAsync(K_PIN, OPTS)) || '';
}
export async function savePin(pin: string): Promise<void> {
  await SecureStore.setItemAsync(K_PIN, pin, OPTS);
  await SecureStore.setItemAsync(K_FAILS, '0', OPTS);
}
export async function getPinFails(): Promise<number> {
  return Number((await SecureStore.getItemAsync(K_FAILS, OPTS)) || 0) || 0;
}
export async function setPinFails(n: number): Promise<void> {
  await SecureStore.setItemAsync(K_FAILS, String(n), OPTS);
}
/** Removes everything: used on logout, revocation, or 5 wrong PINs. */
export async function wipeDevice(): Promise<void> {
  await Promise.all([K_TOKEN, K_EMAIL, K_NAME, K_PIN, K_FAILS].map((k) => SecureStore.deleteItemAsync(k, OPTS)));
}

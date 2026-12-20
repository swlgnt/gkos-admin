/**
 * Talks to the same backend as the website: griyakos.vercel.app/api/rpc, which forwards to Apps Script.
 * The Apps Script /exec URL never ships in this app.
 */
export const API_BASE = 'https://griyakos.vercel.app';
export const MIN_BACKEND_VERSION = '2026-12-17.1';
export const ADMIN_APP_KEY_HEADER = 'X-GKos-App-Key';
export const ADMIN_APP_PLATFORM_HEADER = 'X-GKos-Platform';
export const ADMIN_APP_DEVICE_HEADER = 'X-GKos-Device';
// Must use static dot-notation so Expo Metro inlines EXPO_PUBLIC_ADMIN_APP_KEY at bundle time.
const BAKED_ADMIN_APP_KEY = (process.env.EXPO_PUBLIC_ADMIN_APP_KEY || '').trim();

export interface RpcDeviceMeta {
  platform?: string;
  device?: string;
}

/** Strips non-ASCII characters so Android OkHttp never rejects HTTP header values (e.g. 0xB7 middle dot). */
export function sanitizeHeaderValue(raw: unknown): string {
  return String(raw || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let registeredDeviceMeta: RpcDeviceMeta = {};

export function setRpcDeviceMeta(meta: RpcDeviceMeta): void {
  registeredDeviceMeta = {
    platform: sanitizeHeaderValue(meta.platform),
    device: sanitizeHeaderValue(meta.device),
  };
}

const TIMEOUT_MS = 45_000;

export function buildRpcHeaders(
  appKey: string = BAKED_ADMIN_APP_KEY,
  meta: RpcDeviceMeta = registeredDeviceMeta
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-GKos-Client': 'admin-app',
  };
  const cleanKey = sanitizeHeaderValue(appKey);
  if (cleanKey) {
    headers[ADMIN_APP_KEY_HEADER] = cleanKey;
  }
  const cleanPlatform = sanitizeHeaderValue(meta?.platform);
  if (cleanPlatform) {
    headers[ADMIN_APP_PLATFORM_HEADER] = cleanPlatform;
  }
  const cleanDevice = sanitizeHeaderValue(meta?.device);
  if (cleanDevice) {
    headers[ADMIN_APP_DEVICE_HEADER] = cleanDevice;
  }
  return headers;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

/** True when the server says the device token is no longer valid (revoked, expired, role changed). */
export function isSessionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /Sesi berakhir|khusus admin\. Silakan masuk kembali|Silakan masuk kembali/i.test(msg);
}

export async function rpc<T = unknown>(fn: string, ...args: unknown[]): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/rpc`, {
      method: 'POST',
      headers: buildRpcHeaders(),
      body: JSON.stringify({ fn, args }),
      signal: ctrl.signal,
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    throw new ApiError(
      aborted ? 'Server terlalu lama menjawab. Coba lagi.' : 'Tidak ada koneksi internet atau server tidak bisa dihubungi.'
    );
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let json: { ok?: boolean; data?: T; error?: string } | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError('Respon server tidak valid.', res.status);
  }
  if (!res.ok || !json || json.ok === false) {
    throw new ApiError((json && json.error) || `Permintaan gagal (HTTP ${res.status}).`, res.status);
  }
  return json.data as T;
}

/** Compare backend version strings like 2026-12-17.1 */
export function backendIsOutdated(version?: string): boolean {
  if (!version) return true;
  return String(version).localeCompare(MIN_BACKEND_VERSION, 'en', { numeric: true }) < 0;
}

/** Uploads a compressed image data URL to Google Drive via /api/upload-media (admin session token). */
export async function uploadAdminMedia(
  token: string,
  dataUrl: string,
  prefix = 'PROMO-FLASH'
): Promise<{ url: string; driveUrl?: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/upload-media`, {
      method: 'POST',
      headers: buildRpcHeaders(),
      body: JSON.stringify({ token, dataUrl, prefix }),
      signal: ctrl.signal,
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    throw new ApiError(
      aborted ? 'Unggah gambar terlalu lama. Coba lagi.' : 'Tidak ada koneksi internet atau server tidak bisa dihubungi.'
    );
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let json: { ok?: boolean; url?: string; driveUrl?: string; error?: string } | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError('Respon unggah gambar tidak valid.', res.status);
  }
  if (!res.ok || !json || !json.ok || !json.url) {
    throw new ApiError((json && json.error) || `Gagal mengunggah gambar (HTTP ${res.status}).`, res.status);
  }
  return { url: json.url, driveUrl: json.driveUrl };
}

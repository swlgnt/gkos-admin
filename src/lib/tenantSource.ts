export const TENANT_APP_SOURCE_TAG = '[via APK Penghuni]';

export function isFromTenantApp(text?: string | null): boolean {
  return String(text || '').includes(TENANT_APP_SOURCE_TAG);
}

export function stripTenantAppTag(text?: string | null): string {
  return String(text || '')
    .replace(TENANT_APP_SOURCE_TAG, '')
    .replace(/^\s*·\s*|\s*·\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export interface AdminDeviceLabelInput {
  brand?: string | null;
  modelName?: string | null;
  deviceName?: string | null;
  osName?: string | null;
  osVersion?: string | null;
  platform?: string | null;
  appVersion?: string | null;
}

function cleanPart(raw: string | null | undefined, maxLen = 40): string {
  return String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[^\x20-\x7E\u00B7]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** Formats a concise ASCII device label suitable for HTTP headers and Audit Logs. */
export function formatAdminDeviceLabel(input: AdminDeviceLabelInput): string {
  const platform = String(input.platform || '').toLowerCase();
  const brand = cleanPart(input.brand, 24);
  const model = cleanPart(input.modelName, 36);
  const fallbackName = cleanPart(input.deviceName, 36);

  let devicePart = '';
  if (model) {
    if (brand && !model.toLowerCase().startsWith(brand.toLowerCase()) && !/^apple$/i.test(brand)) {
      devicePart = `${brand} ${model}`;
    } else {
      devicePart = model;
    }
  } else if (fallbackName) {
    devicePart = fallbackName;
  } else if (platform === 'ios') {
    devicePart = 'iPhone';
  } else if (platform === 'android') {
    devicePart = 'HP Android';
  } else {
    devicePart = 'HP Admin';
  }

  const osNameRaw = cleanPart(input.osName, 16);
  const osName = osNameRaw || (platform === 'ios' ? 'iOS' : platform === 'android' ? 'Android' : '');
  const osVer = cleanPart(input.osVersion, 16);
  const osPart = [osName, osVer].filter(Boolean).join(' ');

  const ver = cleanPart(input.appVersion, 16);
  const appPart = ver ? `App v${ver.replace(/^v/i, '')}` : '';

  return [devicePart, osPart, appPart].filter(Boolean).join(' · ').slice(0, 120);
}

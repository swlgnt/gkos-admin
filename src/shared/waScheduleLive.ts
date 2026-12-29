export const SHORTCUT_TO_LIVE_SCHEDULE_MODE: Record<string, string> = {
  rekap_kamar: 'live_rekap_kamar',
  rekap_pesanan: 'live_rekap_pesanan',
  rekap_tempo: 'live_rekap_tempo',
  rekap_keuangan: 'live_rekap_keuangan',
  rekap_denda: 'live_rekap_denda',
  rekap_mgm: 'live_rekap_mgm',
  rekap_akun_keluar: 'live_rekap_akun_keluar',
  rekening: 'live_rekening',
  promo: 'live_promo',
  info_qris: 'live_qris',
  flash_promo: 'live_flash_promo',
  info_denda: 'live_info_denda',
};

export const ADMIN_ONLY_LIVE_MODES = new Set(Object.values(SHORTCUT_TO_LIVE_SCHEDULE_MODE).filter(m => m.startsWith('live_rekap_')));
const headers: [RegExp, string][] = [
  [/^REKAP (?:KAMAR KENA )?DENDA\b/i, 'rekap_denda'],
  [/^REKAP KAMAR\b/i, 'rekap_kamar'],
  [/^REKAP PESANAN AKTIF\b/i, 'rekap_pesanan'],
  [/^(?:REKAP )?JATUH TEMPO\b/i, 'rekap_tempo'],
  [/^REKAP KEUANGAN\b/i, 'rekap_keuangan'],
  [/^REKAP KLAIM MGM\b/i, 'rekap_mgm'],
  [/^REKAP AKUN PENGHUNI\b/i, 'rekap_akun_keluar'],
  [/^(?:INFO PEMBAYARAN & )?REKENING RESMI\b/i, 'rekening'],
  [/^INFO PEMBAYARAN VIA QRIS\b/i, 'info_qris'],
  [/^PENGINGAT ATURAN DENDA\b/i, 'info_denda'],
];

export function inferLiveScheduleModeFromCustomMessage(message: string, zone: 'admin' | 'tenant' = 'tenant'): string | null {
  const header = message.match(/^[^\p{L}\p{N}*\r\n]*\*([^*\r\n]+)/mu)?.[1];
  if (!header) return null;
  const match = headers.find(([pattern]) => pattern.test(header.trim()));
  if (!match) return null;
  const mode = SHORTCUT_TO_LIVE_SCHEDULE_MODE[match[1]];
  return zone !== 'admin' && ADMIN_ONLY_LIVE_MODES.has(mode) ? null : mode;
}

export function resolveEffectiveScheduleMode(modeRaw: unknown, messageRaw?: unknown, zoneRaw?: unknown) {
  const zone = zoneRaw === 'admin' ? 'admin' : 'tenant';
  const mode = String(modeRaw || 'custom').trim() || 'custom';
  if (mode !== 'custom') {
    const forbidden = zone !== 'admin' && ADMIN_ONLY_LIVE_MODES.has(mode);
    return { effectiveMode: forbidden ? 'custom' : mode, autoUpgradedFromCustom: false };
  }
  const inferred = inferLiveScheduleModeFromCustomMessage(String(messageRaw || ''), zone);
  return { effectiveMode: inferred || 'custom', autoUpgradedFromCustom: Boolean(inferred) };
}

export function parseHourWib(raw: unknown, fallback = 9): number {
  if (raw == null || !String(raw).trim()) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(23, Math.max(0, Math.round(n))) : fallback;
}

export const AUTO_BOT_PDF_MARKER = '[Tautan cetak PDF resmi disisipkan otomatis oleh Bot]';
const pdfMarker = /\[Tautan cetak PDF resmi disisipkan otomatis oleh Bot\]/gi;
export function hasUnfilledManualBracket(text: string) {
  return /\[[^\]\n]{1,60}\]/.test(text.replace(pdfMarker, ''));
}

export function stripAutoBotPdfPlaceholder(text: string) {
  return text.replace(/📄 \*Buka \/ Simpan PDF Dokumen Resmi[^\n]*\n\[Tautan cetak PDF resmi disisipkan otomatis oleh Bot\]/gi, '')
    .replace(pdfMarker, '').replace(/\n{3,}/g, '\n\n').trim();
}

export function formatAutoRemindStageLabel(offset: number) {
  if (offset < 0) return `H${offset}`;
  if (offset === 0) return 'Hari H';
  return `${offset >= 7 ? 'Maks' : 'Tenggang'} +${offset}`;
}

export function parseWibScheduleToUnix(raw: unknown, nowMs = Date.now()): { unix: number | null; error?: string; label?: string } {
  if (raw == null || (typeof raw === 'string' && !raw.trim())) return { unix: null };
  const match = typeof raw === 'string' && /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/.exec(raw.trim());
  const invalid = { unix: null, error: 'Format jadwal kirim WIB tidak valid.' };
  if (!match) return invalid;
  const [, date, hm, seconds = '00'] = match;
  const local = `${date}T${hm}:${seconds}`;
  const ms = Date.parse(`${local}+07:00`);
  if (!Number.isFinite(ms) || new Date(ms + 7 * 3600000).toISOString().slice(0, 19) !== local) return invalid;
  if (ms - nowMs < 60000) return { unix: null, error: 'Jadwal kirim harus minimal 1 menit dari waktu sekarang (WIB).' };
  return { unix: Math.floor(ms / 1000), label: `${date} ${hm}${seconds === '00' ? '' : `:${seconds}`} WIB` };
}

export function checkWaScheduleWindow(unix: number | null, expiry: number, item: string) {
  if (unix !== null && (!Number.isFinite(expiry) || unix * 1000 >= expiry)) {
    throw new Error(`Pilih jadwal sebelum masa berlaku ${item} berakhir.`);
  }
}

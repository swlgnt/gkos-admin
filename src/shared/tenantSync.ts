import { addMonthsIso, diffIsoDays, padRoom, todayWibIso } from './format';
import type { PostCheckoutNotice, RoomRecord } from './types';

export const WA_PLACEHOLDER_DOMAIN = '@penghuni.gkost.local';
const WA_PLACEHOLDER_RE = /^wa-(\d+)@penghuni\.gkost\.local$/i;
const POST_CHECKOUT_RE = /\[KELUAR:(\d{4}-\d{2}-\d{2})\|KAMAR:(\d{1,2})\|SAMPAI:(\d{4}-\d{2}-\d{2})\]/i;

export function normalizePhoneDigits(raw?: unknown): string {
  let d = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return d.length >= 8 ? d : '';
}

export function isPlaceholderTenantEmail(email?: unknown): boolean {
  return WA_PLACEHOLDER_RE.test(String(email ?? '').trim());
}

export function extractPhoneFromPlaceholderEmail(email?: unknown): string {
  const m = WA_PLACEHOLDER_RE.exec(String(email ?? '').trim());
  return m ? m[1] : '';
}

export function buildWaPlaceholderEmail(phone?: unknown): string {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return '';
  return `wa-${digits}${WA_PLACEHOLDER_DOMAIN}`;
}

export function doesRoomBelongToUser(
  room: Pick<RoomRecord, 'email' | 'phone'>,
  userEmail: string,
  userPhone?: string
): boolean {
  const cleanUserEmail = String(userEmail || '').trim().toLowerCase();
  const roomEmail = String(room.email || '').trim().toLowerCase();
  if (cleanUserEmail && roomEmail && !isPlaceholderTenantEmail(cleanUserEmail) && roomEmail === cleanUserEmail) {
    return true;
  }
  const roomPhone = normalizePhoneDigits(room.phone);
  if (!roomPhone) return false;
  const userPhoneNorm = normalizePhoneDigits(userPhone) || extractPhoneFromPlaceholderEmail(cleanUserEmail);
  return Boolean(userPhoneNorm && roomPhone === userPhoneNorm);
}

export function formatPostCheckoutMarker(exitDate: string, roomNumber: number, accessUntil: string): string {
  const cleanExit = String(exitDate || todayWibIso()).slice(0, 10);
  const cleanUntil = String(accessUntil || addMonthsIso(cleanExit, 1)).slice(0, 10);
  return `[KELUAR:${cleanExit}|KAMAR:${padRoom(roomNumber)}|SAMPAI:${cleanUntil}]`;
}

export function stripPostCheckoutMarker(notes?: unknown): string {
  return String(notes ?? '')
    .replace(POST_CHECKOUT_RE, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s·|,-]+|[\s·|,-]+$/g, '')
    .trim();
}

export function upsertPostCheckoutMarker(
  notes: unknown,
  exitDate: string,
  roomNumber: number,
  accessUntil: string
): string {
  const base = stripPostCheckoutMarker(notes);
  const marker = formatPostCheckoutMarker(exitDate, roomNumber, accessUntil);
  return base ? `${base} ${marker}` : marker;
}

export function parsePostCheckoutMarker(
  notes?: unknown
): { exitedAt: string; roomNumber: number; accessUntil: string } | null {
  const m = POST_CHECKOUT_RE.exec(String(notes ?? ''));
  if (!m) return null;
  return {
    exitedAt: m[1],
    roomNumber: Math.max(0, Number(m[2]) || 0),
    accessUntil: m[3],
  };
}

export function evaluatePostCheckoutWindow(
  notes?: unknown,
  todayOverride?: string
): PostCheckoutNotice | null {
  const parsed = parsePostCheckoutMarker(notes);
  if (!parsed) return null;
  const today = String(todayOverride || todayWibIso()).slice(0, 10);
  const daysLeftRaw = diffIsoDays(today, parsed.accessUntil);
  const daysLeft = daysLeftRaw === null ? 0 : daysLeftRaw;
  return {
    exitedAt: parsed.exitedAt,
    accessUntil: parsed.accessUntil,
    daysLeft,
    roomNumber: parsed.roomNumber,
    expired: daysLeft < 0,
  };
}

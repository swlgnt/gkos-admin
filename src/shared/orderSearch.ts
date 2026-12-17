import type { OrderRecord } from './types';

/**
 * Precise search for the admin Orders tab.
 *
 * - Trims and collapses spaces (mobile keyboards often add a trailing space after autocorrect).
 * - Every word typed must match (AND), so "budi 05" narrows to Budi in room 05.
 * - A 1-2 digit word is treated as a room number and matched exactly ("1" finds room 01,
 *   not rooms 10-16 or every invoice containing a 1). "kamar 5" / "k5" work too.
 * - Longer digit runs match WhatsApp numbers in any format (0812..., 62812..., +62 812-...).
 * - Text words match invoice ID, name, email, purpose and the status label.
 */

export function normalizeSearchText(s: string): string {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Digits only, with Indonesian prefixes 62 / 0 removed so 0812 and 62812 compare equal. */
export function normalizePhoneDigits(s: string): string {
  const d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('62')) return d.slice(2);
  if (d.startsWith('0')) return d.slice(1);
  return d;
}

function roomFromToken(tok: string): number | null {
  const m = tok.match(/^(?:kamar|kmr|k|no\.?|#)?(\d{1,2})$/);
  return m ? Number(m[1]) : null;
}

export function orderMatchesSearch(
  o: Pick<OrderRecord, 'invoiceId' | 'name' | 'email' | 'phone' | 'room' | 'purpose' | 'status'>,
  rawQuery: string,
  statusLabel = ''
): boolean {
  const query = normalizeSearchText(rawQuery);
  if (!query) return true;

  // "kamar 5" -> one room token
  const tokens = query.replace(/\b(kamar|kmr|no\.?)\s+(\d{1,2})\b/g, '$1$2').split(' ');

  const text = normalizeSearchText(
    [o.invoiceId, o.name, o.email, o.purpose, o.status, statusLabel].filter(Boolean).join(' ')
  );
  const phone = normalizePhoneDigits(o.phone || '');
  const room = Number(o.room) || 0;

  return tokens.every((tok) => {
    const roomNo = roomFromToken(tok);
    if (roomNo !== null) return room === roomNo;

    const digits = tok.replace(/[\s+\-().]/g, '');
    if (/^\d{3,}$/.test(digits)) {
      const p = normalizePhoneDigits(digits);
      return (p.length > 0 && phone.includes(p)) || text.replace(/\D/g, ' ').includes(digits);
    }

    return text.includes(tok);
  });
}

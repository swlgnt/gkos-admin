import { isRoomRenewalEligible } from './billing';
import { isRoomPaymentFinanceCategory } from './depositLedger';
import type { RoomRecord } from './types';

export type RoomPaymentMode = 'renewal' | 'current_bill';

/**
 * Decides whether a room payment renews the lease or only adds to the running bill.
 * The running bill of an eligible room is already settled, so any new rent payment is for the next
 * period, whatever rent category was picked. A tenant who is leaving only renews when the category
 * (or the admin) says so explicitly.
 */
export function resolveRoomPaymentMode(
  r: RoomRecord,
  input: { category?: string; requested?: unknown; leadDays?: number; paidDate?: string; isEdit?: boolean }
): RoomPaymentMode {
  if (input.requested === 'current_bill') return 'current_bill';
  const category = String(input.category || '');
  const impliesRenewal =
    !input.isEdit &&
    (category.toLowerCase().includes('perpanjangan') || (!r.willLeave && isRoomPaymentFinanceCategory(category)));
  const wantsRenewal = input.requested === 'renewal' || impliesRenewal;
  return wantsRenewal && isRoomRenewalEligible(r, input.leadDays, input.paidDate) ? 'renewal' : 'current_bill';
}

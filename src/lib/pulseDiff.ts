import { padRoom } from '../shared/format';

/** Pure logic for the in-app notifications (no Expo imports, so it can be unit-tested). */

export interface PulsePayload {
  ts: number;
  version: string;
  pendingOrders: { invoiceId: string; status: string; name: string; room: number; createdAt: string; expiresAt: string }[];
  feedbackNew: { id: string; category: string }[];
  repairsOpen: number;
}

export interface NotifyPrefs {
  orders: boolean;
  proofs: boolean;
  feedback: boolean;
}
export const DEFAULT_PREFS: NotifyPrefs = { orders: true, proofs: true, feedback: true };

export interface SeenState {
  orders: Record<string, string>; // invoiceId -> last status notified
  feedback: string[];
  primed: boolean;
}

/** Pure diff, exported for tests: what is new since the last check. */
export function diffPulse(
  seen: SeenState,
  pulse: PulsePayload,
  prefs: NotifyPrefs
): { notes: { title: string; body: string; data: Record<string, string> }[]; next: SeenState } {
  const notes: { title: string; body: string; data: Record<string, string> }[] = [];
  const nextOrders: Record<string, string> = {};
  for (const o of pulse.pendingOrders) {
    nextOrders[o.invoiceId] = o.status;
    const before = seen.orders[o.invoiceId];
    if (!seen.primed || before === o.status) continue;
    if (o.status === 'WAITING_VERIFICATION' && prefs.proofs) {
      notes.push({
        title: 'Bukti transfer masuk',
        body: `Kamar ${padRoom(o.room)} · ${o.name} · ${o.invoiceId}. Ketuk untuk verifikasi.`,
        data: { url: `/order/${o.invoiceId}` },
      });
    } else if (!before && o.status === 'WAITING_TRANSFER' && prefs.orders) {
      notes.push({
        title: 'Pesanan baru',
        body: `Kamar ${padRoom(o.room)} · ${o.name} · menunggu transfer.`,
        data: { url: `/order/${o.invoiceId}` },
      });
    }
  }
  const fbIds = pulse.feedbackNew.map((f) => f.id);
  if (seen.primed && prefs.feedback) {
    const fresh = pulse.feedbackNew.filter((f) => !seen.feedback.includes(f.id));
    if (fresh.length) {
      notes.push({
        title: fresh.length === 1 ? 'Kritik & saran baru' : `${fresh.length} kritik & saran baru`,
        body: fresh.map((f) => f.category).join(', '),
        data: { url: '/feedback' },
      });
    }
  }
  return { notes, next: { orders: nextOrders, feedback: fbIds, primed: true } };
}


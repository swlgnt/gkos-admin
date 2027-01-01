import { addDaysIso, addMonthsIso, diffIsoDays, formatRp, nowWibDatetimeLocal, todayWibIso } from './format';
import type {
  ActiveRoomSale,
  LateFeeInput,
  LateFeeRateKind,
  LateFeeSummary,
  MgmConfig,
  PublicRoom,
  RoomRecord,
  RoomSaleRule,
} from './types';

export const DEFAULT_LATE_FEE_CONTINUE = 25000;
export const DEFAULT_LATE_FEE_LEAVE = 50000;

export function calcDiscount(roomNumber: number, months: number): number {
  const n = Number(roomNumber);
  const m = Number(months);
  if (n >= 1 && n <= 7) {
    if (m === 3) return 100000;
    if (m === 6) return 300000;
    if (m === 12) return 900000;
  } else if (n >= 9 && n <= 16) {
    if (m === 3) return 50000;
    if (m === 6) return 200000;
    if (m === 12) return 600000;
  }
  return 0;
}

export interface BillingSummary {
  baseTotal: number;
  discount: number;
  customDiscount: number;
  customDiscountNote: string;
  totalDiscount: number;
  netTotal: number;
  paid: number;
  remaining: number;
  paidStatus: 'Kosong' | 'Lunas' | 'DP / Sebagian' | 'Belum bayar';
}

export function calcBilling(
  roomNumber: number,
  price: number,
  months: number,
  deposit: number,
  status: string,
  customDiscount = 0,
  customDiscountNote = ''
): BillingSummary {
  if (status === 'Kosong') {
    return {
      baseTotal: 0,
      discount: 0,
      customDiscount: 0,
      customDiscountNote: '',
      totalDiscount: 0,
      netTotal: 0,
      paid: 0,
      remaining: 0,
      paidStatus: 'Kosong',
    };
  }
  const m = Math.max(1, Number(months) || 1);
  const p = Math.max(0, Number(price) || 0);
  const baseTotal = p * m;
  const discount = calcDiscount(roomNumber, m);
  const customDisc = Math.max(0, Math.min(Math.max(0, baseTotal - discount), Math.round(Number(customDiscount) || 0)));
  const totalDiscount = discount + customDisc;
  const netTotal = Math.max(0, baseTotal - totalDiscount);
  const paid = Math.max(0, Number(deposit) || 0);
  const remaining = Math.max(0, netTotal - paid);
  const paidStatus =
    remaining === 0 && netTotal > 0 ? 'Lunas' : paid > 0 ? 'DP / Sebagian' : 'Belum bayar';
  return {
    baseTotal,
    discount,
    customDiscount: customDisc,
    customDiscountNote: String(customDiscountNote || '').trim(),
    totalDiscount,
    netTotal,
    paid,
    remaining,
    paidStatus,
  };
}

export function getRoomActiveSale(r?: PublicRoom | RoomRecord | null, nowWibOverride?: string): ActiveRoomSale | null {
  if (!r || !r.sale) return null;
  const s = r.sale;
  const nowWib = nowWibOverride || nowWibDatetimeLocal();
  if (s.startAt && nowWib < s.startAt) return null;
  if (s.endAt && nowWib > s.endAt) return null;
  if (!s.discountPerMonth || s.discountPerMonth <= 0) return null;
  return s;
}

export interface SaleCalcResult {
  eligible: boolean;
  appliedMonths: number;
  totalCut: number;
  deferredNextMonth: boolean;
  nextMonthCut: number;
  requireFullPayment: boolean;
}

export function calcSaleDiscountForMonths(
  sale?: ActiveRoomSale | RoomSaleRule | null,
  months = 1,
  discountPerMonthOverride?: number
): SaleCalcResult {
  const perMonth =
    discountPerMonthOverride != null
      ? Math.max(0, Number(discountPerMonthOverride) || 0)
      : sale && 'discountPerMonth' in sale
      ? Math.max(0, Number(sale.discountPerMonth) || 0)
      : 0;
  if (!sale || !perMonth) {
    return {
      eligible: false,
      appliedMonths: 0,
      totalCut: 0,
      deferredNextMonth: false,
      nextMonthCut: 0,
      requireFullPayment: false,
    };
  }
  const m = Math.max(1, Number(months) || 1);
  const allowed =
    Array.isArray(sale.applicableMonths) && sale.applicableMonths.length
      ? sale.applicableMonths
      : [1, 3, 6, 12];
  if (!allowed.includes(m)) {
    return {
      eligible: false,
      appliedMonths: 0,
      totalCut: 0,
      deferredNextMonth: false,
      nextMonthCut: 0,
      requireFullPayment: false,
    };
  }
  const timing = String(sale.discountTiming || 'first').toLowerCase() === 'next_month' ? 'next_month' : 'first';
  if (timing === 'next_month') {
    if (m === 1) {
      return {
        eligible: true,
        appliedMonths: 0,
        totalCut: 0,
        deferredNextMonth: true,
        nextMonthCut: perMonth,
        requireFullPayment: Boolean(sale.requireFullPayment),
      };
    }
    return {
      eligible: true,
      appliedMonths: 1,
      totalCut: perMonth,
      deferredNextMonth: false,
      nextMonthCut: 0,
      requireFullPayment: Boolean(sale.requireFullPayment),
    };
  }
  const cap = Math.max(0, Number(sale.discountMonthsCount) || 0);
  const appliedMonths = cap > 0 ? Math.min(m, cap) : m;
  return {
    eligible: true,
    appliedMonths,
    totalCut: perMonth * appliedMonths,
    deferredNextMonth: false,
    nextMonthCut: 0,
    requireFullPayment: Boolean(sale.requireFullPayment),
  };
}

export function formatSaleConditionsShort(
  sale?: Pick<ActiveRoomSale, 'applicableMonths' | 'discountMonthsCount' | 'discountTiming' | 'requireFullPayment'> | null
): string {
  if (!sale) return '';
  const parts: string[] = [];
  const timing = String(sale.discountTiming || 'first').toLowerCase() === 'next_month' ? 'next_month' : 'first';
  const cap = Math.max(0, Number(sale.discountMonthsCount) || 0);
  if (timing === 'next_month') parts.push('Berlaku bulan depan (bln ke-2)');
  else if (cap > 0) parts.push(`Berlaku ${cap} bln pertama`);
  const app =
    Array.isArray(sale.applicableMonths) && sale.applicableMonths.length
      ? sale.applicableMonths
      : [1, 3, 6, 12];
  if (app.length === 1) parts.push(`Khusus paket ${app[0]} bln saja`);
  else if (app.length < 4) parts.push(`Khusus paket ${app.join('/')} bln`);
  if (sale.requireFullPayment) parts.push('Wajib Lunas (tanpa DP)');
  return parts.join(' · ');
}

export function formatMgmRewardText(cfg?: Partial<MgmConfig> | null): string {
  const rType = String(cfg?.rewardType || 'fixed').toLowerCase();
  const rVal = Math.max(1, Number(cfg?.rewardValue) || 50000);
  return rType === 'percent' ? `${rVal}% dari sewa bulanan` : formatRp(rVal);
}

export interface RoomDocState {
  billing: BillingSummary;
  isPaid: boolean;
  inRenewalWindow: boolean;
  shouldBillNextPeriod: boolean;
  renewalMonths: number;
  renewalStart: string;
  renewalEnd: string;
  renewalBilling: BillingSummary;
  graceDays: number;
  maxPayDate: string;
  graceTier: 'none' | 'upcoming' | 'grace' | 'overdue_max';
  daysLeftToDue: number | null;
  daysPastMaxPay: number | null;
  graceDaysLeft: number | null;
}

export function computeRoomDocState(
  r: RoomRecord,
  leadDays = 10,
  graceDaysRaw = 7,
  todayOverride?: string
): RoomDocState {
  const billing = calcBilling(
    r.number,
    r.price,
    r.months,
    r.deposit,
    r.status,
    r.customDiscount || 0,
    r.customDiscountNote || ''
  );
  const isPaid = r.status !== 'Kosong' && billing.remaining === 0 && billing.netTotal > 0;
  const graceDays = Math.max(1, Math.min(30, Number(graceDaysRaw) || 7));
  const today = todayOverride || todayWibIso();
  const renewalMonths = Math.max(1, Number(r.approvedRenewalMonths || r.months || 1));
  const { start: renewalStart, end: renewalEnd } = computeRenewalPeriod(
    r.end || r.due || '',
    renewalMonths,
    today
  );
  const renewalBilling = calcBilling(
    r.number,
    r.price,
    renewalMonths,
    0,
    'Terisi',
    r.nextRenewalDiscount || 0,
    r.nextRenewalDiscountNote || ''
  );

  const daysToEnd = r.end ? diffIsoDays(today, r.end) : null;
  const inRenewalWindow = Boolean(
    isPaid && !r.willLeave && daysToEnd !== null && daysToEnd <= leadDays
  );
  const shouldBillNextPeriod = Boolean(isPaid && !r.willLeave);

  // Anchor date for max payment deadline (+graceDays):
  // - If unpaid (DP / Belum bayar): anchored from Tanggal masuk (r.start) or r.due
  // - If paid & continuing: anchored from next period start (r.end)
  const anchorIso = isPaid ? (r.willLeave ? '' : r.end || r.due || '') : r.start || r.due || '';
  const maxPayDate = anchorIso ? addDaysIso(anchorIso, graceDays) : '';
  let graceTier: RoomDocState['graceTier'] = 'none';
  let daysLeftToDue: number | null = null;
  let daysPastMaxPay: number | null = null;
  let graceDaysLeft: number | null = null;

  if (r.status !== 'Kosong' && anchorIso && maxPayDate && !(isPaid && r.willLeave)) {
    const diffAnchor = diffIsoDays(today, anchorIso);
    const diffMax = diffIsoDays(today, maxPayDate);
    daysLeftToDue = diffAnchor;
    if (diffMax !== null && diffMax < 0) {
      graceTier = 'overdue_max';
      daysPastMaxPay = Math.abs(diffMax);
    } else if (diffAnchor !== null && diffAnchor <= 0 && diffMax !== null && diffMax >= 0) {
      graceTier = 'grace';
      graceDaysLeft = diffMax;
    } else if (diffAnchor !== null && diffAnchor > 0 && diffAnchor <= leadDays) {
      graceTier = 'upcoming';
    }
  }

  return {
    billing,
    isPaid,
    inRenewalWindow,
    shouldBillNextPeriod,
    renewalMonths,
    renewalStart,
    renewalEnd,
    renewalBilling,
    graceDays,
    maxPayDate,
    graceTier,
    daysLeftToDue,
    daysPastMaxPay,
    graceDaysLeft,
  };
}

/** Shared rule matching gkos-admin mobile: unpaid balance, upcoming/grace/overdue window, or renewal window. */
export function needsRoomBillingReminder(
  r: RoomRecord,
  leadDays = 10,
  graceDays = 7,
  todayOverride?: string
): boolean {
  if (r.status === 'Kosong') return false;
  const ds = computeRoomDocState(r, leadDays, graceDays, todayOverride);
  return ds.billing.remaining > 0 || ds.graceTier !== 'none' || ds.inRenewalWindow;
}

export interface ResolvedRoomPeriod {
  start: string;
  months: number;
  end: string;
  cycle: number;
  due: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Computes the continuing lease renewal period anchored strictly to the previous period end date
 * (`Opsi A`), so late payments never shift the monthly due day forward.
 */
export function computeRenewalPeriod(
  prevEndIso: string,
  months: number,
  fallbackIso = todayWibIso()
): { start: string; end: string; months: number } {
  const m = Math.max(1, Math.min(24, Math.round(Number(months) || 1)));
  const cleanEnd = String(prevEndIso || '').trim().slice(0, 10);
  const start = ISO_DATE_RE.test(cleanEnd) ? cleanEnd : String(fallbackIso || todayWibIso()).slice(0, 10);
  const end = addMonthsIso(start, m);
  return { start, end, months: m };
}

/**
 * True when a payment dated `paidIso` can start the next lease period: the running period is
 * already fully paid and the payment falls inside the renewal window (H-leadDays) or later.
 * Anchoring on the payment date means the same transaction can never shift the period twice,
 * because renewing moves `end` beyond the window.
 */
export function isRoomRenewalEligible(
  r: RoomRecord,
  leadDays = 10,
  paidIso = todayWibIso(),
  todayIso = todayWibIso()
): boolean {
  if (r.status !== 'Terisi' || !ISO_DATE_RE.test(String(r.end || ''))) return false;
  const bill = calcBilling(r.number, r.price, r.months, r.deposit, r.status, r.customDiscount || 0);
  if (bill.netTotal <= 0 || bill.remaining > 0) return false;
  const paid = ISO_DATE_RE.test(paidIso) && paidIso < todayIso ? paidIso : todayIso;
  const daysToEnd = diffIsoDays(paid, r.end);
  return daysToEnd !== null && daysToEnd <= leadDays;
}

/**
 * Resolves canonical room lease dates when saving a room.
 * Prevents stale `end`/`due`/`cycle` values (spread from existing room records)
 * from suppressing automatic recalculation when `start` or `months` changes,
 * and self-heals mismatched `end` dates unless the admin explicitly marks `manualEnd`.
 */
export function resolveRoomPeriod(
  prev: Pick<RoomRecord, 'start' | 'months' | 'end' | 'cycle' | 'due'>,
  input: {
    status: RoomRecord['status'];
    start?: unknown;
    months?: unknown;
    end?: unknown;
    cycle?: unknown;
    due?: unknown;
    manualEnd?: unknown;
  },
  todayIso = todayWibIso()
): ResolvedRoomPeriod {
  if (input.status === 'Kosong') {
    return { start: '', months: 1, end: '', cycle: 1, due: '' };
  }

  const prevStart = String(prev.start || '').trim().slice(0, 10);
  const prevEnd = String(prev.end || '').trim().slice(0, 10);
  const prevDue = String(prev.due || '').trim().slice(0, 10);
  const prevMonths = Math.max(1, Math.min(24, Number(prev.months) || 1));
  const prevCycle = Math.max(1, Number(prev.cycle) || prevMonths);

  const months = Math.max(1, Math.min(24, Number(input.months ?? prevMonths) || 1));
  const rawStart = String(input.start ?? '').trim().slice(0, 10);
  const start = ISO_DATE_RE.test(rawStart)
    ? rawStart
    : ISO_DATE_RE.test(prevStart)
      ? prevStart
      : todayIso;

  const autoEnd = addMonthsIso(start, months);
  const rawEnd = String(input.end ?? '').trim().slice(0, 10);
  const startChanged = start !== prevStart;
  const monthsChanged = months !== prevMonths;
  const manualEnd = input.manualEnd === true || input.manualEnd === 'true';

  const end =
    manualEnd && ISO_DATE_RE.test(rawEnd)
      ? rawEnd
      : ISO_DATE_RE.test(rawEnd) && rawEnd !== prevEnd && !startChanged && !monthsChanged
        ? rawEnd
        : autoEnd;

  const rawCycle = Number(input.cycle);
  const cycle =
    !monthsChanged && Number.isFinite(rawCycle) && rawCycle >= 1 && Math.round(rawCycle) !== prevCycle
      ? Math.round(rawCycle)
      : months;

  const rawDue = String(input.due ?? '').trim().slice(0, 10);
  const due =
    ISO_DATE_RE.test(rawDue) && rawDue !== prevDue && !startChanged && !monthsChanged && end === prevEnd
      ? rawDue
      : end || start;

  return { start, months, end, cycle, due };
}

export function normalizeRoomLateFeeConfig(raw: unknown): LateFeeInput | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const mode = o.mode === 'manual' || o.mode === 'none' ? o.mode : 'auto';
  if (mode === 'auto') return null;
  const note = String(o.note || '').trim().slice(0, 140);
  if (mode === 'none') {
    return note ? { mode: 'none', note } : { mode: 'none' };
  }
  const rateKind: LateFeeRateKind = o.rateKind === 'leave' || o.rateKind === 'custom' ? o.rateKind : 'continue';
  const days = Math.max(0, Math.min(365, Math.round(Number(o.days) || 0)));
  const dailyRate = Math.max(0, Math.round(Number(o.dailyRate) || 0));
  const customAmount = dailyRate > 0 ? 0 : Math.max(0, Math.round(Number(o.customAmount) || 0));
  return {
    mode: 'manual',
    rateKind,
    days,
    ...(dailyRate > 0 ? { dailyRate } : {}),
    ...(customAmount > 0 ? { customAmount } : {}),
    ...(note ? { note } : {}),
  };
}

export function calcLateFee(
  room: RoomRecord,
  opts?: {
    input?: LateFeeInput | null;
    graceDays?: number;
    continuePerDay?: number;
    leavePerDay?: number;
    isPaidOverride?: boolean;
  },
  todayOverride?: string
): LateFeeSummary {
  const graceDays = Math.max(0, Math.min(30, Number(opts?.graceDays ?? 7)));
  const continuePerDay = Math.max(0, Math.round(Number(opts?.continuePerDay ?? DEFAULT_LATE_FEE_CONTINUE)));
  const leavePerDay = Math.max(0, Math.round(Number(opts?.leavePerDay ?? DEFAULT_LATE_FEE_LEAVE)));
  const today = String(todayOverride || todayWibIso()).slice(0, 10);

  const billing = calcBilling(
    room.number,
    room.price,
    room.months,
    room.deposit,
    room.status,
    room.customDiscount || 0,
    room.customDiscountNote || ''
  );
  const isPaid =
    opts?.isPaidOverride !== undefined
      ? opts.isPaidOverride
      : room.status !== 'Kosong' && billing.remaining === 0 && billing.netTotal > 0;

  const anchorDate =
    room.willLeave && !isPaid && Math.round(Number(room.deposit) || 0) === 0 && room.start
      ? String(room.start).slice(0, 10)
      : String(room.end || room.due || '').slice(0, 10);
  const rawDaysAfterEnd = room.status !== 'Kosong' && anchorDate ? diffIsoDays(anchorDate, today) : null;
  const daysLateTotal = rawDaysAfterEnd !== null && rawDaysAfterEnd > 0 ? rawDaysAfterEnd : 0;

  const effectiveInput = opts?.input !== undefined ? opts.input : (room.lateFeeConfig ?? null);
  const mode = effectiveInput?.mode || 'auto';
  if (mode === 'none' || room.status === 'Kosong') {
    return {
      mode: mode === 'none' ? 'none' : 'auto',
      rateKind: room.willLeave ? 'leave' : 'continue',
      daysLateTotal,
      chargeableDays: 0,
      dailyRate: room.willLeave ? leavePerDay : continuePerDay,
      amount: 0,
      label: '',
      note: String(effectiveInput?.note || '').trim(),
      isOverstayOnly: false,
      anchorDate,
    };
  }

  let rateKind: LateFeeRateKind = room.willLeave ? 'leave' : 'continue';
  let chargeableDays = 0;
  let dailyRate = rateKind === 'leave' ? leavePerDay : continuePerDay;
  let amount = 0;
  const note = String(effectiveInput?.note || '').trim();

  if (mode === 'manual' && effectiveInput) {
    rateKind = effectiveInput.rateKind || rateKind;
    if (rateKind === 'custom') {
      chargeableDays = Math.max(0, Math.round(Number(effectiveInput.days) || 0));
      dailyRate = Math.max(0, Math.round(Number(effectiveInput.dailyRate) || 0));
      amount = dailyRate > 0 ? chargeableDays * dailyRate : Math.max(0, Math.round(Number(effectiveInput.customAmount) || 0));
    } else {
      dailyRate =
        effectiveInput.dailyRate !== undefined && effectiveInput.dailyRate !== null && Number(effectiveInput.dailyRate) > 0
          ? Math.round(Number(effectiveInput.dailyRate))
          : rateKind === 'leave'
            ? leavePerDay
            : continuePerDay;
      chargeableDays = Math.max(0, Math.round(Number(effectiveInput.days) || 0));
      amount = chargeableDays * dailyRate;
    }
  } else {
    // Auto mode:
    // - Lanjut sewa (!willLeave): days 1..graceDays are free; starting day (graceDays + 1), charge past grace.
    // - Rencana berhenti / keluar (willLeave): no free grace days; charge from day 1 past anchor until check-out.
    chargeableDays =
      rateKind === 'leave'
        ? daysLateTotal
        : daysLateTotal > graceDays
          ? daysLateTotal - graceDays
          : 0;
    dailyRate = rateKind === 'leave' ? leavePerDay : continuePerDay;
    amount = chargeableDays * dailyRate;
  }

  const isOverstayOnly =
    amount > 0 &&
    ((mode === 'auto' && Boolean(room.willLeave)) ||
      (mode === 'manual' && (rateKind === 'leave' || Boolean(room.willLeave)) && isPaid));

  let label = '';
  if (amount > 0) {
    if (rateKind === 'custom') {
      label = dailyRate > 0 && chargeableDays > 0 ? `${note || 'Denda Keterlambatan'} (${chargeableDays} hr x ${formatRp(dailyRate)})` : note || 'Denda Keterlambatan (Manual)';
    } else if (rateKind === 'leave') {
      label = `Biaya Overstay Keluar (${chargeableDays} hr x ${formatRp(dailyRate)})`;
    } else {
      label = `Denda Keterlambatan (${chargeableDays} hr x ${formatRp(dailyRate)})`;
    }
  }

  return {
    mode,
    rateKind,
    daysLateTotal,
    chargeableDays,
    dailyRate,
    amount,
    label,
    note,
    isOverstayOnly,
    anchorDate,
  };
}

export interface ParsedDocRefPayload {
  months: number;
  lateFeeAmount: number;
  lateFeeDays: number;
  lateFeeRate: number;
  lateFeeKind: LateFeeRateKind;
  lateFeeLabel: string;
  isOverstayOnly: boolean;
}

export function encodeDocRefPayload(months: number, lateFee?: LateFeeSummary | null): string {
  const m = Math.max(0, Math.round(Number(months) || 0));
  if (!lateFee || lateFee.amount <= 0) {
    return m > 0 ? String(m) : '';
  }
  return JSON.stringify({
    m,
    lf: Math.max(0, Math.round(lateFee.amount)),
    ld: Math.max(0, Math.round(lateFee.chargeableDays)),
    lr: Math.max(0, Math.round(lateFee.dailyRate)),
    lk: lateFee.rateKind,
    ln: String(lateFee.label || lateFee.note || '').slice(0, 80),
    ov: lateFee.isOverstayOnly ? 1 : 0,
  });
}

export function parseDocRefPayload(refId: unknown, fallbackMonths = 1): ParsedDocRefPayload {
  const fb = Math.max(1, Math.round(Number(fallbackMonths) || 1));
  const raw = String(refId ?? '').trim();
  if (!raw) {
    return {
      months: fb,
      lateFeeAmount: 0,
      lateFeeDays: 0,
      lateFeeRate: 0,
      lateFeeKind: 'continue',
      lateFeeLabel: '',
      isOverstayOnly: false,
    };
  }
  if (raw.startsWith('{')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const kind: LateFeeRateKind =
        obj.lk === 'leave' || obj.lk === 'custom' ? obj.lk : 'continue';
      const amount = Math.max(0, Math.round(Number(obj.lf) || 0));
      return {
        months: Math.max(1, Math.round(Number(obj.m) || fb)),
        lateFeeAmount: amount,
        lateFeeDays: Math.max(0, Math.round(Number(obj.ld) || 0)),
        lateFeeRate: Math.max(0, Math.round(Number(obj.lr) || 0)),
        lateFeeKind: kind,
        lateFeeLabel: String(obj.ln || '').trim(),
        isOverstayOnly: amount > 0 && Boolean(obj.ov),
      };
    } catch {
      // fall through to numeric fallback
    }
  }
  const n = Number(raw);
  return {
    months: Number.isFinite(n) && n > 0 ? Math.max(1, Math.round(n)) : fb,
    lateFeeAmount: 0,
    lateFeeDays: 0,
    lateFeeRate: 0,
    lateFeeKind: 'continue',
    lateFeeLabel: '',
    isOverstayOnly: false,
  };
}

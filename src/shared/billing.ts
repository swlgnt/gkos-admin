import { addDaysIso, addMonthsIso, diffIsoDays, formatRp, nowWibDatetimeLocal, todayWibIso } from './format';
import type { ActiveRoomSale, MgmConfig, PublicRoom, RoomRecord, RoomSaleRule } from './types';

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
  const renewalStart = r.end || r.due || today;
  const renewalEnd = addMonthsIso(renewalStart, renewalMonths);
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

/** Shared rule matching web admin: unpaid balance, upcoming/grace/overdue window, or renewal window. */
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

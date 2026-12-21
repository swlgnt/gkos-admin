import { calcBilling, computeRoomDocState, needsRoomBillingReminder } from '../shared/billing';
import { todayWibIso } from '../shared/format';
import type { AccountPayload, FinanceRecord, OrderRecord, RoomRecord } from '../shared/types';

export const TOTAL_ROOMS = 16;

export function billingOf(r: RoomRecord) {
  return calcBilling(r.number, r.price, r.months, r.deposit, r.status, r.customDiscount || 0, r.customDiscountNote || '');
}

export function docStateOf(r: RoomRecord, acc: AccountPayload | null) {
  const s = acc?.settings || {};
  return computeRoomDocState(r, Number(s.renewalLeadDays || 10), Number(s.paymentGraceDays || 7));
}

/** Rooms that need a bill or reminder: unpaid balance, or inside the renewal / grace window. */
export function needsBilling(r: RoomRecord, acc: AccountPayload | null): boolean {
  const s = acc?.settings || {};
  return needsRoomBillingReminder(r, Number(s.renewalLeadDays || 10), Number(s.paymentGraceDays || 7));
}

export function graceLabel(r: RoomRecord, acc: AccountPayload | null): { text: string; tone: 'green' | 'amber' | 'rose' | 'soft' | 'sky' } | null {
  if (r.status === 'Kosong') return null;
  const ds = docStateOf(r, acc);
  if (ds.graceTier === 'overdue_max') return { text: `Lewat batas ${ds.daysPastMaxPay} hari`, tone: 'rose' };
  if (ds.graceTier === 'grace') return { text: `Masa tenggang, sisa ${ds.graceDaysLeft} hari`, tone: 'amber' };
  if (ds.graceTier === 'upcoming') return { text: `Jatuh tempo ${ds.daysLeftToDue} hari lagi`, tone: 'sky' };
  const b = billingOf(r);
  if (b.remaining > 0) return { text: b.paidStatus, tone: 'amber' };
  return { text: 'Lunas', tone: 'green' };
}

export function sortedRooms(acc: AccountPayload | null): RoomRecord[] {
  return [...(acc?.rooms || [])].sort((x, y) => x.number - y.number);
}

export function statusTone(status: string): 'green' | 'amber' | 'soft' {
  return status === 'Terisi' ? 'green' : status === 'Dipesan' ? 'amber' : 'soft';
}

export function orderTone(status: OrderRecord['status']): 'green' | 'amber' | 'rose' | 'soft' | 'sky' {
  if (status === 'WAITING_VERIFICATION') return 'amber';
  if (status === 'WAITING_TRANSFER') return 'sky';
  if (status === 'PAID') return 'green';
  if (status === 'CANCELLED') return 'rose';
  return 'soft';
}

export interface MonthSummary {
  /** 'YYYY-MM' or 'all' */
  month: string;
  income: number;
  expense: number;
  net: number;
  outstanding: number;
  outstandingRooms: number;
  occupied: number;
  booked: number;
  empty: number;
  occupancyPct: number;
}

function inPeriod(date: string, period: string): boolean {
  return period === 'all' || String(date || '').startsWith(period);
}

/** Totals for one month (WIB) or the whole history ('all'), plus current arrears and occupancy. */
export function monthSummary(acc: AccountPayload | null, month = todayWibIso().slice(0, 7)): MonthSummary {
  const fin: FinanceRecord[] = acc?.finances || [];
  let income = 0;
  let expense = 0;
  for (const f of fin) {
    if (!inPeriod(f.date, month)) continue;
    const amt = Number(f.amount) || 0;
    if (f.type === 'Pemasukan') income += amt;
    else if (f.type === 'Pengeluaran') expense += amt;
  }
  const rooms = acc?.rooms || [];
  let outstanding = 0;
  let outstandingRooms = 0;
  for (const r of rooms) {
    const rem = billingOf(r).remaining;
    if (rem > 0) {
      outstanding += rem;
      outstandingRooms += 1;
    }
  }
  const occupied = rooms.filter((r) => r.status === 'Terisi').length;
  const booked = rooms.filter((r) => r.status === 'Dipesan').length;
  const empty = rooms.filter((r) => r.status === 'Kosong').length;
  const total = rooms.length || TOTAL_ROOMS;
  return {
    month,
    income,
    expense,
    net: income - expense,
    outstanding,
    outstandingRooms,
    occupied,
    booked,
    empty,
    occupancyPct: Math.round(((occupied + booked) / total) * 100),
  };
}

/** Months that have finance entries, newest first, always including the current month. */
export function financeMonths(acc: AccountPayload | null, now = todayWibIso().slice(0, 7)): string[] {
  const set = new Set<string>([now]);
  for (const f of acc?.finances || []) {
    const m = String(f.date || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(m)) set.add(m);
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

export interface MonthPoint {
  month: string;
  income: number;
  expense: number;
}

/** Income and expense per month, oldest first (for the chart). */
export function monthlySeries(acc: AccountPayload | null, months: string[]): MonthPoint[] {
  const map = new Map<string, MonthPoint>(months.map((m) => [m, { month: m, income: 0, expense: 0 }]));
  for (const f of acc?.finances || []) {
    const pt = map.get(String(f.date || '').slice(0, 7));
    if (!pt) continue;
    const amt = Number(f.amount) || 0;
    if (f.type === 'Pemasukan') pt.income += amt;
    else if (f.type === 'Pengeluaran') pt.expense += amt;
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/** Largest categories for a period. */
export function categoryBreakdown(acc: AccountPayload | null, period: string, type: 'Pemasukan' | 'Pengeluaran', top = 4) {
  const map = new Map<string, number>();
  for (const f of acc?.finances || []) {
    if (f.type !== type || !inPeriod(f.date, period)) continue;
    const k = String(f.category || 'Lainnya');
    map.set(k, (map.get(k) || 0) + (Number(f.amount) || 0));
  }
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, top);
}

/** Compact rupiah for chart labels: 1,2 jt / 850 rb. */
export function rpShort(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${(n / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1).replace('.', ',')} jt`;
  if (a >= 1_000) return `${Math.round(n / 1_000)} rb`;
  return String(Math.round(n));
}

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export function monthLabel(ym: string): string {
  if (ym === 'all') return 'Semua bulan';
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS_ID.at((m || 1) - 1) || ''} ${y || ''}`.trim();
}

export function monthShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${(MONTHS_ID.at((m || 1) - 1) || '').slice(0, 3)} ${String(y || '').slice(2)}`;
}

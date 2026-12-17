import { calcBilling, computeRoomDocState } from '../shared/billing';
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
  if (r.status === 'Kosong') return false;
  const ds = docStateOf(r, acc);
  return billingOf(r).remaining > 0 || ds.graceTier !== 'none' || ds.inRenewalWindow;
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

/** Totals for the current calendar month (WIB) plus current arrears and occupancy. */
export function monthSummary(acc: AccountPayload | null, month = todayWibIso().slice(0, 7)): MonthSummary {
  const fin: FinanceRecord[] = acc?.finances || [];
  let income = 0;
  let expense = 0;
  for (const f of fin) {
    if (!String(f.date || '').startsWith(month)) continue;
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

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS_ID.at((m || 1) - 1) || ''} ${y || ''}`.trim();
}

import type { DepositMutationType, FinanceRecord, RoomRecord, TenantDepositRecord } from './types';

export interface TenantDepositBalance {
  key: string;
  room: number;
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string;
  totalSetor: number;
  totalPakai: number;
  totalKembali: number;
  balance: number;
  lastDate: string;
  entries: TenantDepositRecord[];
}

export interface TenantDepositSummary {
  totalHeldDeposit: number;
  activeTenantCount: number;
  balances: TenantDepositBalance[];
  byRoom: Record<number, number>;
}

/**
 * Returns true if a finance income category represents a rent payment that
 * should synchronize into `rooms.deposit` (Sudah dibayar).
 * Explicitly excludes fines (`denda`), future rent deposits (`deposit`),
 * refunds, and generic `lainnya`.
 */
export function isRoomPaymentFinanceCategory(category: string): boolean {
  const c = String(category || '').trim().toLowerCase();
  if (!c) return false;
  if (
    c.includes('denda') ||
    c.includes('deposit') ||
    c.includes('titipan') ||
    c.includes('pengembalian') ||
    c.includes('refund') ||
    c.includes('lainnya') ||
    c.includes('listrik') ||
    c.includes('air') ||
    c.includes('wifi') ||
    c.includes('kebersihan') ||
    c.includes('perbaikan') ||
    c.includes('gaji')
  ) {
    return false;
  }
  return (
    c.includes('sewa kamar') ||
    c.includes('pelunasan dp') ||
    c.includes('pelunasan sewa') ||
    c.includes('pelunasan') ||
    c.includes('dp pesanan') ||
    c.includes('perpanjangan') ||
    c === 'sewa' ||
    c.includes('sewa ')
  );
}

export function depositMutationLabel(type: DepositMutationType | string): string {
  switch (type) {
    case 'SETOR':
      return 'Setor Deposit';
    case 'PAKAI_SEWA':
      return 'Dipakai Sewa';
    case 'KEMBALI':
      return 'Dikembalikan';
    default:
      return String(type || '-');
  }
}

function normPhoneDigits(raw: string): string {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) return `62${d.slice(1)}`;
  if (d.startsWith('8')) return `62${d}`;
  return d;
}

export function summarizeTenantDeposits(
  entries: TenantDepositRecord[] = [],
  rooms: RoomRecord[] = []
): TenantDepositSummary {
  const roomMap = new Map<number, RoomRecord>();
  for (const r of rooms || []) {
    roomMap.set(Number(r.number), r);
  }

  const grouped = new Map<string, TenantDepositBalance>();
  const sortedEntries = [...(entries || [])].sort(
    (a, b) =>
      String(b.date || '').localeCompare(String(a.date || '')) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')) ||
      String(b.id || '').localeCompare(String(a.id || ''))
  );

  for (const item of sortedEntries) {
    const roomNo = Number(item.room) || 0;
    const emailKey = String(item.tenantEmail || '').trim().toLowerCase();
    const phoneKey = normPhoneDigits(item.tenantPhone || '');
    const key = roomNo > 0 ? `room:${roomNo}` : emailKey ? `email:${emailKey}` : phoneKey ? `phone:${phoneKey}` : `id:${item.id}`;
    const roomRef = roomNo > 0 ? roomMap.get(roomNo) : undefined;

    let bucket = grouped.get(key);
    if (!bucket) {
      bucket = {
        key,
        room: roomNo,
        tenantName: (roomRef && roomRef.status !== 'Kosong' && roomRef.name) || item.tenantName || (roomNo > 0 ? `Kamar ${String(roomNo).padStart(2, '0')}` : 'Penghuni'),
        tenantEmail: (roomRef && roomRef.status !== 'Kosong' && roomRef.email) || item.tenantEmail || '',
        tenantPhone: (roomRef && roomRef.status !== 'Kosong' && roomRef.phone) || item.tenantPhone || '',
        totalSetor: 0,
        totalPakai: 0,
        totalKembali: 0,
        balance: 0,
        lastDate: item.date || '',
        entries: [],
      };
      grouped.set(key, bucket);
    }

    const amt = Math.max(0, Math.round(Number(item.amount) || 0));
    if (item.type === 'SETOR') bucket.totalSetor += amt;
    else if (item.type === 'PAKAI_SEWA') bucket.totalPakai += amt;
    else if (item.type === 'KEMBALI') bucket.totalKembali += amt;

    if (item.date && item.date > bucket.lastDate) {
      bucket.lastDate = item.date;
    }
    if (!bucket.tenantName && item.tenantName) bucket.tenantName = item.tenantName;
    if (!bucket.tenantEmail && item.tenantEmail) bucket.tenantEmail = item.tenantEmail;
    if (!bucket.tenantPhone && item.tenantPhone) bucket.tenantPhone = item.tenantPhone;
    bucket.entries.push(item);
  }

  let totalHeldDeposit = 0;
  let activeTenantCount = 0;
  const byRoom: Record<number, number> = {};
  const balances: TenantDepositBalance[] = [];

  for (const b of grouped.values()) {
    b.balance = Math.max(0, b.totalSetor - b.totalPakai - b.totalKembali);
    if (b.balance > 0) {
      totalHeldDeposit += b.balance;
      activeTenantCount += 1;
      if (b.room > 0) {
        byRoom[b.room] = (byRoom[b.room] || 0) + b.balance;
      }
    }
    balances.push(b);
  }

  balances.sort((a, b) => {
    if (a.balance > 0 && b.balance <= 0) return -1;
    if (a.balance <= 0 && b.balance > 0) return 1;
    if (a.room > 0 && b.room > 0) return a.room - b.room;
    return String(b.lastDate || '').localeCompare(String(a.lastDate || ''));
  });

  return { totalHeldDeposit, activeTenantCount, balances, byRoom };
}

export function attachRoomDepositBalances(
  rooms: RoomRecord[],
  entries: TenantDepositRecord[]
): RoomRecord[] {
  const summary = summarizeTenantDeposits(entries, rooms);
  return rooms.map((r) => {
    const bal = summary.byRoom[r.number] || 0;
    return bal > 0 ? { ...r, depositBalance: bal } : { ...r, depositBalance: 0 };
  });
}

function shiftIsoDays(iso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim().slice(0, 10));
  if (!m) return '';
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Math.round(days)));
  return Number.isFinite(dt.getTime()) ? dt.toISOString().slice(0, 10) : '';
}

export interface RoomFinanceReconciliation {
  matchedTotal: number;
  matchedCount: number;
  suggestedDeposit: number;
  excessAmount: number;
  showBanner: boolean;
  minDate: string;
  maxDate: string;
}

export function computeRoomFinanceReconciliation(input: {
  finances: Pick<FinanceRecord, 'type' | 'room' | 'category' | 'date' | 'amount'>[];
  roomNumber: number;
  periodStart: string;
  periodEnd?: string;
  currentDeposit: number;
  netTotal: number;
  graceDays?: number;
}): RoomFinanceReconciliation {
  const minDate = input.periodStart ? shiftIsoDays(input.periodStart, -10) : '';
  const grace = Math.max(7, Math.round(Number(input.graceDays) || 7));
  const maxDate = input.periodEnd ? shiftIsoDays(input.periodEnd, grace) : '';
  let matchedTotal = 0;
  let matchedCount = 0;

  for (const f of input.finances || []) {
    if (f.type !== 'Pemasukan') continue;
    if (Number(f.room) !== Number(input.roomNumber)) continue;
    if (!isRoomPaymentFinanceCategory(f.category)) continue;
    const fDate = String(f.date || '').slice(0, 10);
    if (minDate && fDate && fDate < minDate) continue;
    if (maxDate && fDate && fDate > maxDate) continue;
    const amt = Math.max(0, Math.round(Number(f.amount) || 0));
    if (amt <= 0) continue;
    matchedTotal += amt;
    matchedCount += 1;
  }

  const safeDeposit = Math.max(0, Math.round(Number(input.currentDeposit) || 0));
  const safeNetTotal = Math.max(0, Math.round(Number(input.netTotal) || 0));
  const suggestedDeposit = safeNetTotal > 0 ? Math.min(matchedTotal, safeNetTotal) : matchedTotal;
  const excessAmount = safeNetTotal > 0 && matchedTotal > safeNetTotal ? matchedTotal - safeNetTotal : 0;
  const showBanner = Boolean(safeNetTotal > 0 && safeDeposit < safeNetTotal && suggestedDeposit > safeDeposit);

  return {
    matchedTotal,
    matchedCount,
    suggestedDeposit,
    excessAmount,
    showBanner,
    minDate,
    maxDate,
  };
}

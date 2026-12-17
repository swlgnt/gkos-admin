/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { backendIsOutdated } from '../src/lib/api';
import { monthSummary, needsBilling } from '../src/lib/derive';
import { DEFAULT_PREFS, diffPulse, type PulsePayload } from '../src/lib/pulseDiff';
import { orderMatchesSearch } from '../src/shared/orderSearch';
import type { AccountPayload, RoomRecord } from '../src/shared/types';

const pulse = (orders: PulsePayload['pendingOrders'], fb: PulsePayload['feedbackNew'] = []): PulsePayload => ({
  ts: 1,
  version: '2026-12-17.1',
  pendingOrders: orders,
  feedbackNew: fb,
  repairsOpen: 0,
});
const ord = (id: string, status: string) => ({ invoiceId: id, status, name: 'Nadia', room: 5, createdAt: '', expiresAt: '' });

test('first check only primes, never floods old items', () => {
  const r = diffPulse({ orders: {}, feedback: [], primed: false }, pulse([ord('A', 'WAITING_TRANSFER')], [{ id: 'F1', category: 'Dapur' }]), DEFAULT_PREFS);
  assert.equal(r.notes.length, 0);
  assert.equal(r.next.primed, true);
});

test('new order, then proof uploaded, then nothing repeated', () => {
  let seen = diffPulse({ orders: {}, feedback: [], primed: false }, pulse([]), DEFAULT_PREFS).next;
  let r = diffPulse(seen, pulse([ord('A', 'WAITING_TRANSFER')]), DEFAULT_PREFS);
  assert.deepEqual(r.notes.map((n) => n.title), ['Pesanan baru']);
  assert.equal(r.notes[0].data.url, '/order/A');
  seen = r.next;
  r = diffPulse(seen, pulse([ord('A', 'WAITING_VERIFICATION')]), DEFAULT_PREFS);
  assert.deepEqual(r.notes.map((n) => n.title), ['Bukti transfer masuk']);
  seen = r.next;
  r = diffPulse(seen, pulse([ord('A', 'WAITING_VERIFICATION')]), DEFAULT_PREFS);
  assert.equal(r.notes.length, 0);
});

test('prefs switch notifications off', () => {
  const seen = { orders: {}, feedback: [], primed: true };
  const r = diffPulse(seen, pulse([ord('B', 'WAITING_TRANSFER')], [{ id: 'F2', category: 'Wifi' }]), { orders: false, proofs: true, feedback: false });
  assert.equal(r.notes.length, 0);
});

test('feedback grouped into one notification', () => {
  const seen = { orders: {}, feedback: ['F1'], primed: true };
  const r = diffPulse(seen, pulse([], [{ id: 'F1', category: 'Dapur' }, { id: 'F2', category: 'Wifi' }, { id: 'F3', category: 'Air' }]), DEFAULT_PREFS);
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].title, '2 kritik & saran baru');
});

test('backend version check', () => {
  assert.equal(backendIsOutdated(undefined), true);
  assert.equal(backendIsOutdated('2026-12-01.3'), true);
  assert.equal(backendIsOutdated('2026-12-17.1'), false);
  assert.equal(backendIsOutdated('2026-12-17.10'), false);
});

const room = (n: number, patch: Partial<RoomRecord>): RoomRecord =>
  ({
    number: n, price: 700000, status: 'Terisi', precision: 'Pasti', start: '2026-12-01', months: 1, end: '2027-01-01',
    deposit: 700000, email: '', name: '', phone: '', cycle: 1, due: '', version: 1, ...patch,
  }) as RoomRecord;

test('month summary: income, expense, arrears, occupancy', () => {
  const acc = {
    role: 'admin', email: 'a@b.c',
    rooms: [room(1, {}), room(2, { deposit: 200000 }), room(3, { status: 'Kosong', deposit: 0 }), room(4, { status: 'Dipesan', deposit: 0 })],
    finances: [
      { id: '1', date: '2026-12-03', type: 'Pemasukan', category: 'Sewa', room: 1, party: '', amount: 700000, method: 'Transfer', notes: '' },
      { id: '2', date: '2026-12-05', type: 'Pengeluaran', category: 'Listrik', room: '', party: '', amount: 250000, method: 'Transfer', notes: '' },
      { id: '3', date: '2026-11-30', type: 'Pemasukan', category: 'Sewa', room: 2, party: '', amount: 999, method: 'Transfer', notes: '' },
    ],
  } as unknown as AccountPayload;
  const s = monthSummary(acc, '2026-12');
  assert.equal(s.income, 700000);
  assert.equal(s.expense, 250000);
  assert.equal(s.net, 450000);
  assert.equal(s.outstanding, 500000 + 700000);
  assert.equal(s.outstandingRooms, 2);
  assert.equal(s.occupancyPct, 75);
  assert.equal(needsBilling(room(3, { status: 'Kosong' }), acc), false);
  assert.equal(needsBilling(room(2, { deposit: 200000 }), acc), true);
});

test('shared order search still precise', () => {
  const o = { invoiceId: 'GK-K05-1', name: 'Nadia Kusuma', email: 'nadia@x.id', phone: '081355501234', room: 5, purpose: 'BOOKING_BARU', status: 'WAITING_TRANSFER' } as const;
  assert.equal(orderMatchesSearch(o, '5'), true);
  assert.equal(orderMatchesSearch(o, '1'), false);
  assert.equal(orderMatchesSearch(o, '6281355'), true);
});

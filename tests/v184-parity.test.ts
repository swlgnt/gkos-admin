import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calcLateFee, normalizeRoomLateFeeConfig } from '../src/shared/billing';
import { computeRoomFinanceReconciliation } from '../src/shared/depositLedger';
import { getHouseRules } from '../src/shared/format';
import { parseWibScheduleToUnix } from '../src/shared/waScheduleLive';

const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');

test('Shared v1.8.4 logic computes custom dailyRate x days, period reconciliation, WIB schedule, and Tata Tertib denda', () => {
  const room = {
    number: 8, price: 500000, months: 1, deposit: 0, status: 'Terisi' as const,
    start: '2026-11-16', end: '2026-12-16', precision: 'Pasti' as const,
    email: 'a@example.org', name: 'Penghuni 8', phone: '081200000008', cycle: 1, due: '2026-12-16', version: 1,
  };
  const cfg = normalizeRoomLateFeeConfig({ mode: 'manual', rateKind: 'custom', dailyRate: 25000, days: 4, note: 'Telat bayar' });
  assert.deepEqual(cfg, { mode: 'manual', rateKind: 'custom', days: 4, dailyRate: 25000, note: 'Telat bayar' });
  const fee = calcLateFee({ ...room, lateFeeConfig: cfg }, { graceDays: 7 }, '2026-12-27');
  assert.equal(fee.amount, 100000);
  assert.equal(fee.chargeableDays, 4);
  assert.equal(fee.dailyRate, 25000);

  const rec = computeRoomFinanceReconciliation({
    finances: [
      { type: 'Pemasukan', room: 8, category: 'Sewa kamar', date: '2026-11-16', amount: 500000 },
      { type: 'Pemasukan', room: 8, category: 'Perpanjangan sewa', date: '2026-12-20', amount: 500000 },
      { type: 'Pemasukan', room: 8, category: 'Denda keterlambatan', date: '2026-12-20', amount: 100000 },
    ],
    roomNumber: 8,
    periodStart: '2026-12-16',
    periodEnd: '2027-01-16',
    currentDeposit: 0,
    netTotal: 500000,
    graceDays: 7,
  });
  assert.equal(rec.matchedTotal, 500000);
  assert.equal(rec.showBanner, true);

  assert.equal(parseWibScheduleToUnix('2099-01-01T09:00').label, '2099-01-01 09:00 WIB');
  assert.match(getHouseRules()[0].body, /hari ke-8[\s\S]*25\.000[\s\S]*50\.000/);
});

test('App Admin v1.8.4 screens wire synced denda, WIB scheduling, status filters, and clean metadata', () => {
  const roomDetail = read('src/app/room/[number].tsx');
  assert.ok(roomDetail.includes('Nominal denda / hari (Rp)'));
  assert.ok(roomDetail.includes('Jumlah hari denda'));
  assert.ok(roomDetail.includes('Simpan denda ke kamar'));
  assert.ok(roomDetail.includes('computeRoomFinanceReconciliation'));

  const templates = read('src/app/templates.tsx');
  assert.ok(templates.includes('Jadwal Kirim (opsional, WIB · kosong = kirim sekarang)'));
  assert.ok(templates.includes('fullMessage: true'));
  assert.ok(templates.includes('parseWibScheduleToUnix'));
  assert.ok(templates.includes('disabled={!manualText || Boolean(normalizedSchedule)}'));

  const today = read('src/app/today.tsx');
  const kamar = read('src/app/kamar.tsx');
  for (const status of ['Kosong', 'Dipesan', 'Terisi']) {
    assert.ok(today.includes(`f=${status}`));
    assert.ok(kamar.includes(`'${status}'`));
  }
  assert.ok(kamar.includes('calcLateFee('));

  assert.match(JSON.parse(read('app.json')).expo.version, /^1\.8\.[4-9]/);
  assert.match(JSON.parse(read('release-notes.json')).version, /^1\.8\.[4-9]/);

  for (const file of [
    'src/app/room/[number].tsx',
    'src/app/templates.tsx',
    'src/app/today.tsx',
    'src/app/kamar.tsx',
    'scripts/sync-shared.sh',
    'app.json',
    'release-notes.json',
    'tests/v184-parity.test.ts',
  ]) {
    assert.ok(!read(file).includes('\u2014'), file);
  }
});

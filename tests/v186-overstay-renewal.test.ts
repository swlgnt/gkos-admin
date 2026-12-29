import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calcLateFee, computeRenewalPeriod } from '../src/shared/billing';
import { getHouseRules } from '../src/shared/format';
import { buildLateFeeWaMessage } from '../src/shared/waTemplates';

const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');

test('Shared v1.8.6 charges leaving overstay from Day 1 and keeps continuing renewals on previous end date', () => {
  const paidRoom = {
    number: 8, price: 500000, months: 1, deposit: 500000, status: 'Terisi' as const,
    start: '2026-11-16', end: '2026-12-16', precision: 'Pasti' as const,
    email: 'a@example.org', name: 'Penghuni 8', phone: '081200000008', cycle: 1, due: '2026-12-16', version: 1,
  };

  const leave1 = calcLateFee({ ...paidRoom, willLeave: true }, { graceDays: 7 }, '2026-12-17');
  assert.equal(leave1.chargeableDays, 1);
  assert.equal(leave1.amount, 50000);
  assert.equal(leave1.isOverstayOnly, true);

  const cont7 = calcLateFee(paidRoom, { graceDays: 7 }, '2026-12-23');
  assert.equal(cont7.amount, 0);
  const cont8 = calcLateFee(paidRoom, { graceDays: 7 }, '2026-12-24');
  assert.equal(cont8.chargeableDays, 1);
  assert.equal(cont8.amount, 25000);

  assert.deepEqual(computeRenewalPeriod('2026-12-16', 1, '2026-12-24'), {
    start: '2026-12-16',
    end: '2027-01-16',
    months: 1,
  });

  const waLeave = buildLateFeeWaMessage({ ...paidRoom, willLeave: true }, 'Ani', { paymentGraceDays: 7 }, leave1);
  assert.match(waLeave, /biaya overstay sejak hari ke-1: \*1 hr\*/);
  assert.match(getHouseRules()[0].body, /tidak mengikuti tanggal bayar/);

  assert.ok(read('src/app/room/[number].tsx').includes('Perpanjang dari tgl selesai'));
  assert.equal(JSON.parse(read('app.json')).expo.version, '1.8.6');
  assert.equal(JSON.parse(read('release-notes.json')).version, '1.8.6');
  for (const f of ['src/app/room/[number].tsx', 'app.json', 'release-notes.json', 'tests/v186-overstay-renewal.test.ts']) {
    assert.ok(!read(f).includes('\u2014'), f);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isRoomRenewalEligible } from '../src/shared/billing';
import { resolveRoomPaymentMode } from '../src/shared/roomPayment';

const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');
const room = {
  number: 9, price: 450000, months: 1, deposit: 450000, status: 'Terisi' as const,
  start: '2026-11-28', end: '2026-12-28', precision: 'Pasti' as const,
  email: 'a@example.org', name: 'Penghuni 9', phone: '081200000009', cycle: 1, due: '2026-12-28', version: 1,
};

test('A payment for a settled room in its renewal window renews, whatever rent category is used', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-01T05:00:00Z') });
  for (const category of ['Sewa kamar', 'Pelunasan DP', 'Perpanjangan']) {
    assert.equal(resolveRoomPaymentMode(room, { category, paidDate: '2027-01-01' }), 'renewal', category);
  }
  assert.equal(resolveRoomPaymentMode(room, { category: 'Denda', paidDate: '2027-01-01' }), 'current_bill');
  assert.equal(resolveRoomPaymentMode({ ...room, deposit: 100000 }, { category: 'Pelunasan DP', paidDate: '2027-01-01' }), 'current_bill');
  assert.equal(resolveRoomPaymentMode({ ...room, willLeave: true }, { category: 'Sewa kamar', paidDate: '2027-01-01' }), 'current_bill');
  assert.equal(isRoomRenewalEligible({ ...room, end: '2027-01-20' }, 10, '2027-01-01'), false);
});

test('Payment screens send the renewal choice and the release metadata is in step', () => {
  const form = read('src/app/finance-new.tsx');
  assert.match(form, /roomPaymentMode: payMode/);
  assert.match(form, /isRenewal \? \{ renewalMonths \}/);
  assert.match(read('src/app/room/[number].tsx'), /'Perpanjangan',/);
  const version = JSON.parse(read('app.json')).expo.version;
  assert.equal(version, '1.8.7');
  assert.equal(JSON.parse(read('release-notes.json')).version, version);
  for (const f of ['src/app/finance-new.tsx', 'src/app/deposits.tsx', 'release-notes.json']) {
    assert.ok(!read(f).includes('\u2014'), f);
  }
});

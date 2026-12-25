import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  attachRoomDepositBalances,
  depositMutationLabel,
  isRoomPaymentFinanceCategory,
  summarizeTenantDeposits,
} from '../src/shared/depositLedger';
import { orderPurposeLabel } from '../src/shared/format';
import { hasUnfilledManualBracket } from '../src/lib/waPlaceholderGuard';

test('mobile depositLedger and room payment sync guards behave accurately', () => {
  assert.equal(isRoomPaymentFinanceCategory('Sewa kamar'), true);
  assert.equal(isRoomPaymentFinanceCategory('Pelunasan DP'), true);
  assert.equal(isRoomPaymentFinanceCategory('Denda'), false);
  assert.equal(isRoomPaymentFinanceCategory('Deposit sewa berikutnya'), false);
  assert.equal(isRoomPaymentFinanceCategory('Lainnya'), false);

  assert.equal(depositMutationLabel('SETOR'), 'Setor Deposit');
  assert.equal(depositMutationLabel('PAKAI_SEWA'), 'Dipakai Sewa');
  assert.equal(depositMutationLabel('KEMBALI'), 'Dikembalikan');
  assert.equal(orderPurposeLabel('DEPOSIT_SEWA'), 'Setor deposit sewa');

  const summary = summarizeTenantDeposits([
    {
      id: 'DEP-1',
      date: '2026-12-25',
      room: 15,
      tenantName: 'Aini',
      tenantEmail: '',
      tenantPhone: '085746504946',
      type: 'SETOR',
      amount: 250000,
      method: 'Transfer',
      account: 'Bank BRI',
      notes: 'Titip sewa depan',
    },
    {
      id: 'DEP-2',
      date: '2026-12-26',
      room: 15,
      tenantName: 'Aini',
      tenantEmail: '',
      tenantPhone: '085746504946',
      type: 'PAKAI_SEWA',
      amount: 50000,
      method: 'Saldo Deposit',
      account: 'Deposit Penghuni',
      notes: 'Potong sewa',
    },
  ]);

  assert.equal(summary.totalHeldDeposit, 200000);
  assert.equal(summary.byRoom[15], 200000);
  const rooms = attachRoomDepositBalances(
    [
      {
        number: 15,
        price: 450000,
        status: 'Terisi',
        precision: 'Pasti',
        start: '',
        months: 1,
        end: '',
        deposit: 350000,
        email: '',
        name: 'Aini',
        phone: '',
        cycle: 1,
        due: '',
        version: 1,
      },
    ],
    [
      {
        id: 'DEP-1',
        date: '2026-12-25',
        room: 15,
        tenantName: 'Aini',
        tenantEmail: '',
        tenantPhone: '',
        type: 'SETOR',
        amount: 250000,
        method: 'Transfer',
        account: 'Bank BRI',
        notes: '',
      },
    ]
  );
  assert.equal(rooms[0].depositBalance, 250000);

  const root = path.resolve(__dirname, '..');
  for (const rel of [
    'src/app/deposits.tsx',
    'src/app/finance-new.tsx',
    'src/app/finance.tsx',
    'src/app/room/[number].tsx',
    'src/shared/depositLedger.ts',
    'release-notes.json',
  ]) {
    assert.ok(!fs.readFileSync(path.join(root, rel), 'utf8').includes('\u2014'), `Em dash found in ${rel}`);
  }

  // WA auto PDF marker must NOT trigger manual [isian] warning, while real brackets still do.
  assert.equal(
    hasUnfilledManualBracket('Halo Kak\n\n[Tautan cetak PDF resmi disisipkan otomatis oleh Bot]'),
    false
  );
  assert.equal(
    hasUnfilledManualBracket('Mohon kirim ulang pada [tgl/jam] ya Kak.\n[Tautan cetak PDF resmi disisipkan otomatis oleh Bot]'),
    true
  );
  assert.ok(fs.readFileSync(path.join(root, 'src/app/templates.tsx'), 'utf8').includes('hasUnfilledManualBracket('));
});

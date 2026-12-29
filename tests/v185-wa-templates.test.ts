import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAdminTenantWaMessage,
  buildOrderWaReminderMessage,
  getGroupTemplateKey,
  GROUP_SHORTCUT_TEMPLATES,
  WA_MESSAGE_TEMPLATE_CATALOG,
} from '../src/shared/waTemplates';

const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');

test('Shared v1.8.5 applies global WA message template overrides for Personal, Grup Penghuni, and Grup Admin', () => {
  const settings = {
    whatsapp: '081249741958',
    waMessageTemplates: {
      personal_invoice: 'APP INV {{nama}} K{{nomor_kamar}} sisa {{sisa_tagihan}} | {{hitung_rp: sisa_tagihan + 10000}}',
      personal_order_transfer: 'APP ORD {{invoice_id}} K{{nomor_kamar}} nominal {{nominal_bayar}}',
      group_tenant_kebersihan: 'APP GRUP PENGHUNI BERSIH {{nama_kos}}',
      group_admin_rekap_kamar: 'APP GRUP ADMIN\n{{data_live}}',
    },
  };

  const room = {
    number: 3, price: 700000, months: 1, deposit: 200000, status: 'Terisi' as const,
    start: '2026-12-01', end: '2027-01-01', precision: 'Pasti' as const,
    email: 'a@example.org', name: 'Dina', phone: '081200000003', cycle: 1, due: '2026-12-01', version: 1,
  };
  const order = {
    invoiceId: 'GK-K03-20261229-TEST', createdAt: '2026-12-29', expiresAt: '2026-12-30',
    room: 3, purpose: 'BOOKING_BARU' as const, email: 'b@example.org', name: 'Tari', phone: '081200000004',
    startDate: '2027-01-01', months: 1, payType: 'DP' as const, totalAmount: 700000, payAmount: 200000,
    provider: 'manual_transfer', status: 'WAITING_TRANSFER' as const, proofUrl: '', notes: '',
  };

  assert.match(buildAdminTenantWaMessage(room, 'Dina', 'invoice', settings, '', 1, false, false), /APP INV Dina K03 sisa Rp\s*500\.000 \| Rp\s*510\.000/);
  assert.match(buildOrderWaReminderMessage(order, settings, false), /APP ORD GK-K03-20261229-TEST K03 nominal Rp\s*200\.000/);

  const tenantGroup = GROUP_SHORTCUT_TEMPLATES.find((g) => g.zone === 'tenant' && g.id === 'kebersihan');
  assert.equal(tenantGroup?.build({ settings }), 'APP GRUP PENGHUNI BERSIH Griya Kost Putri (G Kost)');

  const adminGroup = GROUP_SHORTCUT_TEMPLATES.find((g) => g.zone === 'admin' && g.id === 'rekap_kamar');
  const adminMsg = adminGroup?.build({ settings, rooms: [room] }) || '';
  assert.match(adminMsg, /^APP GRUP ADMIN\n• Kosong: \*0\*/);
  assert.ok(WA_MESSAGE_TEMPLATE_CATALOG.some((t) => t.id === getGroupTemplateKey('tenant', 'kebersihan')));

  assert.match(JSON.parse(read('app.json')).expo.version, /^1\.8\.[5-9]/);
  assert.match(JSON.parse(read('release-notes.json')).version, /^1\.8\.[5-9]/);
  assert.ok(read('src/app/templates.tsx').includes('hasGlobalOverride'));
  for (const f of ['src/app/templates.tsx', 'app.json', 'release-notes.json', 'tests/v185-wa-templates.test.ts']) {
    assert.ok(!read(f).includes('\u2014'), f);
  }
});

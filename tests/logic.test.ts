/// <reference types="node" />
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ADMIN_APP_DEVICE_HEADER,
  ADMIN_APP_KEY_HEADER,
  ADMIN_APP_PLATFORM_HEADER,
  backendIsOutdated,
  buildRpcHeaders,
} from '../src/lib/api';
import { formatAdminDeviceLabel } from '../src/lib/deviceLabel';
import { decideWebPortalNavigation } from '../src/lib/webPortalGuard';
import { monthSummary, needsBilling } from '../src/lib/derive';
import { loginRejectionNotice } from '../src/lib/authNotice';
import { DEFAULT_PREFS, diffPulse, type PulsePayload } from '../src/lib/pulseDiff';
import {
  DEFAULT_HIDDEN_TABS,
  DEFAULT_TAB_ORDER,
  firstVisibleTab,
  migrateTabPrefsV2ToV3,
  moveTabInOrder,
  normalizeHiddenTabs,
  normalizeTabOrder,
  resolveDeepLinkRoute,
  resolveTabRoute,
  TAB_CHOICES,
  TAB_STANDALONE_ROUTES,
} from '../src/lib/tabPrefsLogic';
import { createTabTapTracker } from '../src/lib/tabTapTracker';
import { isFromTenantApp, stripTenantAppTag, TENANT_APP_SOURCE_TAG } from '../src/lib/tenantSource';
import {
  ALTERNATE_ICON_IDS,
  APP_ICON_PACK,
  normalizeAppIconId,
} from '../src/lib/appIconCatalog';
import {
  APP_PALETTE_LIST,
  DEFAULT_APP_THEME,
  DEFAULT_CUSTOM_HEX,
  generatePaletteFromHex,
  getThemeChartColors,
  hexToHsl,
  hslToHex,
  normalizeAppTheme,
  normalizeHex,
} from '../src/lib/themePresets';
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

import { categoryBreakdown, financeMonths, monthlySeries, rpShort } from '../src/lib/derive';
import { buildPaymentPlanReminderMessage, GROUP_SHORTCUT_TEMPLATES } from '../src/shared/waTemplates';
import { groupContext } from '../src/lib/templates';

const accFin = {
  role: 'admin',
  email: 'a@b.c',
  rooms: [],
  finances: [
    { id: '1', date: '2026-10-03', type: 'Pemasukan', category: 'Sewa kamar', room: 1, party: '', amount: 700000, method: 'Transfer', notes: '' },
    { id: '2', date: '2026-11-05', type: 'Pengeluaran', category: 'Listrik', room: '', party: '', amount: 250000, method: 'Transfer', notes: '' },
    { id: '3', date: '2026-11-07', type: 'Pemasukan', category: 'Sewa kamar', room: 2, party: '', amount: 450000, method: 'Transfer', notes: '' },
    { id: '4', date: '2026-11-20', type: 'Pengeluaran', category: 'Wifi', room: '', party: '', amount: 300000, method: 'Transfer', notes: '' },
  ],
} as unknown as AccountPayload;

test('summary for all months and month list', () => {
  const all = monthSummary(accFin, 'all');
  assert.equal(all.income, 1150000);
  assert.equal(all.expense, 550000);
  assert.deepEqual(financeMonths(accFin, '2026-12'), ['2026-12', '2026-11', '2026-10']);
});

test('chart series oldest first with zero months kept', () => {
  const s = monthlySeries(accFin, ['2026-12', '2026-11', '2026-10']);
  assert.deepEqual(s.map((p) => p.month), ['2026-10', '2026-11', '2026-12']);
  assert.deepEqual(s.at(1), { month: '2026-11', income: 450000, expense: 550000 });
  assert.equal(s.at(2)?.income, 0);
  assert.equal(categoryBreakdown(accFin, '2026-11', 'Pengeluaran').at(0)?.category, 'Wifi');
  assert.equal(rpShort(1250000), '1,3 jt');
  assert.equal(rpShort(850000), '850 rb');
});

test('payment plan reminder follows the room dates', () => {
  const r = room(5, { start: '2026-12-16', end: '2027-01-16', deposit: 0 });
  const t = buildPaymentPlanReminderMessage(r, { paymentGraceDays: 7 } as never);
  assert.match(t, /mulai tanggal 16 bulan ini/);
  assert.match(t, /\(tanggal 23\)/);
  assert.match(t, /Mulai tanggal 24, dikenakan denda Rp25\.000\/hari/);
  assert.match(t, /Rp50\.000\/hari/);
  const late = buildPaymentPlanReminderMessage(room(6, { start: '2026-12-28', end: '2027-01-28', deposit: 0 }), { paymentGraceDays: 7 } as never);
  assert.match(late, /\(tanggal 4 Januari\)/);
});

test('every group template builds with app data', () => {
  const ctx = groupContext(accFin);
  assert.ok(GROUP_SHORTCUT_TEMPLATES.filter((t) => t.zone === 'tenant').length >= 9);
  assert.ok(GROUP_SHORTCUT_TEMPLATES.filter((t) => t.zone === 'admin').length >= 6);
  for (const t of GROUP_SHORTCUT_TEMPLATES) assert.ok(t.build(ctx).length > 40, t.id);
});

test('loginRejectionNotice handles not_admin, inactive, and not_registered cleanly without em dashes', () => {
  const notAdmin = loginRejectionNotice('not_admin');
  assert.equal(notAdmin.title, 'Bukan akun Admin');
  assert.match(notAdmin.body, /bukan admin G Kost/i);
  assert.ok(!notAdmin.body.includes('\u2014'));

  const inactive = loginRejectionNotice('inactive');
  assert.equal(inactive.title, 'Akun Admin nonaktif');
  assert.ok(!inactive.body.includes('\u2014'));

  const notReg = loginRejectionNotice('not_registered');
  assert.equal(notReg.title, 'Bukan admin terdaftar');
  assert.match(notReg.body, /tidak terdaftar sebagai admin/i);
  assert.ok(!notReg.body.includes('\u2014'));
});

test('buildRpcHeaders includes X-GKos-App-Key only when configured', () => {
  const withoutKey = buildRpcHeaders('');
  assert.equal(withoutKey['X-GKos-Client'], 'admin-app');
  assert.equal(ADMIN_APP_KEY_HEADER in withoutKey, false);

  const withKey = buildRpcHeaders('  secret-123  ');
  assert.equal(withKey['X-GKos-Client'], 'admin-app');
  assert.equal(withKey[ADMIN_APP_KEY_HEADER], 'secret-123');
});

test('tabPrefsLogic hides orders and beranda by default, enables pesan, repairs order, and migrates v2 to v3', () => {
  assert.deepEqual(DEFAULT_TAB_ORDER, ['index', 'pesan', 'rooms', 'keuangan', 'orders', 'beranda']);
  assert.deepEqual(DEFAULT_HIDDEN_TABS, ['orders', 'beranda']);
  assert.deepEqual(normalizeTabOrder(['rooms', 'rooms', 'invalid', 'index']), [
    'rooms',
    'index',
    'pesan',
    'keuangan',
    'orders',
    'beranda',
  ]);
  assert.deepEqual(moveTabInOrder(DEFAULT_TAB_ORDER, 0, 2), [
    'pesan',
    'rooms',
    'index',
    'keuangan',
    'orders',
    'beranda',
  ]);
  assert.equal(firstVisibleTab(['index'], ['rooms', 'pesan', 'index', 'keuangan', 'orders', 'beranda']), '/rooms');
  assert.equal(normalizeHiddenTabs(['beranda', 'index', 'pesan', 'orders', 'rooms', 'keuangan']).includes('index'), false);

  const migrated = migrateTabPrefsV2ToV3({
    order: ['index', 'orders', 'rooms', 'keuangan', 'beranda'],
    hidden: ['beranda'],
  });
  assert.deepEqual(migrated.order, ['index', 'pesan', 'rooms', 'keuangan', 'orders', 'beranda']);
  assert.deepEqual(migrated.hidden, ['beranda', 'orders']);
});

test('tabTapTracker distinguishes single, double, and triple taps cleanly', () => {
  const events: string[] = [];
  const tracker = createTabTapTracker({
    windowMs: 400,
    onDoubleTap: (t) => events.push(`2:${t}`),
    onTripleTap: (t) => events.push(`3:${t}`),
  });
  assert.equal(tracker.recordTap('rooms', 1000), 1);
  assert.equal(tracker.recordTap('rooms', 1200), 2);
  assert.equal(tracker.recordTap('rooms', 1350), 3);
  assert.equal(tracker.recordTap('rooms', 1450), 1); // counter reset after triple tap
  assert.equal(tracker.recordTap('rooms', 2200), 1); // outside window
  assert.deepEqual(events, ['2:rooms', '3:rooms']);
});

test('themePresets defaults to emerald soft3d, validates all 6 palettes, and generates custom hex palettes', () => {
  assert.deepEqual(DEFAULT_APP_THEME, {
    palette: 'emerald',
    surface: 'soft3d',
    customHex: DEFAULT_CUSTOM_HEX,
    appIcon: 'default',
  });
  assert.equal(APP_PALETTE_LIST.length, 6);
  for (const p of APP_PALETTE_LIST) {
    assert.equal(p.heroGrad.length, 3);
    assert.equal(p.bgGrad.length, 3);
    assert.match(p.accent, /^#[0-9A-Fa-f]{6}$/);
    assert.match(p.bg, /^#[0-9A-Fa-f]{6}$/);
  }
  assert.equal(normalizeHex('#0af'), '#00AAFF');
  assert.equal(normalizeHex('invalid'), null);
  const roundtrip = hexToHsl('#2563EB');
  assert.match(hslToHex(roundtrip.h, roundtrip.s, roundtrip.l), /^#[0-9A-F]{6}$/);

  const custom = generatePaletteFromHex('#14B8A6');
  assert.equal(custom.id, 'custom');
  assert.equal(custom.heroGrad.length, 3);
  assert.equal(custom.bgGrad.length, 3);
  assert.match(custom.accent, /^#[0-9A-F]{6}$/);

  assert.deepEqual(normalizeAppTheme({ palette: 'ocean', surface: 'glass', customHex: '#0ea5e9' }), {
    palette: 'ocean',
    surface: 'glass',
    customHex: '#0EA5E9',
    appIcon: 'default',
  });
  assert.deepEqual(normalizeAppTheme({ palette: 'custom', surface: 'soft3d', customHex: '#e11d48', appIcon: 'gold_shield' }), {
    palette: 'custom',
    surface: 'soft3d',
    customHex: '#E11D48',
    appIcon: 'gold_shield',
  });
  assert.deepEqual(normalizeAppTheme({ palette: 'unknown', surface: 'flat' }), DEFAULT_APP_THEME);
});

test('release-notes.json matches app.json version and contains no em dashes', () => {
  const root = path.resolve(__dirname, '..');
  const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  const notes = JSON.parse(fs.readFileSync(path.join(root, 'release-notes.json'), 'utf8'));
  assert.equal(notes.version, appJson.expo.version);
  assert.ok(typeof notes.headline === 'string' && notes.headline.length > 10);
  assert.ok(Array.isArray(notes.items) && notes.items.length >= 2);
  assert.ok(!JSON.stringify(notes).includes('\u2014'));
});

test('tenantSource detects and strips [via APK Penghuni] cleanly', () => {
  assert.equal(isFromTenantApp(`Titip barang · ${TENANT_APP_SOURCE_TAG}`), true);
  assert.equal(isFromTenantApp('Booking dari browser'), false);
  assert.equal(stripTenantAppTag(`Titip barang · ${TENANT_APP_SOURCE_TAG}`), 'Titip barang');
  assert.equal(stripTenantAppTag(TENANT_APP_SOURCE_TAG), '');
});

test('decideWebPortalNavigation keeps map iframes inside WebView and opens explicit external links', () => {
  const host = 'griyakos.vercel.app';
  // Same-host navigation
  assert.equal(decideWebPortalNavigation({ url: 'https://griyakos.vercel.app/#lokasi', isTopFrame: true, navigationType: 'click' }, host), 'allow');
  // Subframe Google Maps embed MUST stay inside WebView
  assert.equal(decideWebPortalNavigation({ url: 'https://maps.google.com/maps?q=-8.1,111.9&output=embed', isTopFrame: false }, host), 'allow');
  assert.equal(decideWebPortalNavigation({ url: 'https://www.google.com/maps/embed?pb=123', isTopFrame: true, navigationType: 'other' }, host), 'allow');
  assert.equal(decideWebPortalNavigation({ url: 'https://challenges.cloudflare.com/cdn-cgi/challenge-platform', isTopFrame: true, navigationType: 'other' }, host), 'allow');
  assert.equal(decideWebPortalNavigation({ url: 'https://static.cloudflareinsights.com/beacon.min.js', isTopFrame: true, navigationType: 'other' }, host), 'allow');
  assert.equal(decideWebPortalNavigation({ url: 'https://sub.cloudflare.com/turnstile/v0/api.js', isTopFrame: true, navigationType: 'other' }, host), 'allow');
  assert.equal(decideWebPortalNavigation({ url: 'about:srcdoc', isTopFrame: true }, host), 'allow');
  // Non-click automatic redirect to external Maps must be blocked, not opened externally
  assert.equal(decideWebPortalNavigation({ url: 'https://maps.apple.com/?ll=-8.1,111.9', isTopFrame: true, navigationType: 'other' }, host), 'block');
  assert.equal(decideWebPortalNavigation({ url: 'https://www.google.com/maps/search/?api=1&query=gkost', isTopFrame: true, navigationType: 'other' }, host), 'block');
  // Explicit user click to external app links opens externally
  assert.equal(decideWebPortalNavigation({ url: 'https://www.google.com/maps/search/?api=1&query=gkost', isTopFrame: true, navigationType: 'click' }, host), 'external');
  assert.equal(decideWebPortalNavigation({ url: 'https://wa.me/6281234567890', isTopFrame: true, navigationType: 'click' }, host), 'external');
  assert.equal(decideWebPortalNavigation({ url: 'tel:081234567890', isTopFrame: true, navigationType: 'click' }, host), 'external');
});

test('formatAdminDeviceLabel and buildRpcHeaders include platform and device info cleanly', () => {
  assert.equal(
    formatAdminDeviceLabel({
      brand: 'Apple',
      modelName: 'iPhone 15 Pro',
      osName: 'iOS',
      osVersion: '26.2',
      platform: 'ios',
      appVersion: '1.4.3',
    }),
    'iPhone 15 Pro | iOS 26.2 | App v1.4.3'
  );
  assert.equal(
    formatAdminDeviceLabel({
      brand: 'Samsung',
      modelName: 'SM-S918B',
      osName: 'Android',
      osVersion: '15',
      platform: 'android',
      appVersion: '1.4.3',
    }),
    'Samsung SM-S918B | Android 15 | App v1.4.3'
  );
  const headers = buildRpcHeaders('secret-key-123', {
    platform: 'ios',
    device: 'iPhone 15 Pro | iOS 26.2 | App v1.4.3',
  });
  assert.equal(headers[ADMIN_APP_KEY_HEADER], 'secret-key-123');
  assert.equal(headers[ADMIN_APP_PLATFORM_HEADER], 'ios');
  assert.equal(headers[ADMIN_APP_DEVICE_HEADER], 'iPhone 15 Pro | iOS 26.2 | App v1.4.3');

  // OkHttp on Android rejects non-ASCII characters (like U+00B7 middle dot or emojis) in headers.
  const dirtyHeaders = buildRpcHeaders('key\u00B71', {
    platform: 'android\u00B7',
    device: 'Xiaomi \u00B7 Android 15 \uD83D\uDE80',
  });
  for (const val of Object.values(dirtyHeaders)) {
    assert.match(val, /^[\x20-\x7E]*$/, `Header value must be strict printable US-ASCII: ${val}`);
  }
  assert.equal(dirtyHeaders[ADMIN_APP_DEVICE_HEADER], 'Xiaomi Android 15');
});

test('v1.5.0 sync: shared WA templates, billing MGM deduction, unified WA screen, and audit channel priority', () => {
  const root = path.resolve(__dirname, '..');
  const waSrc = fs.readFileSync(path.join(root, 'src/shared/waTemplates.ts'), 'utf8');
  assert.ok(waSrc.includes('export function appendWaBotFooter'));
  assert.ok(waSrc.includes('export function buildMgmRewardWaMessage'));
  assert.ok(waSrc.includes("id: 'mudik_ketentuan'"));
  assert.ok(waSrc.includes("id: 'info_qris'"));
  assert.ok(waSrc.includes("id: 'flash_promo'"));

  const billingSrc = fs.readFileSync(path.join(root, 'src/shared/billing.ts'), 'utf8');
  assert.ok(billingSrc.includes('r.nextRenewalDiscount'));

  const tplSrc = fs.readFileSync(path.join(root, 'src/app/templates.tsx'), 'utf8');
  assert.ok(tplSrc.includes("label: 'Grup Penghuni'"));
  assert.ok(tplSrc.includes("label: 'Grup Admin'"));
  assert.ok(tplSrc.includes("label: 'Personal'"));
  assert.ok(tplSrc.includes('title="Salin"'));
  assert.ok(tplSrc.includes('Kirim Bot') && tplSrc.includes('Jadwalkan Bot'));
  assert.ok(tplSrc.includes('title="Kirim WA"'));
  assert.ok(tplSrc.includes('height: 240'), 'Message field must use fixed height instead of minHeight');
  assert.ok(!tplSrc.includes('minHeight: 200'), 'Message field must not use unbounded minHeight');
  assert.ok(fs.existsSync(path.join(root, 'src/app/(tabs)/pesan.tsx')), 'Pesan WA bottom tab route must exist');

  const auditSrc = fs.readFileSync(path.join(root, 'src/app/audit-logs.tsx'), 'utf8');
  assert.ok(auditSrc.includes('const kind = match(ch) || match(src) ||'));

  // Zero em dashes in new/modified v1.5.0 files
  for (const rel of [
    'src/app/mgm.tsx',
    'src/app/templates.tsx',
    'src/app/announce.tsx',
    'src/app/room-pricing.tsx',
    'src/app/settings.tsx',
    'src/app/audit-logs.tsx',
    'src/app/room/[number].tsx',
    'src/app/order/[id].tsx',
    'src/app/(tabs)/index.tsx',
    'src/app/(tabs)/more.tsx',
    'src/lib/api.ts',
    'src/lib/store.tsx',
    'src/lib/templates.ts',
    'release-notes.json',
  ]) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!content.includes('\u2014'), `Found forbidden em dash in ${rel}`);
  }
});

test('v1.6.0 unslop polish and Pindah Kamar (transferRoom) support', () => {
  const root = path.resolve(__dirname, '..');
  const uiSrc = fs.readFileSync(path.join(root, 'src/components/ui.tsx'), 'utf8');
  assert.ok(!uiSrc.includes('heroGlowTop'), 'Decorative heroGlowTop blob must be removed');
  assert.ok(!uiSrc.includes('heroGlowBottom'), 'Decorative heroGlowBottom blob must be removed');
  assert.ok(uiSrc.includes("fontVariant: ['tabular-nums']"), 'Numeric UI tokens must use tabular-nums');

  const indexSrc = fs.readFileSync(path.join(root, 'src/app/(tabs)/index.tsx'), 'utf8');
  assert.ok(!indexSrc.includes('👋'), 'Greeting headline emoji must be removed');

  const roomSrc = fs.readFileSync(path.join(root, 'src/app/room/[number].tsx'), 'utf8');
  assert.ok(roomSrc.includes("'transferRoom'"), 'RoomDetail must invoke transferRoom RPC');
  assert.ok(roomSrc.includes('function TransferRoom'), 'RoomDetail must implement TransferRoom UI');

  const sharedTypes = fs.readFileSync(path.join(root, 'src/shared/types.ts'), 'utf8');
  assert.ok(sharedTypes.includes("'transferRoom'"), 'Synced shared/types.ts must include transferRoom');
});

test('v1.6.1 hidden tabs remain reachable via standalone Stack routes', () => {
  const root = path.resolve(__dirname, '..');
  const allHidden = DEFAULT_TAB_ORDER;

  // Every configurable tab resolves to its tab route when visible and its standalone Stack route when hidden.
  for (const choice of TAB_CHOICES) {
    const visibleRoute = resolveTabRoute(choice.name, []);
    assert.equal(visibleRoute, choice.name === 'index' ? '/' : `/${choice.name}`);
    const hiddenRoute = resolveTabRoute(choice.name, allHidden);
    assert.equal(hiddenRoute, TAB_STANDALONE_ROUTES[choice.name]);
    assert.notEqual(hiddenRoute, visibleRoute, `Standalone route for ${choice.name} must differ from tab route`);

    // Query strings are preserved in both modes (stripping extra leading ?).
    assert.equal(resolveTabRoute(choice.name, allHidden, 'f=verif'), `${TAB_STANDALONE_ROUTES[choice.name]}?f=verif`);
    assert.equal(resolveTabRoute(choice.name, [], '?f=tagih'), `${visibleRoute}?f=tagih`);

    // Actual standalone screen file must exist outside (tabs)/.
    const filePath = path.join(root, 'src/app', `${TAB_STANDALONE_ROUTES[choice.name].slice(1)}.tsx`);
    assert.ok(fs.existsSync(filePath), `Missing standalone Stack screen: ${filePath}`);
  }

  // Deep links targeting hidden tabs rewrite to standalone routes; non-tab routes stay untouched.
  assert.equal(resolveDeepLinkRoute('/orders?f=verif', ['orders']), '/pesanan?f=verif');
  assert.equal(resolveDeepLinkRoute('/orders?f=verif', []), '/orders?f=verif');
  assert.equal(resolveDeepLinkRoute('/rooms?f=tagih', ['rooms']), '/kamar?f=tagih');
  assert.equal(resolveDeepLinkRoute('/keuangan', ['keuangan']), '/finance');
  assert.equal(resolveDeepLinkRoute('/pesan?room=5', ['pesan']), '/templates?room=5');
  assert.equal(resolveDeepLinkRoute('/beranda', ['beranda']), '/web');
  assert.equal(resolveDeepLinkRoute('/', ['index']), '/today');
  assert.equal(resolveDeepLinkRoute('/index', ['index']), '/today');
  assert.equal(resolveDeepLinkRoute('/order/INV-123', allHidden), '/order/INV-123');
  assert.equal(resolveDeepLinkRoute('/feedback', allHidden), '/feedback');

  // Lainnya must never push raw (tabs)/ paths for configurable tabs.
  const moreSrc = fs.readFileSync(path.join(root, 'src/app/(tabs)/more.tsx'), 'utf8');
  for (const rawPath of ['/orders', '/rooms', '/keuangan', '/pesan', '/beranda']) {
    assert.ok(!new RegExp(`router\\.push\\('${rawPath}(['"?])`).test(moreSrc), `more.tsx must not push hidden-capable tab path ${rawPath}`);
  }
  for (const safePath of ['/today', '/kamar', '/pesanan', '/finance', '/templates', '/web']) {
    assert.ok(moreSrc.includes(`router.push('${safePath}')`), `more.tsx must expose standalone route ${safePath}`);
  }

  // Zero em dashes in files modified for v1.6.1.
  for (const rel of [
    'src/lib/tabPrefsLogic.ts',
    'src/lib/tabPrefs.ts',
    'src/app/_layout.tsx',
    'src/app/today.tsx',
    'src/app/pesanan.tsx',
    'src/app/kamar.tsx',
    'src/app/finance.tsx',
    'src/app/(tabs)/index.tsx',
    'src/app/(tabs)/orders.tsx',
    'src/app/(tabs)/rooms.tsx',
    'src/app/(tabs)/keuangan.tsx',
    'src/app/(tabs)/more.tsx',
    'release-notes.json',
  ]) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!content.includes('\u2014'), `Found forbidden em dash in ${rel}`);
  }
});

test('v1.7.0 theme chart colors, icon pack, Pesan WA edit mode, and Hari ini scope toggle', () => {
  const root = path.resolve(__dirname, '..');

  // Theme chart colors are valid hex and clearly distinct for all presets + custom hues.
  for (const palette of [...APP_PALETTE_LIST, generatePaletteFromHex('#F59E0B'), generatePaletteFromHex('#64748B')]) {
    const chart = getThemeChartColors(palette);
    assert.match(chart.income, /^#[0-9A-F]{6}$/);
    assert.match(chart.incomeSoft, /^#[0-9A-F]{6}$/);
    assert.match(chart.expense, /^#[0-9A-F]{6}$/);
    assert.match(chart.expenseSoft, /^#[0-9A-F]{6}$/);
    assert.notEqual(chart.income, chart.expense, `Chart colors must differ for ${palette.id}`);
  }

  // App icon pack has 10 icons and every alternate asset exists as a PNG and is registered in the config plugin.
  assert.equal(APP_ICON_PACK.length, 10);
  assert.equal(ALTERNATE_ICON_IDS.length, 9);
  assert.equal(normalizeAppIconId('gold_shield'), 'gold_shield');
  assert.equal(normalizeAppIconId('unknown_id'), 'default');

  const pluginSrc = fs.readFileSync(path.join(root, 'plugins/withAlternateAppIcons.js'), 'utf8');
  for (const id of ALTERNATE_ICON_IDS) {
    const pngPath = path.join(root, 'assets/app-icons', `${id}.png`);
    assert.ok(fs.existsSync(pngPath), `Missing generated icon asset: ${pngPath}`);
    assert.ok(pluginSrc.includes(`'${id}'`), `Config plugin missing alternate icon ID: ${id}`);
  }

  // Pesan WA uses read-only ScrollView by default with Edit button between Reset and Bersihkan.
  const tplSrc = fs.readFileSync(path.join(root, 'src/app/templates.tsx'), 'utf8');
  assert.ok(tplSrc.includes('const [editing, setEditing] = useState(false);'));
  assert.ok(tplSrc.includes('<ScrollView'));
  assert.ok(tplSrc.includes('nestedScrollEnabled'));
  const resetIdx = tplSrc.indexOf('title="Reset"');
  const editIdx = tplSrc.indexOf("title={editing ? 'Selesai' : 'Edit'}");
  const clearIdx = tplSrc.indexOf('title="Bersihkan"');
  assert.ok(resetIdx > 0 && editIdx > resetIdx && clearIdx > editIdx, 'Edit button must be placed between Reset and Bersihkan');

  // Hari ini restores admin greeting (without emoji) and defaults Keuangan card to 'all' with 'Bulan ini' toggle.
  const todaySrc = fs.readFileSync(path.join(root, 'src/app/today.tsx'), 'utf8');
  assert.ok(todaySrc.includes('Halo, {hello}'));
  assert.ok(!todaySrc.includes('👋'));
  assert.ok(todaySrc.includes("useState<'all' | 'month'>('all')"));
  assert.ok(todaySrc.includes('Bulan ini'));

  // Finance chart & category bars use getThemeChartColors.
  const chartSrc = fs.readFileSync(path.join(root, 'src/components/FinanceChart.tsx'), 'utf8');
  assert.ok(chartSrc.includes('getThemeChartColors'));
  const financeSrc = fs.readFileSync(path.join(root, 'src/app/finance.tsx'), 'utf8');
  assert.ok(financeSrc.includes('getThemeChartColors'));

  // Zero em dashes in all new/modified v1.7.0 files.
  for (const rel of [
    'src/lib/appIconCatalog.ts',
    'src/lib/appIcons.ts',
    'src/lib/themePresets.ts',
    'src/lib/theme.tsx',
    'src/components/auth.tsx',
    'src/components/FinanceChart.tsx',
    'src/app/templates.tsx',
    'src/app/today.tsx',
    'src/app/finance.tsx',
    'src/app/settings.tsx',
    'plugins/withAlternateAppIcons.js',
    'modules/app-icon-switcher/index.ts',
    'release-notes.json',
  ]) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(!content.includes('\u2014'), `Found forbidden em dash in ${rel}`);
  }
});

test('v1.7.1 addMonthsIso clamps month-end dates and EditRoom previews/sends recalculated end date', async () => {
  const { addMonthsIso } = await import('../src/shared/format');
  assert.equal(addMonthsIso('2027-01-31', 1), '2027-02-28');
  assert.equal(addMonthsIso('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonthsIso('2026-03-31', 1), '2026-04-30');
  assert.equal(addMonthsIso('2027-01-01', 1), '2027-02-01');
  assert.equal(addMonthsIso('2026-12-18', 1), '2027-01-18');

  const root = path.resolve(__dirname, '..');
  const roomSrc = fs.readFileSync(path.join(root, 'src/app/room/[number].tsx'), 'utf8');
  assert.ok(roomSrc.includes('addMonthsIso(previewStart, previewMonths)'), 'EditRoom must live-recalculate end date');
  assert.ok(roomSrc.includes('end: f.status === \'Kosong\' ? \'\' : previewEnd'), 'EditRoom must override stale end date on save');
  assert.ok(roomSrc.includes('due: f.status === \'Kosong\' ? \'\' : previewEnd'), 'EditRoom must override stale due date on save');
  assert.ok(roomSrc.includes('Selesai (otomatis)'), 'EditRoom must display automatic end date preview');

  const rn = fs.readFileSync(path.join(root, 'release-notes.json'), 'utf8');
  assert.ok(!rn.includes('\u2014'), 'release-notes.json must not contain em dashes');
});

test('v1.7.2 resolveDatePrecision only shows ± for Dipesan and derive.needsBilling delegates to shared helper', async () => {
  const { resolveDatePrecision, fmtDate } = await import('../src/shared/format');
  const { needsRoomBillingReminder } = await import('../src/shared/billing');

  assert.equal(resolveDatePrecision('Dipesan'), 'Sekitar');
  assert.equal(resolveDatePrecision('Terisi'), 'Pasti');
  assert.equal(resolveDatePrecision('Kosong'), 'Pasti');
  assert.ok(fmtDate('2027-01-01', resolveDatePrecision('Dipesan')).startsWith('±'));
  assert.ok(!fmtDate('2027-01-01', resolveDatePrecision('Terisi')).includes('±'));

  const paidSoon = room(2, { start: '2026-12-01', end: '2027-01-01', deposit: 700000 });
  assert.equal(needsRoomBillingReminder(paidSoon, 10, 7, '2026-12-25'), true);
  assert.equal(needsRoomBillingReminder(paidSoon, 10, 7, '2026-12-10'), false);
  assert.equal(needsRoomBillingReminder({ ...paidSoon, willLeave: true }, 10, 7, '2026-12-25'), false);

  const root = path.resolve(__dirname, '..');
  assert.ok(fs.readFileSync(path.join(root, 'src/lib/derive.ts'), 'utf8').includes('needsRoomBillingReminder'));
  assert.ok(fs.readFileSync(path.join(root, 'src/app/kamar.tsx'), 'utf8').includes('resolveDatePrecision'));
  assert.ok(fs.readFileSync(path.join(root, 'src/app/room/[number].tsx'), 'utf8').includes('resolveDatePrecision'));
  assert.ok(fs.readFileSync(path.join(root, 'src/shared/waTemplates.ts'), 'utf8').includes('resolveDatePrecision'));
  assert.ok(!fs.readFileSync(path.join(root, 'release-notes.json'), 'utf8').includes('\u2014'));
});

test('v1.8.0 tenantSync helpers, calcLateFee rules (3A/4A), doc_tokens codec, and WA/users screen parity', async () => {
  const {
    buildWaPlaceholderEmail,
    doesRoomBelongToUser,
    evaluatePostCheckoutWindow,
    isPlaceholderTenantEmail,
    stripPostCheckoutMarker,
    upsertPostCheckoutMarker,
  } = await import('../src/shared/tenantSync');
  const { calcLateFee, encodeDocRefPayload, parseDocRefPayload } = await import('../src/shared/billing');
  const { buildAdminTenantWaMessage } = await import('../src/shared/waTemplates');

  // WA-only placeholder & room ownership matching
  const waId = buildWaPlaceholderEmail('0857-4650-4946');
  assert.equal(waId, 'wa-6285746504946@penghuni.gkost.local');
  assert.equal(isPlaceholderTenantEmail(waId), true);
  assert.equal(isPlaceholderTenantEmail('siti@gmail.com'), false);
  assert.equal(doesRoomBelongToUser({ email: '', phone: '085746504946' }, waId, ''), true);
  assert.equal(doesRoomBelongToUser({ email: '', phone: '6285746504946' }, 'other@gmail.com', '0857-4650-4946'), true);
  assert.equal(doesRoomBelongToUser({ email: 'siti@gmail.com', phone: '' }, 'siti@gmail.com', ''), true);

  // Post-checkout 1-month window
  const marked = upsertPostCheckoutMarker('Penghuni Kamar 04', '2026-12-01', 4, '2027-01-01');
  assert.ok(marked.includes('[KELUAR:2026-12-01|KAMAR:04|SAMPAI:2027-01-01]'));
  assert.equal(stripPostCheckoutMarker(marked), 'Penghuni Kamar 04');
  assert.equal(evaluatePostCheckoutWindow(marked, '2026-12-10')?.daysLeft, 22);
  assert.equal(evaluatePostCheckoutWindow(marked, '2026-12-10')?.expired, false);
  assert.equal(evaluatePostCheckoutWindow(marked, '2027-01-01')?.daysLeft, 0);
  assert.equal(evaluatePostCheckoutWindow(marked, '2027-01-01')?.expired, false);
  assert.equal(evaluatePostCheckoutWindow(marked, '2027-01-02')?.expired, true);

  // Late fee rules (continue: day 8 = 1 day fine; leave: 50k/day starting day 1 of grace)
  const lateRoom = room(2, { start: '2026-11-01', end: '2026-12-01', deposit: 700000 });
  assert.equal(calcLateFee(lateRoom, { graceDays: 7 }, '2026-12-08').amount, 0);
  const contDay8 = calcLateFee(lateRoom, { graceDays: 7 }, '2026-12-09');
  assert.equal(contDay8.chargeableDays, 1);
  assert.equal(contDay8.amount, 25000);
  assert.equal(contDay8.isOverstayOnly, false);

  const leaveDay1 = calcLateFee({ ...lateRoom, willLeave: true, deposit: 700000 }, { graceDays: 7 }, '2026-12-02');
  assert.equal(leaveDay1.chargeableDays, 1);
  assert.equal(leaveDay1.amount, 50000);
  assert.equal(leaveDay1.isOverstayOnly, true);

  const leaveDay9 = calcLateFee({ ...lateRoom, willLeave: true, deposit: 700000 }, { graceDays: 7 }, '2026-12-10');
  assert.equal(leaveDay9.chargeableDays, 9);
  assert.equal(leaveDay9.amount, 450000);
  assert.equal(leaveDay9.isOverstayOnly, true);

  const manualCustom = calcLateFee(lateRoom, { input: { mode: 'manual', rateKind: 'custom', customAmount: 40000, note: 'Kesepakatan' } }, '2026-12-05');
  assert.equal(manualCustom.amount, 40000);
  assert.equal(manualCustom.label, 'Kesepakatan');

  const waived = calcLateFee(lateRoom, { input: { mode: 'none' }, graceDays: 7 }, '2026-12-20');
  assert.equal(waived.amount, 0);

  // Backward-compatible doc_tokens.ref_id codec
  assert.equal(encodeDocRefPayload(3, null), '3');
  assert.equal(parseDocRefPayload('3', 1).months, 3);
  assert.equal(parseDocRefPayload('', 2).months, 2);
  const enc = encodeDocRefPayload(1, contDay8);
  const dec = parseDocRefPayload(enc, 1);
  assert.equal(dec.lateFeeAmount, 25000);
  assert.equal(dec.lateFeeDays, 1);
  assert.equal(dec.isOverstayOnly, false);

  // WA message includes late fee breakdown & overstay-only wording
  const waWithFine = buildAdminTenantWaMessage(lateRoom, 'Ani', 'invoice', undefined, '', undefined, true, false, contDay8);
  assert.ok(waWithFine.includes('Denda Keterlambatan'));
  assert.ok(waWithFine.includes('25.000'));
  const waOverstay = buildAdminTenantWaMessage({ ...lateRoom, willLeave: true, deposit: 700000 }, 'Ani', 'renewal', undefined, '', undefined, true, false, leaveDay9);
  assert.ok(waOverstay.includes('Biaya Overstay / Denda Keterlambatan'));
  assert.ok(waOverstay.includes('450.000'));

  const root = path.resolve(__dirname, '..');
  assert.ok(fs.readFileSync(path.join(root, 'src/app/users.tsx'), 'utf8').includes('syncRoomTenantsToUsers'));
  assert.ok(fs.readFileSync(path.join(root, 'src/app/room/[number].tsx'), 'utf8').includes('calcLateFee'));
  assert.ok(!fs.readFileSync(path.join(root, 'release-notes.json'), 'utf8').includes('\u2014'));
});

test('v1.8.1 safe WA math parser (Rule 1A), renderWaTemplate, and new group/personal WA templates', async () => {
  const { evaluateWaMathExpr, expandWaMathTags, renderWaTemplate } = await import('../src/shared/waTemplateMath');
  const {
    buildLateFeeWaMessage,
    buildPostCheckoutAccessWaMessage,
    buildRoomTransferWaMessage,
    buildTenantLoginGuideWaMessage,
    GROUP_SHORTCUT_TEMPLATES,
  } = await import('../src/shared/waTemplates');

  // Arithmetic precedence, multiplication alias, parentheses, unknown var fallback, max0
  assert.equal(evaluateWaMathExpr('(tarif * 3) - 100000', { tarif: 700000 }).value, 2000000);
  assert.equal(evaluateWaMathExpr('2 × 25000 + 50000', {}).value, 100000);
  assert.equal(evaluateWaMathExpr('hari_telat - batas_bayar_hari', { hari_telat: 3, batas_bayar_hari: 7 }).value, -4);
  assert.equal(evaluateWaMathExpr('max0(hari_telat - batas_bayar_hari)', { hari_telat: 3, batas_bayar_hari: 7 }).value, 0);
  assert.equal(evaluateWaMathExpr('{{tarif}} * 2', { tarif: 450000 }).value, 900000);
  assert.equal(evaluateWaMathExpr('tidak_ada + 5000', {}).value, 5000);
  assert.equal(evaluateWaMathExpr('1 + * 2', {}).ok, false);

  // Rule 1A: hitung_rp clamps negative to Rp 0; hitung preserves negative sign
  const expanded = expandWaMathTags(
    'Kurang={{hitung: hari_telat - batas_bayar_hari}} | Clamp={{hitung: max0(hari_telat - batas_bayar_hari)}} | RpNeg={{hitung_rp: 10000 - 50000}} | RpPos={{hitung_rp: sisa_tagihan + denda_nominal}}',
    { hari_telat: 3, batas_bayar_hari: 7, sisa_tagihan: 500000, denda_nominal: 50000 }
  );
  assert.ok(expanded.includes('Kurang=-4'));
  assert.ok(expanded.includes('Clamp=0'));
  assert.ok(expanded.includes('RpNeg=Rp') && expanded.includes('0'));
  assert.ok(expanded.includes('550.000'));

  // renderWaTemplate with room + late fee + math
  const lateRoom = room(2, { name: 'Aini', start: '2026-11-01', end: '2026-12-01', deposit: 0 });
  const rendered = renderWaTemplate(
    'Halo {{nama}} (K{{nomor_kamar}}) | Denda={{denda_nominal}} | Total={{hitung_rp: sisa_tagihan + denda_nominal}} | Telat={{hari_kena_denda}} | Merchant={{qris_merchant}}',
    { paymentGraceDays: 7, lateFeeContinuePerDay: 25000, lateFeeLeavePerDay: 50000, qris: { enabled: true, staticPayload: '000201', merchantName: 'G Kost DANA', note: '', includeInPdf: true, includeInWa: true } },
    { room: lateRoom, todayOverride: '2026-12-10' }
  );
  assert.ok(rendered.includes('Halo Aini (K02)'));
  assert.ok(rendered.includes('50.000'));
  assert.ok(rendered.includes('750.000'));
  assert.ok(rendered.includes('Telat=2 hari'));
  assert.ok(rendered.includes('Merchant=G Kost DANA'));

  // 6 new group templates
  const ids = new Set(GROUP_SHORTCUT_TEMPLATES.map((t) => t.id));
  for (const id of ['info_denda', 'info_login_wa', 'info_akses_keluar', 'rekap_denda', 'rekap_mgm', 'rekap_akun_keluar']) {
    assert.ok(ids.has(id), `GROUP_SHORTCUT_TEMPLATES missing ${id}`);
  }
  const rekapMgm = GROUP_SHORTCUT_TEMPLATES.find((t) => t.id === 'rekap_mgm')!;
  const mgmOut = rekapMgm.build({
    mgmClaims: [
      {
        id: 'MGM-1',
        createdAt: '2026-12-20',
        orderInvoiceId: 'INV-1',
        newRoom: 5,
        newTenantName: 'Budi',
        referrerRoom: 2,
        referrerName: 'Aini',
        referrerPhone: '081234',
        rewardAmount: 50000,
        status: 'PENDING',
      },
    ],
  });
  assert.ok(mgmOut.includes('Kamar 02') && mgmOut.includes('50.000'));

  // 4 new personal room WA builders
  assert.ok(buildLateFeeWaMessage(lateRoom, 'Aini', { paymentGraceDays: 7 }).includes('Denda Keterlambatan'));
  assert.ok(buildRoomTransferWaMessage(lateRoom, 'Aini', undefined, 1).includes('Kamar 01'));
  assert.ok(buildPostCheckoutAccessWaMessage(lateRoom, 'Aini', undefined, '2026-12-01').includes('1 Jan 2027'));
  assert.ok(buildTenantLoginGuideWaMessage(lateRoom, 'Aini').includes('kode OTP'));

  const root = path.resolve(__dirname, '..');
  assert.ok(!fs.readFileSync(path.join(root, 'release-notes.json'), 'utf8').includes('\u2014'));
  assert.ok(fs.readFileSync(path.join(root, 'src/app/templates.tsx'), 'utf8').includes('buildLateFeeWaMessage'));
});

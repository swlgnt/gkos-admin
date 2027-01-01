import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { Badge, Btn, C, Card, Chips, Empty, Field, H1, H2, KeyVal, Label, P, Row, Screen, SwitchRow } from '../../components/ui';
import { billingOf, docStateOf, graceLabel, sortedRooms, statusTone } from '../../lib/derive';
import { useApp } from '../../lib/store';
import { calcBilling, calcLateFee, normalizeRoomLateFeeConfig } from '../../shared/billing';
import { computeRoomFinanceReconciliation } from '../../shared/depositLedger';
import { addMonthsIso, fmtDate, formatRp, padRoom, resolveDatePrecision, todayWibIso, waToNumberUrl } from '../../shared/format';
import type { LateFeeInput, LateFeeMode, LateFeeRateKind, RoomRecord, RoomStatus } from '../../shared/types';
import { buildAdminTenantWaMessage } from '../../shared/waTemplates';

type Mode = 'view' | 'edit' | 'transfer' | 'checkout';

function num(v: string): number {
  return Math.max(0, Math.round(Number(String(v).replace(/[^\d]/g, '')) || 0));
}

export default function RoomDetail() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const { account, act } = useApp();
  const [mode, setMode] = useState<Mode>('view');
  const [busy, setBusy] = useState('');
  const [includePdf, setIncludePdf] = useState(true);
  const [includeQris, setIncludeQris] = useState(Boolean(account?.settings?.qris?.includeInWa ?? true));
  const [lateMode, setLateMode] = useState<LateFeeMode>('auto');
  const [lateRateKind, setLateRateKind] = useState<LateFeeRateKind>('continue');
  const [lateDaysText, setLateDaysText] = useState('1');
  const [lateDailyRateText, setLateDailyRateText] = useState('25000');
  const [lateNote, setLateNote] = useState('');
  const r = (account?.rooms || []).find((x) => String(x.number) === String(number));
  const continueDefaultRate = Number(account?.settings?.lateFeeContinuePerDay ?? 25000);
  const lateCfgJson = JSON.stringify(r?.lateFeeConfig || null);

  useEffect(() => {
    const cfg = r?.lateFeeConfig;
    if (!cfg) {
      setLateMode('auto');
      setLateRateKind(r?.willLeave ? 'leave' : 'continue');
      setLateDaysText('1');
      setLateDailyRateText(String(continueDefaultRate));
      setLateNote('');
      return;
    }
    setLateMode(cfg.mode);
    setLateRateKind(cfg.rateKind || (r?.willLeave ? 'leave' : 'continue'));
    setLateDaysText(String(cfg.days ?? 1));
    setLateDailyRateText(String(cfg.dailyRate ?? continueDefaultRate));
    setLateNote(cfg.note || '');
  }, [r?.number, r?.version, r?.willLeave, lateCfgJson, continueDefaultRate]);

  if (!r) {
    return (
      <Screen>
        <Empty text="Kamar tidak ditemukan." />
      </Screen>
    );
  }

  const run = async (key: string, label: string, fn: string, ...args: unknown[]) => {
    setBusy(key);
    const ok = await act(label, fn, ...args);
    setBusy('');
    return ok;
  };

  if (mode === 'edit') return <EditRoom r={r} onDone={() => setMode('view')} />;
  if (mode === 'transfer') return <TransferRoom r={r} onDone={() => setMode('view')} />;
  if (mode === 'checkout') return <Checkout r={r} onDone={() => setMode('view')} />;

  const b = billingOf(r);
  const ds = docStateOf(r, account);
  const g = graceLabel(r, account);
  const waMode: 'invoice' | 'renewal' = ds.isPaid ? 'renewal' : 'invoice';
  const tenant = r.name || 'Penghuni';
  const qrisReady = Boolean(
    account?.settings?.qris?.enabled && account?.settings?.qris?.staticPayload?.trim()
  );
  const graceDays = Number(account?.settings?.paymentGraceDays ?? 7);
  const continueRate = Number(account?.settings?.lateFeeContinuePerDay ?? 25000);
  const leaveRate = Number(account?.settings?.lateFeeLeavePerDay ?? 50000);
  const lateFeeInput: LateFeeInput = {
    mode: lateMode,
    rateKind: lateRateKind,
    days: num(lateDaysText),
    ...(lateRateKind === 'custom' ? { dailyRate: num(lateDailyRateText), customAmount: 0 } : {}),
    note: lateNote.trim(),
  };
  const lateFee = calcLateFee(r, {
    input: lateFeeInput,
    graceDays,
    continuePerDay: continueRate,
    leavePerDay: leaveRate,
  });
  const basePayAmt = waMode === 'renewal' ? ds.renewalBilling.netTotal : b.remaining;
  const finalPayAmt = (lateFee.isOverstayOnly ? 0 : basePayAmt) + lateFee.amount;

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H1>Kamar {padRoom(r.number)}</H1>
          <Badge text={r.status} tone={statusTone(r.status)} />
        </Row>
        {g ? <Badge text={g.text} tone={g.tone} /> : null}
        <KeyVal k="Penghuni" v={r.name || '-'} />
        <KeyVal k="WhatsApp" v={r.phone || '-'} />
        <KeyVal k="Email" v={r.email || '-'} />
        <KeyVal k="Harga" v={`${formatRp(r.price)}/bln`} />
        {Number(r.customDiscount || 0) > 0 ? (
          <KeyVal k="Diskon khusus" v={`${formatRp(Number(r.customDiscount))}${r.customDiscountNote ? ` (${r.customDiscountNote})` : ''}`} />
        ) : null}
        {Number(r.nextRenewalDiscount || 0) > 0 ? (
          <KeyVal
            k="Bonus MGM bulan depan"
            v={`-${formatRp(Number(r.nextRenewalDiscount))}${r.nextRenewalDiscountNote ? ` (${r.nextRenewalDiscountNote})` : ''}`}
          />
        ) : null}
        {Number(r.depositBalance || 0) > 0 ? (
          <KeyVal k="Saldo deposit sewa" v={formatRp(Number(r.depositBalance))} />
        ) : null}
        {r.sale ? <Badge text={`Promo aktif: ${r.sale.label || 'Sale'}`} tone="amber" /> : null}
        {r.status !== 'Kosong' ? (
          <>
            <KeyVal k="Periode" v={`${fmtDate(r.start, resolveDatePrecision(r.status))} s.d. ${fmtDate(r.end, resolveDatePrecision(r.status))} (${r.months} bln)`} />
            <KeyVal k="Total tagihan" v={formatRp(b.netTotal)} />
            <KeyVal k="Sudah dibayar" v={formatRp(b.paid)} />
            <KeyVal k="Sisa" v={formatRp(b.remaining)} />
            {ds.maxPayDate ? <KeyVal k="Batas bayar maksimal" v={ds.maxPayDate} /> : null}
          </>
        ) : null}
      </Card>

      {r.pendingPlanMonths ? (
        <Card style={{ borderColor: C.sky }}>
          <P bold>Penghuni minta ganti paket ke {r.pendingPlanMonths} bulan</P>
          <Row>
            <Btn
              style={{ flex: 1 }}
              small
              title="Setujui"
              busy={busy === 'plan-ok'}
              onPress={() => run('plan-ok', 'Permintaan paket disetujui.', 'reviewPlanChange', r.number, true)}
            />
            <Btn
              style={{ flex: 1 }}
              small
              tone="quiet"
              title="Tolak"
              busy={busy === 'plan-no'}
              onPress={() => run('plan-no', 'Permintaan paket ditolak.', 'reviewPlanChange', r.number, false)}
            />
          </Row>
        </Card>
      ) : null}

      {r.status !== 'Kosong' ? (
        <>
          <H2>Tagihan & pengingat</H2>
          <Card style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P bold>Rincian denda keterlambatan</P>
              <P muted size={11}>
                Mulai hr ke-{graceDays + 1} · {r.willLeave ? 'Keluar' : 'Lanjut'}
              </P>
            </Row>
            <Chips<LateFeeMode>
              value={lateMode}
              onChange={(m) => {
                setLateMode(m);
                if (m === 'manual') {
                  setLateRateKind(r.willLeave ? 'leave' : 'continue');
                  setLateDaysText(String(lateFee.chargeableDays > 0 ? lateFee.chargeableDays : 1));
                }
              }}
              options={[
                { value: 'auto', label: 'Otomatis' },
                { value: 'manual', label: 'Manual' },
                { value: 'none', label: 'Tanpa denda' },
              ]}
            />
            {lateMode === 'manual' ? (
              <>
                <Chips<LateFeeRateKind>
                  value={lateRateKind}
                  onChange={(kind) => {
                    setLateRateKind(kind);
                    if (kind === 'custom' && num(lateDailyRateText) === 0) {
                      setLateDailyRateText(String(continueRate));
                    }
                  }}
                  options={[
                    { value: 'continue', label: `Lanjut ${formatRp(continueRate)}` },
                    { value: 'leave', label: `Berhenti ${formatRp(leaveRate)}` },
                    { value: 'custom', label: 'Bebas / Hari' },
                  ]}
                />
                {lateRateKind === 'custom' ? (
                  <>
                    <Field
                      label="Nominal denda / hari (Rp)"
                      value={lateDailyRateText}
                      onChangeText={setLateDailyRateText}
                      keyboardType="number-pad"
                      placeholder="Contoh: 25000"
                    />
                    <Field
                      label="Jumlah hari denda"
                      value={lateDaysText}
                      onChangeText={setLateDaysText}
                      keyboardType="number-pad"
                    />
                  </>
                ) : (
                  <Field
                    label="Jumlah hari denda"
                    value={lateDaysText}
                    onChangeText={setLateDaysText}
                    keyboardType="number-pad"
                  />
                )}
                <Field
                  label="Catatan denda (opsional)"
                  value={lateNote}
                  onChangeText={setLateNote}
                  placeholder="Misal: Keterlambatan pembayaran"
                />
              </>
            ) : null}
            {!lateFee.isOverstayOnly ? <KeyVal k="Tagihan pokok" v={formatRp(basePayAmt)} /> : null}
            <KeyVal
              k={lateFee.amount > 0 ? lateFee.label : 'Denda keterlambatan'}
              v={lateFee.amount > 0 ? `+${formatRp(lateFee.amount)}` : formatRp(0)}
            />
            <KeyVal
              k={lateFee.isOverstayOnly ? 'Total overstay / denda' : 'Total akhir invoice'}
              v={formatRp(finalPayAmt)}
            />
            <Btn
              small
              tone="quiet"
              icon="save-outline"
              title="Simpan denda ke kamar"
              busy={busy === 'save-fee'}
              onPress={() =>
                run('save-fee', `Denda Kamar ${padRoom(r.number)} disimpan & disinkronkan.`, 'saveRoom', {
                  ...r,
                  lateFeeConfig: normalizeRoomLateFeeConfig(lateFeeInput) || { mode: 'auto' },
                  adjustLatestFinance: false,
                  recordFinance: false,
                  number: r.number,
                  version: r.version,
                })
              }
            />
          </Card>

          <Card style={{ gap: 2 }}>
            <SwitchRow label="Sertakan tautan PDF saat kirim WA Bot" value={includePdf} onChange={setIncludePdf} />
            {qrisReady ? (
              <SwitchRow label="Lampirkan QRIS DANA Dinamis saat kirim WA Bot" value={includeQris} onChange={setIncludeQris} />
            ) : null}
          </Card>
          <Row>
            {r.phone ? (
              <Btn
                style={{ flex: 1 }}
                icon="logo-whatsapp"
                title="WA dari HP"
                onPress={() =>
                  Linking.openURL(
                    waToNumberUrl(
                      r.phone,
                      buildAdminTenantWaMessage(r, tenant, 'auto', account?.settings, '', undefined, true, false, lateFee)
                    )
                  )
                }
              />
            ) : null}
            <Btn
              style={{ flex: 1 }}
              tone="quiet"
              icon="paper-plane-outline"
              title={includePdf ? 'WA Bot + PDF' : 'WA Bot'}
              busy={busy === 'bot'}
              onPress={() =>
                run(
                  'bot',
                  `Pesan ${lateFee.isOverstayOnly ? 'overstay / denda' : waMode === 'renewal' ? 'perpanjangan' : 'tagihan'} terkirim lewat WA Bot.`,
                  'sendRoomWaBotReminder',
                  r.number,
                  waMode,
                  '',
                  r.months,
                  includePdf,
                  qrisReady ? includeQris : false,
                  lateFeeInput
                )
              }
            />
          </Row>
          <Row>
            <Btn
              style={{ flex: 1 }}
              tone="quiet"
              icon="mail-outline"
              title="Kirim email invoice"
              busy={busy === 'mail'}
              onPress={() =>
                run('mail', 'Email invoice terkirim.', 'sendRoomInvoice', r.number, waMode, '', r.months, lateFeeInput)
              }
            />
            {r.phone ? <Btn style={{ flex: 1 }} tone="quiet" icon="call-outline" title="Telepon" onPress={() => Linking.openURL(`tel:${r.phone.replace(/[^\d+]/g, '')}`)} /> : null}
          </Row>
          <Btn
            tone="quiet"
            icon="wallet-outline"
            title="Catat pembayaran masuk"
            onPress={() =>
              router.push({
                pathname: '/finance-new',
                params: {
                  type: 'Pemasukan',
                  category: b.remaining > 0 ? (b.paid > 0 ? 'Pelunasan DP' : 'Sewa kamar') : r.willLeave ? 'Sewa kamar' : 'Perpanjangan',
                  room: String(r.number),
                  party: r.name || r.email || '',
                  amount: String(b.remaining || (r.willLeave ? '' : ds.renewalBilling.netTotal) || ''),
                  syncRoom: '1',
                },
              })
            }
          />
          <Btn
            tone="quiet"
            icon="save-outline"
            title={Number(r.depositBalance || 0) > 0 ? `Deposit sewa (${formatRp(Number(r.depositBalance))})` : 'Catat deposit sewa berikutnya'}
            onPress={() => router.push({ pathname: '/deposits', params: { room: String(r.number) } })}
          />
        </>
      ) : null}

      {r.status !== 'Kosong' ? (
        <Btn tone="quiet" icon="chatbox-ellipses-outline" title="Template WA kamar ini" onPress={() => router.push({ pathname: '/templates', params: { room: String(r.number) } })} />
      ) : null}

      <H2>Ubah data</H2>
      <Btn tone="quiet" icon="create-outline" title="Ubah data kamar" onPress={() => setMode('edit')} />
      <Btn
        tone="quiet"
        icon="pricetag-outline"
        title="Atur harga & diskon kamar ini"
        onPress={() => router.push({ pathname: '/room-pricing', params: { tab: 'sale', room: String(r.number) } })}
      />
      {r.status !== 'Kosong' ? (
        <Btn tone="quiet" icon="swap-horizontal-outline" title="Pindah kamar" onPress={() => setMode('transfer')} />
      ) : null}
      {r.status !== 'Kosong' ? <Btn tone="danger" icon="exit-outline" title="Penghuni keluar (kosongkan kamar)" onPress={() => setMode('checkout')} /> : null}
      <Btn tone="quiet" icon="construct-outline" title="Lapor perbaikan kamar ini" onPress={() => router.push({ pathname: '/repair/[id]', params: { id: 'baru', room: String(r.number) } })} />
    </Screen>
  );
}

function EditRoom({ r, onDone }: { r: RoomRecord; onDone: () => void }) {
  const { account, act } = useApp();
  const [busy, setBusy] = useState(false);
  const graceDays = Number(account?.settings?.paymentGraceDays ?? 7);
  const continueRate = Number(account?.settings?.lateFeeContinuePerDay ?? 25000);
  const leaveRate = Number(account?.settings?.lateFeeLeavePerDay ?? 50000);
  const initCfg = r.lateFeeConfig;
  const [f, setF] = useState({
    status: r.status as RoomStatus,
    name: r.name || '',
    phone: r.phone || '',
    email: r.email || '',
    start: r.start || todayWibIso(),
    months: String(r.months || 1),
    price: String(r.price || 0),
    deposit: String(r.deposit || 0),
    customDiscount: String(r.customDiscount || 0),
    customDiscountNote: r.customDiscountNote || '',
    willLeave: Boolean(r.willLeave),
    recordFinance: false,
    lateMode: (initCfg?.mode || 'auto') as LateFeeMode,
    lateRateKind: (initCfg?.rateKind || (r.willLeave ? 'leave' : 'continue')) as LateFeeRateKind,
    lateDays: String(initCfg?.days ?? 1),
    lateDailyRate: String(initCfg?.dailyRate ?? continueRate),
    lateNote: initCfg?.note || '',
  });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const previewMonths = Math.max(1, Math.min(24, num(f.months) || 1));
  const previewStart = f.start.trim();
  const previewEnd = previewStart ? addMonthsIso(previewStart, previewMonths) : '';
  const previewBill = calcBilling(
    r.number,
    num(f.price),
    previewMonths,
    num(f.deposit),
    f.status,
    num(f.customDiscount),
    f.customDiscountNote
  );
  const reconcile = computeRoomFinanceReconciliation({
    finances: account?.finances || [],
    roomNumber: r.number,
    periodStart: previewStart,
    periodEnd: previewEnd,
    currentDeposit: num(f.deposit),
    netTotal: previewBill.netTotal,
    graceDays,
  });
  const editLateFeeInput: LateFeeInput = {
    mode: f.lateMode,
    rateKind: f.lateRateKind,
    days: num(f.lateDays),
    ...(f.lateRateKind === 'custom' ? { dailyRate: num(f.lateDailyRate), customAmount: 0 } : {}),
    note: f.lateNote.trim(),
  };
  const editPreviewRoom: RoomRecord = {
    ...r,
    price: num(f.price),
    status: f.status,
    start: previewStart,
    months: previewMonths,
    end: previewEnd,
    deposit: num(f.deposit),
    willLeave: f.willLeave,
    customDiscount: num(f.customDiscount),
    customDiscountNote: f.customDiscountNote,
  };
  const editLateFeeSummary = calcLateFee(editPreviewRoom, {
    input: editLateFeeInput,
    graceDays,
    continuePerDay: continueRate,
    leavePerDay: leaveRate,
  });

  const save = async () => {
    setBusy(true);
    const ok = await act(`Kamar ${padRoom(r.number)} disimpan.`, 'saveRoom', {
      ...r,
      adjustLatestFinance: false,
      financeMethod: 'Transfer',
      financeAccount: 'Bank BRI',
      status: f.status,
      precision: resolveDatePrecision(f.status),
      name: f.name.trim(),
      phone: f.phone.trim(),
      email: f.email.trim().toLowerCase(),
      start: previewStart,
      months: previewMonths,
      end: f.status === 'Kosong' ? '' : previewEnd,
      due: f.status === 'Kosong' ? '' : previewEnd,
      cycle: f.status === 'Kosong' ? 1 : previewMonths,
      price: num(f.price),
      deposit: num(f.deposit),
      customDiscount: num(f.customDiscount),
      customDiscountNote: f.customDiscountNote.trim(),
      willLeave: f.willLeave,
      recordFinance: f.recordFinance,
      lateFeeConfig: f.status === 'Kosong' ? { mode: 'auto' } : (normalizeRoomLateFeeConfig(editLateFeeInput) || { mode: 'auto' }),
      number: r.number,
      version: r.version,
    });
    setBusy(false);
    if (ok) onDone();
  };

  return (
    <Screen>
      <H1>Ubah Kamar {padRoom(r.number)}</H1>
      <Chips<RoomStatus>
        value={f.status}
        onChange={(status) => set({ status })}
        options={[
          { value: 'Kosong', label: 'Kosong' },
          { value: 'Dipesan', label: 'Dipesan' },
          { value: 'Terisi', label: 'Terisi' },
        ]}
      />
      {f.status !== 'Kosong' ? (
        <>
          <Field label="Nama penghuni" value={f.name} onChangeText={(name) => set({ name })} />
          <Field label="No. WhatsApp" value={f.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" />
          <Field label="Email" value={f.email} onChangeText={(email) => set({ email })} autoCapitalize="none" keyboardType="email-address" />
          <Field label="Tanggal masuk (YYYY-MM-DD)" value={f.start} onChangeText={(start) => set({ start })} />
          {r.status !== 'Kosong' && r.end ? (
            <Card style={{ gap: 6 }}>
              <P muted size={12}>
                Lanjut sewa mengikuti tanggal habis bulan sebelumnya ({fmtDate(r.end, 'Pasti')}), bukan tanggal pembayaran.
              </P>
              <Btn
                small
                tone="quiet"
                title={`Perpanjang dari tgl selesai (${fmtDate(r.end, 'Pasti')})`}
                onPress={() =>
                  set({
                    status: 'Terisi',
                    start: r.end,
                    deposit: '0',
                    willLeave: false,
                    lateMode: 'auto',
                  })
                }
              />
            </Card>
          ) : null}
          <Field label="Lama sewa (bulan)" value={f.months} onChangeText={(months) => set({ months })} keyboardType="number-pad" />
          <Card style={{ gap: 4 }}>
            <KeyVal
              k="Selesai (otomatis)"
              v={previewEnd ? `${fmtDate(previewEnd, resolveDatePrecision(f.status))} (${previewMonths} bln)` : '-'}
            />
            <KeyVal k="Total tagihan" v={formatRp(previewBill.netTotal)} />
            <KeyVal k="Sisa tagihan" v={`${formatRp(previewBill.remaining)} (${previewBill.paidStatus})`} />
          </Card>
          <Field label="Sudah dibayar (Rp)" value={f.deposit} onChangeText={(deposit) => set({ deposit })} keyboardType="number-pad" />
          {reconcile.showBanner ? (
            <Card style={{ gap: 8 }}>
              <P size={12}>
                Di Keuangan periode ini tercatat pembayaran Kamar {padRoom(r.number)} sebesar{' '}
                {formatRp(reconcile.matchedTotal)} (Sudah dibayar saat ini {formatRp(num(f.deposit))}).
                {reconcile.excessAmount > 0
                  ? ` Kelebihan ${formatRp(reconcile.excessAmount)} (denda/lainnya) tidak ditambahkan ke sewa pokok.`
                  : ''}
              </P>
              <Btn
                small
                title={`Terapkan ${formatRp(reconcile.suggestedDeposit)} (Tanpa Dobel Keuangan)`}
                onPress={() => set({ deposit: String(reconcile.suggestedDeposit), recordFinance: false })}
              />
            </Card>
          ) : null}
          <Field label="Diskon khusus (Rp)" value={f.customDiscount} onChangeText={(customDiscount) => set({ customDiscount })} keyboardType="number-pad" />
          {num(f.customDiscount) > 0 ? (
            <Field label="Keterangan diskon" value={f.customDiscountNote} onChangeText={(customDiscountNote) => set({ customDiscountNote })} />
          ) : null}
          <SwitchRow label="Penghuni akan keluar di akhir periode" value={f.willLeave} onChange={(willLeave) => set({ willLeave })} />
          <SwitchRow label="Catat pembayaran baru ini ke Keuangan" value={f.recordFinance} onChange={(recordFinance) => set({ recordFinance })} />
          <Card style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P bold>Pengaturan denda keterlambatan</P>
              <P muted size={11}>{f.willLeave ? 'Mulai hr ke-1 (keluar)' : `Mulai hr ke-${graceDays + 1}`}</P>
            </Row>
            <Chips<LateFeeMode>
              value={f.lateMode}
              onChange={(lateMode) =>
                set({
                  lateMode,
                  lateDays: f.lateDays || String(editLateFeeSummary.chargeableDays > 0 ? editLateFeeSummary.chargeableDays : 1),
                })
              }
              options={[
                { value: 'auto', label: 'Otomatis' },
                { value: 'manual', label: 'Manual' },
                { value: 'none', label: 'Tanpa denda' },
              ]}
            />
            {f.lateMode === 'manual' ? (
              <>
                <Chips<LateFeeRateKind>
                  value={f.lateRateKind}
                  onChange={(lateRateKind) =>
                    set({
                      lateRateKind,
                      ...(lateRateKind === 'custom' && num(f.lateDailyRate) === 0
                        ? { lateDailyRate: String(continueRate) }
                        : {}),
                    })
                  }
                  options={[
                    { value: 'continue', label: `Lanjut ${formatRp(continueRate)}` },
                    { value: 'leave', label: `Berhenti ${formatRp(leaveRate)}` },
                    { value: 'custom', label: 'Bebas / Hari' },
                  ]}
                />
                {f.lateRateKind === 'custom' ? (
                  <Field
                    label="Nominal denda / hari (Rp)"
                    value={f.lateDailyRate}
                    onChangeText={(lateDailyRate) => set({ lateDailyRate })}
                    keyboardType="number-pad"
                  />
                ) : null}
                <Field
                  label="Jumlah hari denda"
                  value={f.lateDays}
                  onChangeText={(lateDays) => set({ lateDays })}
                  keyboardType="number-pad"
                />
                <Field
                  label="Catatan denda (opsional)"
                  value={f.lateNote}
                  onChangeText={(lateNote) => set({ lateNote })}
                  placeholder="Misal: Keterlambatan pembayaran"
                />
              </>
            ) : null}
            <KeyVal
              k={editLateFeeSummary.amount > 0 ? editLateFeeSummary.label : 'Denda keterlambatan'}
              v={editLateFeeSummary.amount > 0 ? `+${formatRp(editLateFeeSummary.amount)}` : formatRp(0)}
            />
          </Card>
        </>
      ) : null}
      <Field label="Harga per bulan (Rp)" value={f.price} onChangeText={(price) => set({ price })} keyboardType="number-pad" />
      <Btn title="Simpan" onPress={save} busy={busy} />
      <Btn tone="quiet" title="Batal" onPress={onDone} />
    </Screen>
  );
}

function TransferRoom({ r, onDone }: { r: RoomRecord; onDone: () => void }) {
  const { account, act } = useApp();
  const emptyRooms = sortedRooms(account).filter((x) => x.status === 'Kosong' && x.number !== r.number);
  const [targetNo, setTargetNo] = useState<string>(emptyRooms[0] ? String(emptyRooms[0].number) : '');
  const [priceMode, setPriceMode] = useState<'target' | 'keep'>('target');
  const [reason, setReason] = useState('');
  const [sendWa, setSendWa] = useState(true);
  const [busy, setBusy] = useState(false);

  const targetObj = emptyRooms.find((x) => String(x.number) === targetNo) || emptyRooms[0];
  const nextPrice = targetObj
    ? priceMode === 'keep'
      ? r.price
      : targetObj.price
    : r.price;
  const preview = calcBilling(
    targetObj?.number || r.number,
    nextPrice,
    r.months || 1,
    r.deposit || 0,
    r.status,
    r.customDiscount || 0,
    r.customDiscountNote || ''
  );

  const submit = () => {
    if (!targetObj) return;
    Alert.alert(
      'Konfirmasi pindah kamar?',
      `${r.name || 'Penghuni'} (${r.status})\nKamar ${padRoom(r.number)} -> Kamar ${padRoom(targetObj.number)}\nTarif baru: ${formatRp(nextPrice)}/bln\nSisa tagihan: ${formatRp(preview.remaining)}`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, pindahkan',
          onPress: async () => {
            setBusy(true);
            const ok = await act(
              `Berhasil pindah ke Kamar ${padRoom(targetObj.number)}.`,
              'transferRoom',
              r.number,
              targetObj.number,
              { priceMode, reason: reason.trim(), sendWa }
            );
            setBusy(false);
            if (ok) {
              router.replace(`/room/${targetObj.number}`);
            }
          },
        },
      ]
    );
  };

  return (
    <Screen>
      <H1>Pindah kamar</H1>
      <P muted>
        Kamar {padRoom(r.number)} ({r.status}) · {r.name || r.email || 'Penghuni'}
      </P>

      {emptyRooms.length === 0 ? (
        <Empty icon="bed-outline" text="Belum ada kamar berstatus Kosong untuk tujuan pindah." />
      ) : (
        <>
          <Label>Pilih kamar tujuan (Kosong)</Label>
          <Chips
            scroll
            value={String(targetObj?.number || '')}
            onChange={setTargetNo}
            options={emptyRooms.map((t) => ({
              value: String(t.number),
              label: `K${padRoom(t.number)} · ${t.number <= 7 ? 'AC' : 'Non-AC'} · ${formatRp(t.price)}`,
            }))}
          />

          <Label>Penyesuaian tarif sewa</Label>
          <Chips<'target' | 'keep'>
            value={priceMode}
            onChange={setPriceMode}
            options={[
              { value: 'target', label: `Tarif tujuan (${targetObj ? formatRp(targetObj.price) : '-'})` },
              { value: 'keep', label: `Tarif lama (${formatRp(r.price)})` },
            ]}
          />

          <Card>
            <KeyVal k="Asal ke tujuan" v={`K${padRoom(r.number)} -> K${targetObj ? padRoom(targetObj.number) : '--'}`} />
            <KeyVal k="Status" v={r.status} />
            <KeyVal k="Tarif baru" v={`${formatRp(nextPrice)}/bln`} />
            <KeyVal k={`Total tagihan (${r.months || 1} bln)`} v={formatRp(preview.netTotal)} />
            <KeyVal k="Sudah dibayar / DP" v={formatRp(preview.paid)} />
            <KeyVal k="Sisa tagihan" v={formatRp(preview.remaining)} strong />
          </Card>

          <Field
            label="Catatan / alasan pindah (opsional)"
            value={reason}
            onChangeText={setReason}
            placeholder="Contoh: Pindah ke kamar AC lantai 1"
          />
          <SwitchRow label="Kirim info pindah kamar via WA Bot" value={sendWa} onChange={setSendWa} />
          <Btn icon="swap-horizontal-outline" title="Konfirmasi pindah kamar" onPress={submit} busy={busy} />
        </>
      )}
      <Btn tone="quiet" title="Batal" onPress={onDone} />
    </Screen>
  );
}

function Checkout({ r, onDone }: { r: RoomRecord; onDone: () => void }) {
  const { act } = useApp();
  const [busy, setBusy] = useState(false);
  const [exitDate, setExitDate] = useState(todayWibIso());
  const [reason, setReason] = useState('');
  const [farewell, setFarewell] = useState(true);

  const submit = () =>
    Alert.alert('Kosongkan kamar?', `Kamar ${padRoom(r.number)} · ${r.name || '-'} keluar per ${exitDate}.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Ya, kosongkan',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const ok = await act(`Kamar ${padRoom(r.number)} dikosongkan.`, 'checkoutRoom', r.number, {
            exitDate: exitDate.trim(),
            reason: reason.trim(),
            sendFarewellWa: farewell,
          });
          setBusy(false);
          if (ok) onDone();
        },
      },
    ]);

  return (
    <Screen>
      <H1>Penghuni keluar</H1>
      <P muted>
        Kamar {padRoom(r.number)} · {r.name || '-'}
      </P>
      <Field label="Tanggal keluar (YYYY-MM-DD)" value={exitDate} onChangeText={setExitDate} />
      <Field label="Alasan (opsional)" value={reason} onChangeText={setReason} multiline />
      <SwitchRow label="Kirim ucapan terima kasih lewat WA Bot" value={farewell} onChange={setFarewell} />
      <Btn tone="danger" title="Kosongkan kamar" onPress={submit} busy={busy} />
      <Btn tone="quiet" title="Batal" onPress={onDone} />
    </Screen>
  );
}

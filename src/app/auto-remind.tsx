import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Badge, Btn, Card, Field, H2, Label, P, Row, Screen, SwitchRow } from '../components/ui';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import { formatRp, padRoom } from '../shared/format';

const stages = [
  ['-7', 'H-7'], ['-3', 'H-3'], ['-1', 'H-1'], ['0', 'Hari H'], ['3', 'Tenggang +3'], ['7', 'Maks +7'],
];

type Draft = { wa: boolean; email: boolean; tg: boolean; hour: string; offsets: string[] };
type Target = { room: number; name: string; docKind: string; stageLabel: string; remaining: number; alreadySent?: boolean };
type Result = {
  todayIso: string; dryRun: boolean; totalMatched: number; targets: Target[];
  waSent?: number; emailSent?: number; tgSent?: boolean;
};

export default function AutoRemind() {
  const { account, act, call, refresh, toast } = useApp();
  const { colors } = useAppTheme();
  const settings = account?.settings;
  const active = Boolean(settings?.autoRemindActive ?? settings?.autoRemindEnabled);
  const saved: Draft = {
    wa: settings?.autoRemindWa !== false, email: settings?.autoRemindEmail !== false, tg: settings?.autoRemindTg !== false,
    hour: String(settings?.autoRemindHour ?? 9).padStart(2, '0'),
    offsets: (settings?.autoRemindOffsets || '-7,-3,0,3,7').split(',').map(v => v.trim()).filter(Boolean),
  };
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<'' | 'save' | 'toggle' | 'preview' | 'send'>('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const form = draft ?? saved;
  const hour = Number(form.hour);
  const validHour = /^\d{1,2}$/.test(form.hour) && hour >= 0 && hour <= 23;
  const dirty = form.wa !== saved.wa || form.email !== saved.email || form.tg !== saved.tg || !validHour ||
    hour !== Number(saved.hour) || [...form.offsets].sort().join() !== [...saved.offsets].sort().join();
  const canSave = validHour && form.offsets.length > 0 && (form.wa || form.email || form.tg);
  const disabled = Boolean(busy);

  function change(patch: Partial<Draft>) {
    if (disabled) return;
    setDraft({ ...form, ...patch });
    setResult(null);
    setError('');
  }

  async function save() {
    if (disabled || !canSave) return;
    setBusy('save');
    try {
      const ok = await act('Pengaturan pengingat disimpan.', 'saveSettings', {
        autoRemindWa: form.wa, autoRemindEmail: form.email, autoRemindTg: form.tg,
        autoRemindHour: hour, autoRemindOffsets: [...form.offsets].sort((a,b) => Number(a) - Number(b)).join(','),
      });
      if (ok) {
        const updated = await refresh(true);
        if (updated) setDraft(null);
        else toast('Tersimpan. Tarik layar untuk memperbarui status.', true);
        setResult(null);
      }
    } finally { setBusy(''); }
  }

  async function toggle() {
    if (disabled || dirty) return;
    setBusy('toggle');
    try {
      if (await act(active ? 'Pengingat dinonaktifkan.' : 'Pengingat diaktifkan.', 'toggleAutoBillingReminder', !active, hour)) {
        setResult(null);
        setDraft(null);
        await refresh(true);
      }
    } finally { setBusy(''); }
  }

  async function run(send: boolean) {
    if (disabled || dirty) return;
    setBusy(send ? 'send' : 'preview');
    setError('');
    setResult(null);
    try {
      const data = await call<Result>(send ? 'runAutoBillingRemindersNow' : 'previewAutoBillingReminders');
      if (!Array.isArray(data.targets)) {
        setError(send ? 'Server lama sudah memproses permintaan. Periksa log sebelum mengirim lagi.' : 'Perbarui server web untuk melihat daftar target.');
      } else setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat memproses pengingat.');
    } finally { setBusy(''); }
  }

  function confirmSend() {
    Alert.alert('Kirim pengingat sekarang?', 'Pengiriman manual juga mencakup tunggakan dalam atau lewat masa tenggang. Penghuni bisa menerima pesan lagi meski jadwal hari ini sudah berjalan.', [
      { text: 'Batal', style: 'cancel' }, { text: 'Kirim', onPress: () => run(true) },
    ]);
  }

  if (!settings) return <Screen onRefresh={() => refresh()}><P>Pengaturan belum tersedia. Tarik layar untuk memuat ulang.</P></Screen>;
  return (
    <Screen onRefresh={() => refresh()}>
      <H2>Pengingat pembayaran berikutnya</H2>
      <Card style={{ gap: 10 }}>
        <Row style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
          <Badge text={active ? 'Aktif' : 'Nonaktif'} tone={active ? 'green' : 'soft'} />
          <P bold>{saved.hour}:00 WIB</P>
        </Row>
        <Row style={{ gap: 6, flexWrap: 'wrap' }}>
          <Badge text={`WA ${saved.wa ? 'aktif' : 'mati'}`} tone={saved.wa ? 'green' : 'soft'} />
          <Badge text={`Email ${saved.email ? 'aktif' : 'mati'}`} tone={saved.email ? 'green' : 'soft'} />
          <Badge text={`Telegram ${saved.tg ? 'aktif' : 'mati'}`} tone={saved.tg ? 'green' : 'soft'} />
        </Row>
        <P muted size={13}>Jadwal ini juga berlaku di web admin. Server tetap menjalankannya saat aplikasi ditutup.</P>
      </Card>
      <H2>Saluran pengiriman</H2>
      <Card>
        <SwitchRow label="WhatsApp Fonnte + PDF 24 jam" value={form.wa} onChange={wa => change({ wa })} />
        <SwitchRow label="Email invoice otomatis" value={form.email} onChange={email => change({ email })} />
        <SwitchRow label="Rekap Telegram admin" value={form.tg} onChange={tg => change({ tg })} />
        {!form.wa && !form.email && !form.tg && <P>Pilih satu saluran atau matikan otomasi harian.</P>}
      </Card>
      <H2>Jadwal harian</H2>
      <Card style={{ gap: 12 }}>
        <Label>Tahap pengingat</Label>
        <P muted size={13}>Hari H adalah tanggal masuk untuk pelunasan atau akhir masa sewa untuk perpanjangan.</P>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          {stages.map(([value, label]) => {
            const selected = form.offsets.includes(value);
            return (
              <Pressable key={value} accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled }} disabled={disabled}
                onPress={() => change({ offsets: selected ? form.offsets.filter(v => v !== value) : [...form.offsets, value] })}
                style={{ minHeight: 44, minWidth: 64, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12,
                  borderWidth: 1, borderRadius: 10, borderColor: selected ? colors.accent : colors.line,
                  backgroundColor: selected ? colors.accentSoft : colors.surface }}>
                <P bold={selected} size={14}>{selected ? '✓ ' : ''}{label}</P>
              </Pressable>
            );
          })}
        </Row>
        {!form.offsets.length && <P>Pilih minimal satu tahap.</P>}
        <Field label="Jam kirim (WIB, 00 sampai 23)" keyboardType="number-pad" maxLength={2} editable={!disabled}
          value={form.hour} onChangeText={value => change({ hour: value.replace(/\D/g, '') })} />
        {!validHour && <P>Masukkan jam 00 sampai 23. Gunakan 00 untuk tengah malam.</P>}
        {dirty && <P muted size={13}>Simpan dulu agar simulasi dan pengiriman memakai perubahan ini.</P>}
        <Btn title="Simpan pengaturan" onPress={save} busy={busy === 'save'} disabled={!dirty || !canSave || disabled} />
        {dirty && <Btn title="Batalkan perubahan" tone="quiet" disabled={disabled} onPress={() => setDraft(null)} />}
        <Btn title={active ? 'Matikan otomasi harian' : 'Aktifkan otomasi harian'} tone="quiet" onPress={toggle}
          busy={busy === 'toggle'} disabled={disabled || dirty || (!active && !canSave)} />
      </Card>
      <H2>Pengiriman manual</H2>
      <Card style={{ gap: 12 }}>
        <P muted size={13}>Simulasi tidak mengirim pesan. Daftar manual juga mencakup tunggakan dalam atau lewat masa tenggang.</P>
        <Btn title="Cek target hari ini (simulasi)" tone="quiet" onPress={() => run(false)} disabled={disabled || dirty} busy={busy === 'preview'} />
        <Btn title="Jalankan pengingat sekarang" onPress={confirmSend} disabled={disabled || dirty || !canSave} busy={busy === 'send'} />
        {error ? <P>{error}</P> : null}
      </Card>
      {result && <Card style={{ gap: 10 }}>
        <P bold>{result.dryRun ? 'Simulasi' : 'Hasil pengiriman'} · {result.todayIso} · {result.totalMatched} kamar</P>
        {!result.dryRun && <P>WA: {result.waSent ?? 0} · Email: {result.emailSent ?? 0} · Telegram: {result.tgSent ? 'terkirim' : 'tidak terkirim'}</P>}
        {result.targets.some(t => t.alreadySent) && <Badge text="Jadwal harian sudah diproses hari ini" tone="amber" />}
        {!result.targets.length && <P muted>Tidak ada kamar yang perlu diingatkan hari ini.</P>}
        {result.targets.map(t => <View key={t.room} style={{ gap: 5, borderTopWidth: 1, borderColor: colors.line, paddingTop: 10 }}>
          <P bold>Kamar {padRoom(t.room)} · {t.name || 'Tanpa nama'}</P>
          <P>{t.docKind} · {formatRp(t.remaining)}</P>
          <P muted size={13}>{t.stageLabel}</P>
        </View>)}
      </Card>}
    </Screen>
  );
}

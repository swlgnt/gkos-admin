import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { Badge, Btn, Card, Chips, Empty, Field, H2, Label, P, Row, Screen, SwitchRow } from '../components/ui';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import { formatRp, padRoom, waToNumberUrl } from '../shared/format';
import type { MgmClaim, MgmDisplayPlacement, MgmRewardChoice } from '../shared/types';
import { buildMgmRewardWaMessage } from '../shared/waTemplates';

type MgmTab = 'claims' | 'settings';

function statusBadgeMeta(c: MgmClaim): { text: string; tone: 'amber' | 'green' | 'soft' } {
  if (c.status === 'PENDING') return { text: 'Menunggu', tone: 'amber' };
  if (c.status === 'APPLIED') {
    if (c.rewardChoice === 'electricity_token') return { text: 'Token dikirim', tone: 'green' };
    return { text: c.consumedInRenewal ? 'Potongan terpakai' : 'Potongan aktif', tone: 'green' };
  }
  return { text: 'Dibatalkan', tone: 'soft' };
}

export default function MgmScreen() {
  const { account, act, toast, refresh } = useApp();
  const { colors } = useAppTheme();
  const settings = account?.settings || {};
  const claims = account?.mgmClaims || [];
  const pendingCount = claims.filter((c) => c.status === 'PENDING').length;

  const [tab, setTab] = useState<MgmTab>('claims');
  const [busyId, setBusyId] = useState('');
  const [busySave, setBusySave] = useState(false);
  const [forms, setForms] = useState<Record<string, { choice: MgmRewardChoice; tokenCode: string }>>({});

  const [cfg, setCfg] = useState({
    mgmEnabled: Boolean(settings.mgmEnabled),
    mgmDisplayPlacement: (settings.mgmDisplayPlacement || 'both') as MgmDisplayPlacement,
    mgmRewardType: (settings.mgmRewardType === 'percent' ? 'percent' : 'fixed') as 'fixed' | 'percent',
    mgmRewardValue: String(settings.mgmRewardValue || 50000),
    mgmHeadline: settings.mgmHeadline || 'Program Member Get Member · Ajak Teman Dapat Bonus!',
    mgmDescription:
      settings.mgmDescription ||
      'Ajak teman kos di Griya Kost Putri (G Kost) dan dapatkan potongan sewa bulan depan atau token listrik PLN setelah pembayaran diverifikasi.',
  });
  const [cfgSynced, setCfgSynced] = useState(false);

  useEffect(() => {
    if (cfgSynced || !account?.settings) return;
    const s = account.settings;
    setCfg({
      mgmEnabled: Boolean(s.mgmEnabled),
      mgmDisplayPlacement: (s.mgmDisplayPlacement || 'both') as MgmDisplayPlacement,
      mgmRewardType: s.mgmRewardType === 'percent' ? 'percent' : 'fixed',
      mgmRewardValue: String(s.mgmRewardValue || 50000),
      mgmHeadline: s.mgmHeadline || 'Program Member Get Member · Ajak Teman Dapat Bonus!',
      mgmDescription:
        s.mgmDescription ||
        'Ajak teman kos di Griya Kost Putri (G Kost) dan dapatkan potongan sewa bulan depan atau token listrik PLN setelah pembayaran diverifikasi.',
    });
    setCfgSynced(true);
  }, [account?.settings, cfgSynced]);

  const handleSaveCfg = async () => {
    const val = Math.max(1, Math.round(Number(cfg.mgmRewardValue.replace(/[^\d]/g, '')) || 0));
    setBusySave(true);
    await act('Pengaturan Member Get Member disimpan.', 'saveSettings', {
      mgmEnabled: cfg.mgmEnabled,
      mgmDisplayPlacement: cfg.mgmDisplayPlacement,
      mgmRewardType: cfg.mgmRewardType,
      mgmRewardValue: val,
      mgmHeadline: cfg.mgmHeadline.trim(),
      mgmDescription: cfg.mgmDescription.trim(),
    });
    setBusySave(false);
  };

  const handleProcessClaim = async (c: MgmClaim, choice: MgmRewardChoice, tokenCode: string) => {
    if (choice === 'electricity_token') {
      const digits = tokenCode.replace(/[^\d]/g, '');
      if (digits.length < 8) {
        toast('Isi kode token listrik PLN minimal 8 digit terlebih dahulu.', true);
        return;
      }
    }
    setBusyId(c.id);
    const action = choice === 'electricity_token' ? 'apply_token' : 'apply_rent';
    const msg =
      choice === 'electricity_token'
        ? 'Token listrik PLN dikirim ke laman Kamar Saya penghuni.'
        : 'Potongan sewa bulan depan aktif & otomatis memotong perpanjangan.';
    await act(msg, 'applyMgmClaim', c.id, action, {
      rewardChoice: choice,
      tokenCode: choice === 'electricity_token' ? tokenCode.trim() : '',
    });
    setBusyId('');
  };

  const handleCancelClaim = (c: MgmClaim) => {
    Alert.alert('Batalkan klaim MGM?', `Klaim ${formatRp(c.rewardAmount)} untuk Kamar ${padRoom(c.referrerRoom)} (${c.referrerName}) akan dibatalkan.`, [
      { text: 'Kembali', style: 'cancel' },
      {
        text: 'Batalkan klaim',
        style: 'destructive',
        onPress: async () => {
          setBusyId(c.id);
          await act('Klaim Member Get Member dibatalkan.', 'applyMgmClaim', c.id, 'cancel');
          setBusyId('');
        },
      },
    ]);
  };

  return (
    <Screen onRefresh={() => refresh()}>
      <Chips<MgmTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'claims', label: `Klaim masuk (${pendingCount})` },
          { value: 'settings', label: 'Pengaturan program' },
        ]}
      />

      {tab === 'claims' ? (
        <>
          <H2>Daftar klaim ({claims.length})</H2>
          {claims.length === 0 ? (
            <Empty icon="gift-outline" text="Belum ada klaim Member Get Member." />
          ) : (
            claims.map((c) => {
              const badge = statusBadgeMeta(c);
              const isPending = c.status === 'PENDING';
              const form = forms[c.id] || {
                choice: (c.rewardChoice === 'electricity_token' ? 'electricity_token' : 'rent_discount') as MgmRewardChoice,
                tokenCode: c.tokenCode || '',
              };
              const busy = busyId === c.id;
              const waHref = c.referrerPhone
                ? waToNumberUrl(c.referrerPhone, buildMgmRewardWaMessage(c, settings))
                : '';

              return (
                <Card key={c.id} style={{ gap: 8 }}>
                  <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <P bold color={colors.accent} size={15}>
                      {formatRp(c.rewardAmount)} · Kamar {padRoom(c.referrerRoom)}
                    </P>
                    <Badge text={badge.text} tone={badge.tone} />
                  </Row>
                  <P size={13}>
                    Penghuni lama: <Text style={{ fontWeight: '700' }}>{c.referrerName}</Text> ({c.referrerPhone || '-'})
                  </P>
                  <P muted size={12}>
                    Pendaftar baru: Kamar {padRoom(c.newRoom)} · {c.newTenantName} ({c.orderInvoiceId})
                  </P>
                  <P size={12.5} bold>
                    Pilihan penghuni:{' '}
                    {c.rewardChoice === 'electricity_token'
                      ? `Token Listrik PLN${c.meterNumber ? ` (Meter: ${c.meterNumber})` : ''}`
                      : c.rewardChoice === 'rent_discount'
                        ? 'Potongan Sewa Bulan Depan'
                        : 'Belum dipilih penghuni'}
                  </P>

                  {isPending ? (
                    <View style={[ms.actionBox, { borderTopColor: colors.line }]}>
                      <Label>Pilih jenis hadiah yang disetujui</Label>
                      <Chips<MgmRewardChoice>
                        value={form.choice}
                        onChange={(choice) => setForms((p) => ({ ...p, [c.id]: { ...form, choice } }))}
                        options={[
                          { value: 'rent_discount', label: 'Potongan bulan depan' },
                          { value: 'electricity_token', label: 'Token listrik PLN' },
                        ]}
                      />
                      {form.choice === 'electricity_token' ? (
                        <Field
                          label="Kode Token PLN (min. 8 digit)"
                          value={form.tokenCode}
                          onChangeText={(tokenCode) => setForms((p) => ({ ...p, [c.id]: { ...form, tokenCode } }))}
                          placeholder="Contoh: 1234-5678-9012-3456-7890"
                        />
                      ) : null}
                      <Row style={{ gap: 8 }}>
                        <Btn
                          small
                          style={{ flex: 1.4 }}
                          title={form.choice === 'electricity_token' ? 'Kirim token' : 'Setujui potongan'}
                          busy={busy}
                          onPress={() => handleProcessClaim(c, form.choice, form.tokenCode)}
                        />
                        <Btn
                          small
                          tone="danger"
                          style={{ flex: 0.9 }}
                          title="Batalkan"
                          disabled={busy}
                          onPress={() => handleCancelClaim(c)}
                        />
                      </Row>
                    </View>
                  ) : null}

                  {c.status === 'APPLIED' ? (
                    <View style={[ms.actionBox, { borderTopColor: colors.line }]}>
                      {c.rewardChoice === 'electricity_token' && c.tokenCode ? (
                        <View style={[ms.tokenBox, { backgroundColor: colors.soft, borderColor: colors.line }]}>
                          <Text selectable style={[ms.tokenText, { color: colors.ink }]}>
                            {c.tokenCode}
                          </Text>
                          <Btn
                            small
                            tone="quiet"
                            icon="copy-outline"
                            title="Salin"
                            onPress={async () => {
                              await Clipboard.setStringAsync(c.tokenCode || '');
                              toast('Kode token PLN disalin.');
                            }}
                          />
                        </View>
                      ) : null}
                      {waHref ? (
                        <Btn
                          small
                          tone="quiet"
                          icon="logo-whatsapp"
                          title="Kirim notifikasi WA (wa.me)"
                          onPress={() => Linking.openURL(waHref)}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </Card>
              );
            })
          )}
        </>
      ) : (
        <>
          <H2>Pengaturan Member Get Member</H2>
          <Card style={{ gap: 12 }}>
            <SwitchRow
              label="Aktifkan & tampilkan program MGM"
              value={cfg.mgmEnabled}
              onChange={(mgmEnabled) => setCfg((p) => ({ ...p, mgmEnabled }))}
            />

            <Label>Lokasi tampil banner MGM</Label>
            <Chips<MgmDisplayPlacement>
              value={cfg.mgmDisplayPlacement}
              onChange={(mgmDisplayPlacement) => setCfg((p) => ({ ...p, mgmDisplayPlacement }))}
              options={[
                { value: 'both', label: 'Beranda & Kamar Saya' },
                { value: 'home', label: 'Beranda saja' },
                { value: 'tenant', label: 'Kamar Saya saja' },
              ]}
            />

            <Label>Jenis bonus</Label>
            <Chips<'fixed' | 'percent'>
              value={cfg.mgmRewardType}
              onChange={(mgmRewardType) => setCfg((p) => ({ ...p, mgmRewardType }))}
              options={[
                { value: 'fixed', label: 'Nominal Rp' },
                { value: 'percent', label: 'Persentase (%)' },
              ]}
            />
            <Field
              label={cfg.mgmRewardType === 'percent' ? 'Nilai bonus (%)' : 'Nilai bonus (Rp)'}
              value={cfg.mgmRewardValue}
              onChangeText={(v) => setCfg((p) => ({ ...p, mgmRewardValue: v.replace(/[^\d]/g, '') }))}
              keyboardType="number-pad"
            />
            <Field
              label="Judul promo"
              value={cfg.mgmHeadline}
              onChangeText={(mgmHeadline) => setCfg((p) => ({ ...p, mgmHeadline }))}
            />
            <Field
              label="Keterangan singkat"
              value={cfg.mgmDescription}
              onChangeText={(mgmDescription) => setCfg((p) => ({ ...p, mgmDescription }))}
              multiline
              style={{ minHeight: 96 }}
            />
            <Btn icon="save-outline" title="Simpan pengaturan MGM" onPress={handleSaveCfg} busy={busySave} />
          </Card>
        </>
      )}
    </Screen>
  );
}

const ms = StyleSheet.create({
  actionBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 8,
  },
  tokenBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tokenText: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
  },
});

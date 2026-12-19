import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking } from 'react-native';
import { Badge, Btn, Card, Empty, H1, KeyVal, P, Row, Screen, SwitchRow } from '../../components/ui';
import { orderTone } from '../../lib/derive';
import { useApp } from '../../lib/store';
import { isFromTenantApp, stripTenantAppTag } from '../../lib/tenantSource';
import { fmtWibShort, formatRp, orderStatusLabel, padRoom, waToNumberUrl } from '../../shared/format';
import { buildOrderWaReminderMessage } from '../../shared/waTemplates';

const PURPOSE: Record<string, string> = {
  BOOKING_BARU: 'Pesan kamar baru',
  PELUNASAN: 'Pelunasan',
  PERPANJANGAN: 'Perpanjangan',
};

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account, act } = useApp();
  const [busy, setBusy] = useState('');
  const [includeQris, setIncludeQris] = useState(Boolean(account?.settings?.qris?.includeInWa ?? true));
  const o = (account?.orders || []).find((x) => x.invoiceId === id);

  if (!o) {
    return (
      <Screen>
        <Empty text="Pesanan tidak ditemukan. Tarik ke bawah di daftar pesanan untuk memuat ulang." />
      </Screen>
    );
  }
  const pending = o.status === 'WAITING_TRANSFER' || o.status === 'WAITING_VERIFICATION';
  const fromTenantApp = isFromTenantApp(o.notes);
  const cleanNotes = stripTenantAppTag(o.notes);
  const qrisReady = Boolean(
    o.status === 'WAITING_TRANSFER' &&
      account?.settings?.qris?.enabled &&
      account?.settings?.qris?.staticPayload?.trim() &&
      Number(o.payAmount || 0) > 0
  );

  const run = async (key: string, label: string, fn: string, ...args: unknown[]) => {
    setBusy(key);
    const ok = await act(label, fn, ...args);
    setBusy('');
    return ok;
  };

  const confirmPay = () =>
    Alert.alert(
      'Konfirmasi pembayaran?',
      `${o.invoiceId}\nKamar ${padRoom(o.room)} · ${o.name}\nNominal ${formatRp(o.payAmount)} (${o.payType})`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, konfirmasi',
          onPress: async () => {
            if (await run('ok', `Pesanan ${o.invoiceId} dikonfirmasi.`, 'verifyOrderPayment', o.invoiceId, 'approve', '')) router.back();
          },
        },
      ]
    );

  const cancel = () =>
    Alert.alert('Batalkan pesanan ini?', `${o.invoiceId} · Kamar ${padRoom(o.room)}. Hold kamar dilepas.`, [
      { text: 'Kembali', style: 'cancel' },
      {
        text: 'Ya, batalkan',
        style: 'destructive',
        onPress: async () => {
          if (await run('cancel', `Pesanan ${o.invoiceId} dibatalkan.`, 'verifyOrderPayment', o.invoiceId, 'cancel', '')) router.back();
        },
      },
    ]);

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <Row style={{ gap: 6 }}>
            <Badge text={orderStatusLabel(o.status)} tone={orderTone(o.status)} />
            {fromTenantApp ? <Badge text="APK Penghuni" tone="sky" /> : null}
          </Row>
          <P muted size={12}>
            {o.invoiceId}
          </P>
        </Row>
        <H1>
          Kamar {padRoom(o.room)} · {o.name}
        </H1>
        <KeyVal k="Sumber" v={fromTenantApp ? 'APK Penghuni' : 'Web'} />
        <KeyVal k="Tujuan" v={PURPOSE[o.purpose] || o.purpose} />
        <KeyVal k="Paket" v={`${o.months} bulan (${o.payType})`} />
        <KeyVal k="Dibayar sekarang" v={formatRp(o.payAmount)} />
        <KeyVal k="Total tagihan" v={formatRp(o.totalAmount)} />
        <KeyVal k="Mulai" v={o.startDate || '-'} />
        <KeyVal k="Dibuat" v={fmtWibShort(o.createdAt)} />
        {pending ? <KeyVal k="Batas transfer" v={fmtWibShort(o.expiresAt)} /> : null}
        <KeyVal k="WhatsApp" v={o.phone || '-'} />
        <KeyVal k="Email" v={o.email || '-'} />
        {cleanNotes ? <P size={13}>Catatan: {cleanNotes}</P> : null}
      </Card>

      {o.proofUrl ? <Btn tone="quiet" icon="image-outline" title="Lihat foto bukti transfer" onPress={() => Linking.openURL(o.proofUrl as string)} /> : null}

      {pending ? (
        <>
          <Btn icon="checkmark-circle-outline" title="Konfirmasi bayar" onPress={confirmPay} busy={busy === 'ok'} />
          {qrisReady ? (
            <Card style={{ gap: 2 }}>
              <SwitchRow
                label="Lampirkan QRIS DANA Dinamis saat kirim WA Bot"
                value={includeQris}
                onChange={setIncludeQris}
              />
            </Card>
          ) : null}
          <Row>
            <Btn
              style={{ flex: 1 }}
              tone="quiet"
              icon="paper-plane-outline"
              title="WA Bot"
              busy={busy === 'bot'}
              onPress={() =>
                run(
                  'bot',
                  `Pengingat WA Bot untuk ${o.invoiceId} terkirim.`,
                  'sendOrderWaBotReminder',
                  o.invoiceId,
                  '',
                  qrisReady ? includeQris : false
                )
              }
            />
            {o.phone ? (
              <Btn
                style={{ flex: 1 }}
                tone="quiet"
                icon="logo-whatsapp"
                title="WA dari HP"
                onPress={() => Linking.openURL(waToNumberUrl(o.phone, buildOrderWaReminderMessage(o, account?.settings)))}
              />
            ) : null}
          </Row>
          <Btn tone="danger" icon="close-circle-outline" title="Batalkan pesanan" onPress={cancel} busy={busy === 'cancel'} />
        </>
      ) : o.phone ? (
        <Btn tone="quiet" title="Chat WhatsApp" onPress={() => Linking.openURL(waToNumberUrl(o.phone, `Halo Kak ${o.name},`))} />
      ) : null}
    </Screen>
  );
}

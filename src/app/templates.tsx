import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Badge, Btn, C, Card, Chips, Empty, Field, Label, P, Row, Screen } from '../components/ui';
import { docStateOf, sortedRooms } from '../lib/derive';
import { useApp } from '../lib/store';
import { groupContext } from '../lib/templates';
import { padRoom, waToNumberUrl } from '../shared/format';
import {
  buildAdminTenantWaMessage,
  buildAntiFraudWaNote,
  buildBankListWaText,
  buildOrderWaReminderMessage,
  buildPaymentPlanReminderMessage,
  GROUP_SHORTCUT_TEMPLATES,
} from '../shared/waTemplates';

type Section = 'kamar' | 'pesanan' | 'tenant' | 'admin' | 'umum';
type RoomTpl = 'auto' | 'invoice' | 'renewal' | 'receipt' | 'rencana';

const ROOM_TPLS: { value: RoomTpl; label: string }[] = [
  { value: 'auto', label: 'Otomatis (sesuai kondisi)' },
  { value: 'invoice', label: 'Tagihan / pelunasan' },
  { value: 'renewal', label: 'Perpanjangan' },
  { value: 'receipt', label: 'Kuitansi lunas' },
  { value: 'rencana', label: 'Rencana bayar & tata tertib' },
];

function onlyDigits(v: string) {
  return Math.max(0, Math.round(Number(v.replace(/[^\d]/g, '')) || 0));
}

/** Every WhatsApp template from the web, filled with live data. Preview, copy, or open WhatsApp. */
export default function Templates() {
  const { account, toast } = useApp();
  const settings = account?.settings || null;
  const ctx = useMemo(() => groupContext(account), [account]);
  const rooms = sortedRooms(account).filter((r) => r.status !== 'Kosong');
  const activeOrders = (account?.orders || []).filter((o) => o.status === 'WAITING_TRANSFER' || o.status === 'WAITING_VERIFICATION');

  const [section, setSection] = useState<Section>('kamar');
  const params = useLocalSearchParams<{ room?: string }>();
  const [roomNo, setRoomNo] = useState(params.room || '');
  const [roomTpl, setRoomTpl] = useState<RoomTpl>('auto');
  const [lateFee, setLateFee] = useState('20000');
  const [daily, setDaily] = useState('50000');
  const [orderId, setOrderId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [umum, setUmum] = useState<'rekening' | 'penipuan'>('rekening');

  const room = rooms.find((r) => String(r.number) === roomNo) || rooms[0];
  const order = activeOrders.find((o) => o.invoiceId === orderId) || activeOrders[0];
  const groupList = GROUP_SHORTCUT_TEMPLATES.filter((t) => t.zone === (section === 'admin' ? 'admin' : 'tenant'));
  const group = groupList.find((t) => t.id === groupId) || groupList[0];

  let text = '';
  let phone = '';
  let hint = '';
  if (section === 'kamar' && room) {
    phone = room.phone || '';
    if (roomTpl === 'rencana') {
      text = buildPaymentPlanReminderMessage(room, settings, { lateFeePerDay: onlyDigits(lateFee), dailyRate: onlyDigits(daily) });
    } else {
      text = buildAdminTenantWaMessage(room, room.name || '', roomTpl, settings, '', undefined, false);
    }
    const ds = docStateOf(room, account);
    hint = ds.isPaid ? 'Periode berjalan sudah lunas: template Otomatis memakai pesan perpanjangan.' : 'Masih ada tagihan: template Otomatis memakai pesan tagihan / pelunasan.';
  } else if (section === 'pesanan' && order) {
    phone = order.phone || '';
    text = buildOrderWaReminderMessage(order, settings);
  } else if ((section === 'tenant' || section === 'admin') && group) {
    text = group.build(ctx);
  } else if (section === 'umum') {
    text = umum === 'rekening' ? `Rekening resmi pembayaran:\n${buildBankListWaText(settings)}` : buildAntiFraudWaNote(settings);
  }

  const copy = async () => {
    await Clipboard.setStringAsync(text);
    toast('Template disalin. Tinggal tempel di WhatsApp.');
  };

  return (
    <Screen>
      <Chips<Section>
        scroll
        value={section}
        onChange={setSection}
        options={[
          { value: 'kamar', label: 'Per kamar' },
          { value: 'pesanan', label: 'Pesanan' },
          { value: 'tenant', label: 'Grup Penghuni' },
          { value: 'admin', label: 'Grup Admin' },
          { value: 'umum', label: 'Info umum' },
        ]}
      />

      {section === 'kamar' ? (
        rooms.length === 0 ? (
          <Empty icon="bed-outline" text="Belum ada kamar terisi atau dipesan." />
        ) : (
          <>
            <Label>Kamar</Label>
            <Chips
              scroll
              value={String(room?.number || '')}
              onChange={setRoomNo}
              options={rooms.map((r) => ({ value: String(r.number), label: `${padRoom(r.number)} · ${(r.name || '-').split(' ')[0]}` }))}
            />
            <Label>Jenis pesan</Label>
            <Chips value={roomTpl} onChange={setRoomTpl} options={ROOM_TPLS} />
            {roomTpl === 'rencana' ? (
              <Row style={{ gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label="Denda / hari (Rp)" value={lateFee} onChangeText={setLateFee} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Tarif harian (Rp)" value={daily} onChangeText={setDaily} keyboardType="number-pad" />
                </View>
              </Row>
            ) : (
              <P muted size={13}>
                {hint}
              </P>
            )}
          </>
        )
      ) : null}

      {section === 'pesanan' ? (
        activeOrders.length === 0 ? (
          <Empty icon="receipt-outline" text="Tidak ada pesanan aktif (menunggu transfer / verifikasi)." />
        ) : (
          <>
            <Label>Pesanan aktif</Label>
            <Chips
              scroll
              value={order?.invoiceId || ''}
              onChange={setOrderId}
              options={activeOrders.map((o) => ({ value: o.invoiceId, label: `${padRoom(o.room)} · ${o.name.split(' ')[0]}` }))}
            />
          </>
        )
      ) : null}

      {section === 'tenant' || section === 'admin' ? (
        <>
          <Label>{section === 'tenant' ? 'Template Grup Penghuni' : 'Template Grup Admin'}</Label>
          <Chips value={group?.id || ''} onChange={setGroupId} options={groupList.map((t) => ({ value: t.id, label: t.label }))} />
        </>
      ) : null}

      {section === 'umum' ? (
        <Chips
          value={umum}
          onChange={setUmum}
          options={[
            { value: 'rekening', label: 'Rekening resmi' },
            { value: 'penipuan', label: 'Peringatan penipuan' },
          ]}
        />
      ) : null}

      {text ? (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Pratinjau</Label>
            <Badge text={`${text.length} karakter`} tone="soft" />
          </Row>
          <View style={ts.bubbleWrap}>
            <View style={ts.bubble}>
              <Text selectable style={ts.bubbleText}>
                {text}
              </Text>
            </View>
          </View>
          <Card style={{ padding: 10 }}>
            <Row>
              <Btn icon="copy-outline" title="Salin" style={{ flex: 1 }} onPress={copy} />
              {phone ? (
                <Btn icon="logo-whatsapp" tone="quiet" title="Kirim ke WA" style={{ flex: 1 }} onPress={() => Linking.openURL(waToNumberUrl(phone, text))} />
              ) : null}
            </Row>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const ts = StyleSheet.create({
  bubbleWrap: { backgroundColor: '#E7DFD4', borderRadius: 18, padding: 12 },
  bubble: { backgroundColor: '#DCF8C6', borderRadius: 14, borderTopRightRadius: 4, padding: 12, alignSelf: 'flex-end', maxWidth: '96%' },
  bubbleText: { fontSize: 14, lineHeight: 20, color: C.ink },
});

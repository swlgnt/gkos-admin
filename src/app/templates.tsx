import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Keyboard, Linking, ScrollView, Text, TextInput, View } from 'react-native';
import { Badge, Btn, Card, Chips, Empty, Field, Label, P, Row, Screen, SwitchRow } from '../components/ui';
import { docStateOf, sortedRooms } from '../lib/derive';
import { useApp } from '../lib/store';
import type { TabName } from '../lib/tabPrefs';
import { groupContext } from '../lib/templates';
import { useAppTheme } from '../lib/theme';
import { hasUnfilledManualBracket } from '../lib/waPlaceholderGuard';
import { calcLateFee } from '../shared/billing';
import { DEFAULT_MUDIK_TERMS, padRoom, waToNumberUrl } from '../shared/format';
import {
  buildAdminTenantWaMessage,
  buildAntiFraudWaNote,
  buildBankListWaText,
  buildLateFeeWaMessage,
  buildOrderWaReminderMessage,
  buildPaymentPlanReminderMessage,
  buildPostCheckoutAccessWaMessage,
  buildRoomTransferWaMessage,
  buildTenantLoginGuideWaMessage,
  GROUP_SHORTCUT_TEMPLATES,
} from '../shared/waTemplates';

type Target = 'tenant' | 'admin' | 'personal';
type PersonalKind = 'kamar' | 'pesanan' | 'umum';
type RoomTpl =
  | 'auto'
  | 'invoice'
  | 'renewal'
  | 'receipt'
  | 'rencana'
  | 'denda'
  | 'pindah'
  | 'pasca_keluar'
  | 'login_portal';
type UmumTpl = 'rekening' | 'penipuan' | 'mudik';

const ROOM_TPLS: { value: RoomTpl; label: string }[] = [
  { value: 'auto', label: 'Otomatis (sesuai kondisi)' },
  { value: 'invoice', label: 'Tagihan / pelunasan' },
  { value: 'renewal', label: 'Perpanjangan' },
  { value: 'receipt', label: 'Kuitansi lunas' },
  { value: 'rencana', label: 'Rencana bayar & tata tertib' },
  { value: 'denda', label: 'Tagihan denda / overstay' },
  { value: 'pindah', label: 'Konfirmasi pindah kamar' },
  { value: 'pasca_keluar', label: 'Keluar kos & akses 1 bulan' },
  { value: 'login_portal', label: 'Panduan login WA OTP' },
];

function onlyDigits(v: string) {
  return Math.max(0, Math.round(Number(v.replace(/[^\d]/g, '')) || 0));
}

/** Unified WhatsApp Messages & Group Announcements screen (Grup Penghuni, Grup Admin, Personal). */
export default function Templates({
  defaultTarget,
  tabScreen,
  tabName,
}: {
  defaultTarget?: Target;
  tabScreen?: boolean;
  tabName?: TabName;
}) {
  const { account, act, refresh, toast } = useApp();
  const { colors } = useAppTheme();
  const settings = account?.settings || null;
  const ctx = useMemo(() => groupContext(account), [account]);
  const rooms = sortedRooms(account).filter((r) => r.status !== 'Kosong');
  const activeOrders = (account?.orders || []).filter(
    (o) => o.status === 'WAITING_TRANSFER' || o.status === 'WAITING_VERIFICATION'
  );

  const params = useLocalSearchParams<{ room?: string; target?: string }>();
  const initialTarget: Target = params.room
    ? 'personal'
    : params.target === 'admin' || params.target === 'tenant' || params.target === 'personal'
      ? params.target
      : defaultTarget || 'tenant';

  const [target, setTarget] = useState<Target>(initialTarget);
  const [personalKind, setPersonalKind] = useState<PersonalKind>('kamar');
  const [roomNo, setRoomNo] = useState(params.room || '');
  const [roomTpl, setRoomTpl] = useState<RoomTpl>('auto');
  const [lateFee, setLateFee] = useState(String(settings?.lateFeeContinuePerDay ?? 25000));
  const [daily, setDaily] = useState(String(settings?.lateFeeLeavePerDay ?? 50000));
  const [orderId, setOrderId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [umum, setUmum] = useState<UmumTpl>('rekening');
  const [includePdf, setIncludePdf] = useState(true);
  const [includeQris, setIncludeQris] = useState(Boolean(settings?.qris?.includeInWa ?? true));
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const qrisConfigReady = Boolean(settings?.qris?.enabled && settings?.qris?.staticPayload?.trim());

  const room = rooms.find((r) => String(r.number) === roomNo) || rooms[0];
  const order = activeOrders.find((o) => o.invoiceId === orderId) || activeOrders[0];
  const groupList = useMemo(
    () => GROUP_SHORTCUT_TEMPLATES.filter((t) => t.zone === (target === 'admin' ? 'admin' : 'tenant')),
    [target]
  );
  const selectedGroupTpl = groupList.find((t) => t.id === groupId) || groupList[0];

  const qrisReadyForRoom = Boolean(qrisConfigReady && roomTpl !== 'receipt');
  const qrisReadyForOrder = Boolean(
    qrisConfigReady && order?.status === 'WAITING_TRANSFER' && Number(order?.payAmount || 0) > 0
  );

  // Build template text automatically from current selection.
  const builtText = useMemo(() => {
    if (target === 'tenant' || target === 'admin') {
      return selectedGroupTpl ? selectedGroupTpl.build(ctx) : '';
    }
    if (personalKind === 'kamar' && room) {
      if (roomTpl === 'rencana') {
        return buildPaymentPlanReminderMessage(room, settings, {
          lateFeePerDay: onlyDigits(lateFee),
          dailyRate: onlyDigits(daily),
        });
      }
      if (roomTpl === 'denda') {
        return buildLateFeeWaMessage(room, room.name || '', settings);
      }
      if (roomTpl === 'pindah') {
        return buildRoomTransferWaMessage(room, room.name || '', settings);
      }
      if (roomTpl === 'pasca_keluar') {
        return buildPostCheckoutAccessWaMessage(room, room.name || '', settings);
      }
      if (roomTpl === 'login_portal') {
        return buildTenantLoginGuideWaMessage(room, room.name || '', settings);
      }
      return buildAdminTenantWaMessage(room, room.name || '', roomTpl, settings, '', undefined, includePdf);
    }
    if (personalKind === 'pesanan' && order) {
      return buildOrderWaReminderMessage(order, settings);
    }
    if (personalKind === 'umum') {
      if (umum === 'rekening') {
        return `Rekening resmi pembayaran:\n${buildBankListWaText(settings)}`;
      }
      if (umum === 'mudik') {
        const m = settings?.mudikTerms || DEFAULT_MUDIK_TERMS;
        return `*${m.title || DEFAULT_MUDIK_TERMS.title}*\n\n${m.content || DEFAULT_MUDIK_TERMS.content}`;
      }
      return buildAntiFraudWaNote(settings);
    }
    return '';
  }, [target, selectedGroupTpl, ctx, personalKind, room, roomTpl, lateFee, daily, settings, includePdf, order, umum]);

  // Keep message synced and return to read-only preview when user changes template/target/room/order.
  useEffect(() => {
    setMsg(builtText);
    setEditing(false);
  }, [builtText]);

  const phone =
    target === 'personal'
      ? personalKind === 'kamar'
        ? room?.phone || ''
        : personalKind === 'pesanan'
          ? order?.phone || ''
          : ''
      : '';

  const roomHint =
    target === 'personal' && personalKind === 'kamar' && room && roomTpl === 'auto'
      ? docStateOf(room, account).isPaid
        ? 'Periode berjalan sudah lunas: template Otomatis memakai pesan perpanjangan.'
        : 'Masih ada tagihan: template Otomatis memakai pesan tagihan / pelunasan.'
      : '';

  const canSendBot =
    target === 'tenant' ||
    target === 'admin' ||
    (personalKind === 'kamar' && Boolean(room?.phone)) ||
    (personalKind === 'pesanan' && Boolean(order?.phone));

  const handleCopy = async () => {
    if (!msg.trim()) return;
    await Clipboard.setStringAsync(msg);
    toast('Pesan disalin. Tinggal tempel di WhatsApp.');
  };

  const handleOpenWa = () => {
    const clean = msg.trim();
    if (!clean) return;
    if (phone) {
      Linking.openURL(waToNumberUrl(phone, clean));
      return;
    }
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(clean)}`);
  };

  const handleSendBot = () => {
    const clean = msg.trim();
    if (!clean || !canSendBot) return;
    if (hasUnfilledManualBracket(clean)) {
      Alert.alert('Masih ada [isian]', 'Ganti teks dalam kurung siku dengan info sebenarnya sebelum dikirim.');
      return;
    }

    if (target === 'tenant' || target === 'admin') {
      const dest = target === 'tenant' ? 'Grup Penghuni' : 'Grup Admin';
      Alert.alert(`Kirim lewat bot ke ${dest}?`, clean.slice(0, 300), [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Kirim',
          onPress: async () => {
            setBusy(true);
            await act(`Pengumuman terkirim ke ${dest}.`, 'sendFonnteGroupAnnouncement', target, clean, '');
            setBusy(false);
          },
        },
      ]);
      return;
    }

    if (personalKind === 'kamar' && room) {
      const ds = docStateOf(room, account);
      const botMode: 'invoice' | 'renewal' | 'receipt' =
        roomTpl === 'receipt'
          ? 'receipt'
          : roomTpl === 'renewal'
            ? 'renewal'
            : roomTpl === 'auto'
              ? ds.isPaid
                ? 'renewal'
                : 'invoice'
              : 'invoice';
      const sendQris = qrisReadyForRoom && botMode !== 'receipt' ? includeQris : false;
      const lateFeeArg =
        roomTpl === 'denda'
          ? {
              mode: 'auto' as const,
            }
          : undefined;
      const autoLf =
        roomTpl === 'denda'
          ? calcLateFee(room, {
              graceDays: Number(settings?.paymentGraceDays ?? 7),
              continuePerDay: Number(settings?.lateFeeContinuePerDay ?? 25000),
              leavePerDay: Number(settings?.lateFeeLeavePerDay ?? 50000),
            })
          : null;
      Alert.alert(
        `Kirim bot ke Kamar ${padRoom(room.number)}?`,
        `Tujuan: ${room.name || '-'} (${room.phone})\nMode: ${roomTpl === 'denda' ? 'denda / overstay' : botMode}${includePdf ? ' + PDF' : ''}${sendQris ? ' + QRIS' : ''}${autoLf && autoLf.amount > 0 ? `\nEstimasi denda: Rp ${autoLf.amount.toLocaleString('id-ID')}` : ''}`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Kirim',
            onPress: async () => {
              setBusy(true);
              await act(
                `Pesan bot terkirim ke Kamar ${padRoom(room.number)}.`,
                'sendRoomWaBotReminder',
                room.number,
                botMode,
                clean,
                room.months,
                includePdf,
                sendQris,
                lateFeeArg
              );
              setBusy(false);
            },
          },
        ]
      );
      return;
    }

    if (personalKind === 'pesanan' && order) {
      const sendQris = qrisReadyForOrder ? includeQris : false;
      Alert.alert(
        `Kirim bot untuk ${order.invoiceId}?`,
        `Tujuan: ${order.name} (${order.phone})${sendQris ? '\nLampiran: QRIS DANA Dinamis' : ''}`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Kirim',
            onPress: async () => {
              setBusy(true);
              await act(
                `Pengingat WA Bot untuk ${order.invoiceId} terkirim.`,
                'sendOrderWaBotReminder',
                order.invoiceId,
                clean,
                sendQris
              );
              setBusy(false);
            },
          },
        ]
      );
    }
  };

  return (
    <Screen
      tabScreen={tabScreen}
      tabName={tabName}
      title={tabScreen ? 'Pesan & pengumuman WA' : undefined}
      onRefresh={() => refresh()}
    >
      <P muted>Satu tempat untuk semua template pesan: Grup Penghuni, Grup Admin, maupun chat Personal.</P>

      <Label>Tujuan pesan</Label>
      <Chips<Target>
        value={target}
        onChange={(next) => {
          setTarget(next);
          if (next === 'tenant' || next === 'admin') {
            setGroupId('');
          }
        }}
        options={[
          { value: 'tenant', label: 'Grup Penghuni' },
          { value: 'admin', label: 'Grup Admin' },
          { value: 'personal', label: 'Personal' },
        ]}
      />

      {target === 'tenant' || target === 'admin' ? (
        <>
          <Label>
            Template {target === 'tenant' ? 'Grup Penghuni' : 'Grup Admin'} ({groupList.length})
          </Label>
          <Chips
            value={selectedGroupTpl?.id || ''}
            onChange={setGroupId}
            options={groupList.map((t) => ({ value: t.id, label: t.label }))}
          />
        </>
      ) : (
        <>
          <Label>Kategori personal</Label>
          <Chips<PersonalKind>
            value={personalKind}
            onChange={setPersonalKind}
            options={[
              { value: 'kamar', label: 'Per kamar' },
              { value: 'pesanan', label: 'Pesanan' },
              { value: 'umum', label: 'Info umum' },
            ]}
          />

          {personalKind === 'kamar' ? (
            rooms.length === 0 ? (
              <Empty icon="bed-outline" text="Belum ada kamar terisi atau dipesan." />
            ) : (
              <>
                <Label>Kamar</Label>
                <Chips
                  scroll
                  value={String(room?.number || '')}
                  onChange={setRoomNo}
                  options={rooms.map((r) => ({
                    value: String(r.number),
                    label: `${padRoom(r.number)} · ${(r.name || '-').split(' ')[0]}`,
                  }))}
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
                ) : roomHint ? (
                  <P muted size={13}>
                    {roomHint}
                  </P>
                ) : null}

                <Card style={{ gap: 4 }}>
                  <SwitchRow label="Sertakan tautan PDF" value={includePdf} onChange={setIncludePdf} />
                  {qrisReadyForRoom ? (
                    <SwitchRow
                      label="Lampirkan QRIS DANA Dinamis (Bot)"
                      value={includeQris}
                      onChange={setIncludeQris}
                    />
                  ) : null}
                </Card>
              </>
            )
          ) : null}

          {personalKind === 'pesanan' ? (
            activeOrders.length === 0 ? (
              <Empty icon="receipt-outline" text="Tidak ada pesanan aktif (menunggu transfer / verifikasi)." />
            ) : (
              <>
                <Label>Pesanan aktif</Label>
                <Chips
                  scroll
                  value={order?.invoiceId || ''}
                  onChange={setOrderId}
                  options={activeOrders.map((o) => ({
                    value: o.invoiceId,
                    label: `${padRoom(o.room)} · ${o.name.split(' ')[0]}`,
                  }))}
                />
                {qrisReadyForOrder ? (
                  <Card style={{ gap: 4 }}>
                    <SwitchRow
                      label="Lampirkan QRIS DANA Dinamis (Bot)"
                      value={includeQris}
                      onChange={setIncludeQris}
                    />
                  </Card>
                ) : null}
              </>
            )
          ) : null}

          {personalKind === 'umum' ? (
            <>
              <Label>Pilih info umum</Label>
              <Chips<UmumTpl>
                value={umum}
                onChange={setUmum}
                options={[
                  { value: 'rekening', label: 'Rekening resmi' },
                  { value: 'penipuan', label: 'Peringatan penipuan' },
                  { value: 'mudik', label: 'Syarat mudik' },
                ]}
              />
              <P muted size={12}>
                Info umum tidak dikirim otomatis lewat bot. Gunakan tombol Salin atau Kirim WA.
              </P>
            </>
          ) : null}
        </>
      )}

      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Badge text={editing ? 'Mode edit' : 'Mode baca'} tone={editing ? 'amber' : 'soft'} />
        <Badge text={`${msg.length} karakter`} tone="soft" />
      </Row>
      {editing ? (
        <TextInput
          value={msg}
          onChangeText={setMsg}
          multiline
          scrollEnabled
          autoFocus
          placeholder="Pilih template atau tulis pesan sendiri..."
          placeholderTextColor="#94A39B"
          textAlignVertical="top"
          style={{
            height: 240,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: colors.accent,
            backgroundColor: colors.surface,
            padding: 14,
            fontSize: 15,
            lineHeight: 22,
            color: colors.ink,
          }}
        />
      ) : (
        <View
          style={{
            height: 240,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            nestedScrollEnabled
            showsVerticalScrollIndicator
            contentContainerStyle={{ padding: 14 }}
          >
            <Text
              selectable
              style={{
                fontSize: 15,
                lineHeight: 22,
                color: msg ? colors.ink : '#94A39B',
              }}
            >
              {msg || 'Pilih template atau tulis pesan sendiri...'}
            </Text>
          </ScrollView>
        </View>
      )}
      <Row style={{ gap: 8 }}>
        <Btn
          small
          tone="quiet"
          icon="refresh-outline"
          title="Reset"
          style={{ flex: 1 }}
          disabled={!builtText}
          onPress={() => {
            setMsg(builtText);
            setEditing(false);
            Keyboard.dismiss();
          }}
        />
        <Btn
          small
          tone={editing ? 'primary' : 'quiet'}
          icon={editing ? 'checkmark-outline' : 'create-outline'}
          title={editing ? 'Selesai' : 'Edit'}
          style={{ flex: 1 }}
          onPress={() => {
            if (editing) Keyboard.dismiss();
            setEditing((v) => !v);
          }}
        />
        <Btn
          small
          tone="quiet"
          icon="trash-outline"
          title="Bersihkan"
          style={{ flex: 1 }}
          disabled={!msg}
          onPress={() => {
            setMsg('');
            setEditing(false);
            Keyboard.dismiss();
          }}
        />
      </Row>

      <Card style={{ padding: 10 }}>
        <Row style={{ gap: 8 }}>
          <Btn
            small
            tone="quiet"
            icon="copy-outline"
            title="Salin"
            style={{ flex: 1 }}
            disabled={!msg.trim()}
            onPress={handleCopy}
          />
          <Btn
            small
            tone="quiet"
            icon="paper-plane-outline"
            title="Kirim Bot"
            style={{ flex: 1.15 }}
            busy={busy}
            disabled={!msg.trim() || !canSendBot}
            onPress={handleSendBot}
          />
          <Btn
            small
            icon="logo-whatsapp"
            title="Kirim WA"
            style={{ flex: 1.15 }}
            disabled={!msg.trim()}
            onPress={handleOpenWa}
          />
        </Row>
      </Card>
    </Screen>
  );
}

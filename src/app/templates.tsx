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
import { parseWibScheduleToUnix, stripAutoBotPdfPlaceholder } from '../shared/waScheduleLive';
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
  getGroupTemplateKey,
  getWaMessageTemplateOverride,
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
  const [scheduleInput, setScheduleInput] = useState('');
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const normalizedSchedule = scheduleInput.trim().replace(/\s+/, 'T');

  useEffect(() => {
    setScheduleInput('');
  }, [target, personalKind, roomNo, orderId, groupId, roomTpl]);

  function wibPreset(hoursFromNow: number | 'tomorrow8') {
    const now = new Date();
    if (hoursFromNow === 'tomorrow8') {
      const wib = new Date(now.getTime() + 7 * 3600000 + 86400000);
      return `${wib.toISOString().slice(0, 10)} 08:00`;
    }
    const wib = new Date(now.getTime() + (7 + hoursFromNow) * 3600000);
    return `${wib.toISOString().slice(0, 10)} ${wib.toISOString().slice(11, 16)}`;
  }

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

  const activeTemplateKey = useMemo(() => {
    if ((target === 'tenant' || target === 'admin') && selectedGroupTpl) {
      return getGroupTemplateKey(selectedGroupTpl.zone, selectedGroupTpl.id);
    }
    if (personalKind === 'kamar' && room) {
      if (roomTpl === 'rencana') return 'personal_rencana';
      if (roomTpl === 'denda') return 'personal_denda';
      if (roomTpl === 'pindah') return 'personal_pindah';
      if (roomTpl === 'pasca_keluar') return 'personal_pasca_keluar';
      if (roomTpl === 'login_portal') return 'personal_login_portal';
      const ds = docStateOf(room, account);
      const effMode =
        roomTpl === 'receipt' || (roomTpl === 'renewal' && room.willLeave)
          ? 'receipt'
          : !room.willLeave && (roomTpl === 'renewal' || ds.isPaid)
            ? 'renewal'
            : 'invoice';
      return effMode === 'receipt' ? 'personal_receipt' : effMode === 'renewal' ? 'personal_renewal' : 'personal_invoice';
    }
    if (personalKind === 'pesanan' && order) {
      return order.status === 'WAITING_VERIFICATION' ? 'personal_order_verify' : 'personal_order_transfer';
    }
    if (personalKind === 'umum' && umum === 'penipuan') {
      return 'personal_penipuan';
    }
    return '';
  }, [target, selectedGroupTpl, personalKind, room, roomTpl, account, order, umum]);

  const hasGlobalOverride = Boolean(activeTemplateKey && getWaMessageTemplateOverride(settings, activeTemplateKey));

  const manualText = useMemo(
    () =>
      stripAutoBotPdfPlaceholder(msg)
        .replace(/\n*📲 \*QRIS DANA \([^\n]*\):\* (?:Khusus untuk|Gambar QRIS)[^\n]*/gi, '')
        .trim(),
    [msg]
  );

  const handleCopy = async () => {
    if (!manualText) return;
    await Clipboard.setStringAsync(manualText);
    toast('Pesan disalin. Tinggal tempel di WhatsApp.');
  };

  const handleOpenWa = () => {
    if (!manualText || Boolean(normalizedSchedule)) return;
    if (phone) {
      Linking.openURL(waToNumberUrl(phone, manualText));
      return;
    }
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(manualText)}`);
  };

  const handleSendBot = () => {
    const clean = msg.trim();
    if (!clean || !canSendBot) return;
    if (hasUnfilledManualBracket(clean)) {
      Alert.alert('Masih ada [isian]', 'Ganti teks dalam kurung siku dengan info sebenarnya sebelum dikirim.');
      return;
    }
    const sched = parseWibScheduleToUnix(normalizedSchedule);
    if (sched.error) {
      Alert.alert('Jadwal WIB tidak valid', sched.error);
      return;
    }
    const whenText = sched.label ? `Jadwal: ${sched.label}\n` : '';
    const actionLabel = sched.label ? 'Jadwalkan' : 'Kirim';

    if (target === 'tenant' || target === 'admin') {
      const dest = target === 'tenant' ? 'Grup Penghuni' : 'Grup Admin';
      Alert.alert(`${actionLabel} lewat bot ke ${dest}?`, `${whenText}${clean.slice(0, 260)}`, [
        { text: 'Batal', style: 'cancel' },
        {
          text: actionLabel,
          onPress: async () => {
            setBusy(true);
            const ok = await act(
              sched.label ? `Pengumuman ke ${dest} dijadwalkan (${sched.label}).` : `Pengumuman terkirim ke ${dest}.`,
              'sendFonnteGroupAnnouncement',
              target,
              clean,
              normalizedSchedule
            );
            if (ok) setScheduleInput('');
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
        botMode === 'receipt'
          ? { mode: 'none' as const }
          : room.lateFeeConfig || { mode: 'auto' as const };
      const autoLf =
        botMode === 'receipt'
          ? null
          : calcLateFee(room, {
              input: lateFeeArg,
              graceDays: Number(settings?.paymentGraceDays ?? 7),
              continuePerDay: Number(settings?.lateFeeContinuePerDay ?? 25000),
              leavePerDay: Number(settings?.lateFeeLeavePerDay ?? 50000),
            });
      Alert.alert(
        `${actionLabel} bot ke Kamar ${padRoom(room.number)}?`,
        `${whenText}Tujuan: ${room.name || '-'} (${room.phone})\nMode: ${roomTpl === 'denda' ? 'denda / overstay' : botMode}${includePdf ? ' + PDF' : ''}${sendQris ? ' + QRIS' : ''}${autoLf && autoLf.amount > 0 ? `\nEstimasi denda: Rp ${autoLf.amount.toLocaleString('id-ID')}` : ''}`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: actionLabel,
            onPress: async () => {
              setBusy(true);
              const ok = await act(
                sched.label
                  ? `Pesan bot untuk Kamar ${padRoom(room.number)} dijadwalkan (${sched.label}).`
                  : `Pesan bot terkirim ke Kamar ${padRoom(room.number)}.`,
                'sendRoomWaBotReminder',
                room.number,
                botMode,
                { text: clean, fullMessage: true, scheduleIso: normalizedSchedule },
                room.months,
                includePdf,
                sendQris,
                lateFeeArg
              );
              if (ok) setScheduleInput('');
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
        `${actionLabel} bot untuk ${order.invoiceId}?`,
        `${whenText}Tujuan: ${order.name} (${order.phone})${sendQris ? '\nLampiran: QRIS DANA Dinamis' : ''}`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: actionLabel,
            onPress: async () => {
              setBusy(true);
              const ok = await act(
                sched.label
                  ? `Pengingat WA Bot untuk ${order.invoiceId} dijadwalkan (${sched.label}).`
                  : `Pengingat WA Bot untuk ${order.invoiceId} terkirim.`,
                'sendOrderWaBotReminder',
                order.invoiceId,
                clean,
                sendQris,
                normalizedSchedule
              );
              if (ok) setScheduleInput('');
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
          <P muted size={12}>
            Bot menghitung rumus seperti {'{{hitung_rp: 700000 * 3 - 100000}}'}.
          </P>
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

      <Row style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <Row style={{ gap: 6, flexWrap: 'wrap' }}>
          <Badge text={editing ? 'Mode edit' : 'Mode baca'} tone={editing ? 'amber' : 'soft'} />
          {hasGlobalOverride ? <Badge text="Template kustom" tone="green" /> : null}
        </Row>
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

      {canSendBot ? (
        <Card style={{ gap: 8 }}>
          <Field
            label="Jadwal Kirim (opsional, WIB · kosong = kirim sekarang)"
            value={scheduleInput}
            onChangeText={setScheduleInput}
            placeholder="YYYY-MM-DD HH:mm (mis. 2026-12-30 09:00)"
            autoCapitalize="none"
          />
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>
            <Btn small tone="quiet" title="+1 jam" onPress={() => setScheduleInput(wibPreset(1))} />
            <Btn small tone="quiet" title="Besok 08:00" onPress={() => setScheduleInput(wibPreset('tomorrow8'))} />
            {normalizedSchedule ? (
              <Btn small tone="quiet" title="Kirim sekarang" onPress={() => setScheduleInput('')} />
            ) : null}
          </Row>
          <P muted size={12}>
            {normalizedSchedule
              ? 'Bot memakai isi pesan saat ini. Kirim langsung lewat wa.me dinonaktifkan selama jadwal terisi.'
              : 'Hanya bot yang bisa menjadwalkan pesan. Masa berlaku PDF dan QRIS dihitung mulai sekarang.'}
          </P>
        </Card>
      ) : null}

      <Card style={{ padding: 10 }}>
        <Row style={{ gap: 8 }}>
          <Btn
            small
            tone="quiet"
            icon="copy-outline"
            title="Salin"
            style={{ flex: 1 }}
            disabled={!manualText}
            onPress={handleCopy}
          />
          <Btn
            small
            tone="quiet"
            icon="paper-plane-outline"
            title={normalizedSchedule ? 'Jadwalkan Bot' : 'Kirim Bot'}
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
            disabled={!manualText || Boolean(normalizedSchedule)}
            onPress={handleOpenWa}
          />
        </Row>
      </Card>
    </Screen>
  );
}

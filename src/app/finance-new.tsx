import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Btn, Card, Chips, Field, KeyVal, Label, P, Screen, SwitchRow } from '../components/ui';
import { useApp } from '../lib/store';
import { calcBilling, computeRenewalPeriod, isRoomRenewalEligible } from '../shared/billing';
import { isRoomPaymentFinanceCategory } from '../shared/depositLedger';
import { resolveRoomPaymentMode, type RoomPaymentMode } from '../shared/roomPayment';
import { fmtDate, formatRp, padRoom, todayWibIso } from '../shared/format';
import type { FinanceType } from '../shared/types';

type EditType = 'Pemasukan' | 'Pengeluaran';
const CATS: Record<EditType, string[]> = {
  Pemasukan: ['Sewa kamar', 'Pelunasan DP', 'Perpanjangan', 'Denda', 'Lainnya'],
  Pengeluaran: ['Listrik', 'Air', 'Wifi', 'Kebersihan', 'Perbaikan & perawatan', 'Gaji', 'Lainnya'],
};

export default function FinanceNew() {
  const p = useLocalSearchParams<{ id?: string; type?: string; room?: string; party?: string; amount?: string; category?: string; notes?: string; syncRoom?: string }>();
  const { call, refresh, toast, account: acc } = useApp();
  // Editing an existing entry (opened from the Keuangan tab).
  const orig = p.id ? (acc?.finances || []).find((f) => f.id === p.id) : undefined;
  const editing = Boolean(orig);
  const initialType: FinanceType = orig?.type || (p.type === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan');
  const initialCategory = orig?.category || p.category || (p.type === 'Pengeluaran' ? 'Listrik' : 'Sewa kamar');
  const [type, setType] = useState<FinanceType>(initialType);
  const [category, setCategory] = useState(initialCategory);
  const [amount, setAmount] = useState(orig ? String(orig.amount) : p.amount || '');
  const [date, setDate] = useState(orig?.date ? String(orig.date).slice(0, 10) : todayWibIso());
  const [room, setRoom] = useState(orig?.room ? String(orig.room) : p.room || '');
  const [party, setParty] = useState(orig?.party || p.party || '');
  const [method, setMethod] = useState(orig?.method || 'Transfer');
  const [account, setAccount] = useState(orig?.account || 'Bank BRI');
  const [notes, setNotes] = useState(orig?.notes || p.notes || '');
  const [reason, setReason] = useState('');
  const [syncRoomPayment, setSyncRoomPayment] = useState<boolean>(
    p.syncRoom === '1' || (initialType === 'Pemasukan' && isRoomPaymentFinanceCategory(initialCategory))
  );
  const [forceSyncFullAmount, setForceSyncFullAmount] = useState(false);
  const [markRoomOccupied, setMarkRoomOccupied] = useState(false);
  const [payModeChoice, setPayModeChoice] = useState<RoomPaymentMode | undefined>(undefined);
  const [renewalMonthsText, setRenewalMonthsText] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const simpleType = type === 'Pemasukan' || type === 'Pengeluaran';

  const amt = Math.round(Number(amount.replace(/[^\d]/g, '')) || 0);
  const roomNo = Number(room.trim()) || 0;
  const targetRoom =
    type === 'Pemasukan' && roomNo >= 1 && roomNo <= 16
      ? (acc?.rooms || []).find((r) => r.number === roomNo && r.status !== 'Kosong')
      : undefined;
  const curBill = targetRoom
    ? calcBilling(
        targetRoom.number,
        targetRoom.price,
        targetRoom.months,
        targetRoom.deposit,
        targetRoom.status,
        targetRoom.customDiscount || 0,
        targetRoom.customDiscountNote || ''
      )
    : null;
  const nextPaidPreview =
    targetRoom && curBill
      ? Math.max(0, curBill.paid + (!editing || forceSyncFullAmount ? amt : 0))
      : 0;
  const nextBillPreview = targetRoom
    ? calcBilling(
        targetRoom.number,
        targetRoom.price,
        targetRoom.months,
        nextPaidPreview,
        targetRoom.status,
        targetRoom.customDiscount || 0,
        targetRoom.customDiscountNote || ''
      )
    : null;

  // Mirrors the server rule (shared resolveRoomPaymentMode), so the preview matches what gets saved.
  const leadDays = Number(acc?.settings?.renewalLeadDays || 10);
  const canRenew = Boolean(targetRoom && syncRoomPayment && isRoomRenewalEligible(targetRoom, leadDays, date.trim()));
  const payMode: RoomPaymentMode =
    targetRoom && canRenew
      ? resolveRoomPaymentMode(targetRoom, {
          category,
          requested: payModeChoice,
          leadDays,
          paidDate: date.trim(),
          isEdit: editing,
        })
      : 'current_bill';
  const isRenewal = payMode === 'renewal';
  const defaultMonths = targetRoom ? targetRoom.approvedRenewalMonths || targetRoom.months || 1 : 1;
  const monthsText = renewalMonthsText ?? String(defaultMonths);
  const renewalMonths = Math.max(1, Math.min(24, Number(monthsText) || defaultMonths));
  const renewalBillFor = (months: number, paid: number) =>
    targetRoom
      ? calcBilling(
          targetRoom.number,
          targetRoom.price,
          months,
          paid,
          'Terisi',
          targetRoom.nextRenewalDiscount || 0,
          targetRoom.nextRenewalDiscountNote || ''
        )
      : null;
  const renewalPeriod = targetRoom ? computeRenewalPeriod(targetRoom.end, renewalMonths) : null;
  const renewalBill = renewalBillFor(renewalMonths, amt);
  const renewalTooEarly = Boolean(targetRoom && !editing && syncRoomPayment && !canRenew && curBill && curBill.netTotal > 0 && curBill.remaining === 0);

  const changeMonths = (text: string) => {
    const clean = text.replace(/[^\d]/g, '');
    setRenewalMonthsText(clean);
    // Follow the package price only while the amount is still the untouched full bill.
    const next = Math.min(24, Number(clean) || 0);
    if (!editing && next >= 1 && (amt === 0 || amt === renewalBill?.netTotal)) {
      setAmount(String(renewalBillFor(next, 0)?.netTotal || amount));
    }
  };

  const save = async () => {
    if (amt <= 0) {
      toast('Isi nominal lebih dari 0.', true);
      return;
    }
    setBusy(true);
    try {
      await call('saveFinance', {
        ...(editing && orig ? { id: orig.id, correctionReason: reason.trim(), toAccount: orig.toAccount || '' } : {}),
        date: date.trim(),
        type: type as FinanceType,
        category: category.trim(),
        room: room.trim() ? Number(room) : '',
        party: party.trim(),
        amount: amt,
        method,
        account: account.trim() || 'Bank BRI',
        notes: notes.trim(),
        ...(targetRoom
          ? {
              syncRoomPayment,
              ...(canRenew ? { roomPaymentMode: payMode } : {}),
              ...(isRenewal ? { renewalMonths } : {}),
              markRoomOccupied: syncRoomPayment && markRoomOccupied,
              ...(editing && forceSyncFullAmount && !isRenewal ? { forceSyncFullAmount: true } : {}),
            }
          : {}),
      });
      toast(isRenewal && targetRoom && renewalPeriod ? `Kamar ${padRoom(targetRoom.number)} diperpanjang sampai ${fmtDate(renewalPeriod.end, 'Pasti')}.` : editing ? 'Transaksi diperbarui.' : `${type} ${formatRp(amt)} tercatat.`);
      refresh(true);
      router.back();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.', true);
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!orig) return;
    Alert.alert(
      'Hapus transaksi?',
      `${orig.category} ${formatRp(Number(orig.amount) || 0)} (${orig.date}). Tidak bisa dibatalkan.${orig.type === 'Pemasukan' && orig.room ? ' Pembayaran kamar akan ikut dikurangi.' : ''}`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await call('deleteFinance', orig.id, reason.trim() || 'Dihapus dari aplikasi admin');
              toast('Transaksi dihapus.');
              refresh(true);
              router.back();
            } catch (err) {
              toast(err instanceof Error ? err.message : 'Gagal menghapus transaksi.', true);
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  if (p.id && !orig) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Ubah transaksi' }} />
        <P muted>Transaksi tidak ditemukan. Tarik ke bawah di tab Keuangan untuk memuat ulang.</P>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: editing ? 'Ubah transaksi' : 'Catat keuangan' }} />
      {editing && orig ? (
        <Card>
          <KeyVal k="ID" v={orig.id} />
          {orig.recordedBy ? <KeyVal k="Dicatat oleh" v={orig.recordedBy} /> : null}
          {orig.type === 'Pindah Buku' ? <KeyVal k="Ke akun" v={orig.toAccount || '-'} /> : null}
        </Card>
      ) : null}
      {simpleType ? (
        <Chips<EditType>
          value={type as EditType}
          onChange={(t) => {
            setType(t);
            const nextCat = CATS[t][0];
            setCategory(nextCat);
            setSyncRoomPayment(t === 'Pemasukan' && isRoomPaymentFinanceCategory(nextCat));
          }}
          options={[
            { value: 'Pemasukan', label: 'Pemasukan' },
            { value: 'Pengeluaran', label: 'Pengeluaran' },
          ]}
        />
      ) : (
        <P bold>Jenis: {type}</P>
      )}
      <Field label="Nominal (Rp)" value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="0" />
      {amt > 0 ? (
        <P muted size={13}>
          {formatRp(amt)}
        </P>
      ) : null}
      {simpleType ? (
        <>
          <Label>Kategori</Label>
          <Chips
            value={category}
            onChange={(c) => {
              setCategory(c);
              setSyncRoomPayment(type === 'Pemasukan' && isRoomPaymentFinanceCategory(c));
            }}
            options={CATS[type as EditType].map((c) => ({ value: c, label: c }))}
          />
        </>
      ) : null}
      <Field
        label="Kategori lain (ketik bila tidak ada di atas)"
        value={category}
        onChangeText={(c) => {
          setCategory(c);
          setSyncRoomPayment(type === 'Pemasukan' && isRoomPaymentFinanceCategory(c));
        }}
      />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Field label="Kamar (1 sampai 16, kosongkan bila umum)" value={room} onChangeText={(v) => {
          setRoom(v);
          setPayModeChoice(undefined);
          setRenewalMonthsText(undefined);
        }} keyboardType="number-pad" maxLength={2} />
      <Field label={type === 'Pemasukan' || type === 'Modal' ? 'Dari' : 'Dibayar ke / pihak'} value={party} onChangeText={setParty} />
      <Label>Metode</Label>
      <Chips
        value={method}
        onChange={(m) => {
          setMethod(m);
          setAccount(m === 'Tunai' ? 'Kas Tunai' : 'Bank BRI');
        }}
        options={['Transfer', 'Tunai', 'QRIS', 'Lainnya'].map((m) => ({ value: m, label: m }))}
      />
      <Field label="Akun kas / bank" value={account} onChangeText={setAccount} />
      <Field label="Catatan" value={notes} onChangeText={setNotes} multiline />
      {targetRoom && curBill && nextBillPreview ? (
        <Card style={{ gap: 6 }}>
          <SwitchRow
            label={
              isRenewal
                ? `Perbarui periode & pembayaran Kamar ${padRoom(targetRoom.number)}`
                : editing
                ? `Sinkronkan selisih nominal ke Kamar ${String(targetRoom.number).padStart(2, '0')}`
                : `Sinkronkan ke Sudah Dibayar Kamar ${String(targetRoom.number).padStart(2, '0')}`
            }
            value={syncRoomPayment}
            onChange={(v) => {
              setSyncRoomPayment(v);
              if (!v) setForceSyncFullAmount(false);
            }}
          />
          {canRenew ? (
            <>
              <Label>Pembayaran untuk</Label>
              <Chips<RoomPaymentMode>
                value={payMode}
                onChange={(m) => {
                  setPayModeChoice(m);
                  setForceSyncFullAmount(false);
                }}
                options={[
                  { value: 'renewal', label: 'Perpanjang periode' },
                  { value: 'current_bill', label: editing ? 'Hanya koreksi transaksi' : 'Bayar tagihan berjalan' },
                ]}
              />
              {isRenewal && renewalPeriod && renewalBill ? (
                <>
                  <Field label="Durasi perpanjangan (bulan)" value={monthsText} onChangeText={changeMonths} keyboardType="number-pad" maxLength={2} />
                  <KeyVal k="Periode baru" v={`${fmtDate(renewalPeriod.start, 'Pasti')} s.d. ${fmtDate(renewalPeriod.end, 'Pasti')}`} strong />
                  <KeyVal k="Tagihan periode baru" v={formatRp(renewalBill.netTotal)} />
                  <KeyVal k="Sisa setelah disimpan" v={`${formatRp(renewalBill.remaining)} (${renewalBill.paidStatus})`} />
                </>
              ) : (
                <P muted size={13}>
                  Periode kamar tetap sampai {fmtDate(targetRoom.end, 'Pasti')} dan sudah Lunas.
                </P>
              )}
            </>
          ) : null}
          {renewalTooEarly ? (
            <>
              <P size={13}>
                {targetRoom.status === 'Terisi'
                  ? `Periode tidak akan bergeser: tanggal bayar belum masuk H-${leadDays} sebelum ${fmtDate(targetRoom.end, 'Pasti')}, padahal tagihan berjalan sudah Lunas. Untuk bayar di muka, catat sebagai deposit sewa.`
                  : 'Tagihan kamar ini sudah Lunas. Untuk bayar di muka, catat sebagai deposit sewa.'}
              </P>
              <Btn
                small
                tone="quiet"
                icon="save-outline"
                title="Buka deposit sewa"
                onPress={() => router.replace({ pathname: '/deposits', params: { room: String(targetRoom.number) } })}
              />
            </>
          ) : null}
          {editing && syncRoomPayment && !isRenewal && curBill.remaining > 0 ? (
            <SwitchRow
              label="Tambahkan penuh ke Sudah Dibayar kamar (transaksi lama belum tersinkron)"
              value={forceSyncFullAmount}
              onChange={setForceSyncFullAmount}
            />
          ) : null}
          {!isRenewal && ((!editing && syncRoomPayment) || forceSyncFullAmount) ? (
            <>
              <KeyVal k="Sudah dibayar saat ini" v={formatRp(curBill.paid)} />
              <KeyVal k="Setelah disimpan" v={`${formatRp(nextBillPreview.paid)} (${nextBillPreview.paidStatus})`} />
              <KeyVal k="Sisa tagihan kamar" v={formatRp(nextBillPreview.remaining)} strong />
            </>
          ) : null}
          {targetRoom.status === 'Dipesan' && syncRoomPayment ? (
            <SwitchRow
              label="Sekalian ubah status kamar ke Terisi"
              value={markRoomOccupied}
              onChange={setMarkRoomOccupied}
            />
          ) : null}
        </Card>
      ) : null}
      {editing ? <Field label="Alasan koreksi / hapus (opsional)" value={reason} onChangeText={setReason} /> : null}
      <Btn icon="checkmark-circle-outline" title={editing ? 'Simpan perubahan' : 'Simpan transaksi'} onPress={save} busy={busy} />
      {editing ? <Btn tone="danger" icon="trash-outline" title="Hapus transaksi" onPress={remove} disabled={busy} /> : null}
    </Screen>
  );
}

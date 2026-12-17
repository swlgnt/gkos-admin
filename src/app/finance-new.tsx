import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Btn, Card, Chips, Field, KeyVal, Label, P, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { formatRp, todayWibIso } from '../shared/format';
import type { FinanceType } from '../shared/types';

type EditType = 'Pemasukan' | 'Pengeluaran';
const CATS: Record<EditType, string[]> = {
  Pemasukan: ['Sewa kamar', 'Pelunasan DP', 'Perpanjangan', 'Denda', 'Lainnya'],
  Pengeluaran: ['Listrik', 'Air', 'Wifi', 'Kebersihan', 'Perbaikan & perawatan', 'Gaji', 'Lainnya'],
};

export default function FinanceNew() {
  const p = useLocalSearchParams<{ id?: string; type?: string; room?: string; party?: string; amount?: string; category?: string; notes?: string }>();
  const { call, refresh, toast, account: acc } = useApp();
  // Editing an existing entry (opened from the Keuangan tab).
  const orig = p.id ? (acc?.finances || []).find((f) => f.id === p.id) : undefined;
  const editing = Boolean(orig);
  const [type, setType] = useState<FinanceType>(orig?.type || (p.type === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan'));
  const [category, setCategory] = useState(orig?.category || p.category || (p.type === 'Pengeluaran' ? 'Listrik' : 'Sewa kamar'));
  const [amount, setAmount] = useState(orig ? String(orig.amount) : p.amount || '');
  const [date, setDate] = useState(orig?.date ? String(orig.date).slice(0, 10) : todayWibIso());
  const [room, setRoom] = useState(orig?.room ? String(orig.room) : p.room || '');
  const [party, setParty] = useState(orig?.party || p.party || '');
  const [method, setMethod] = useState(orig?.method || 'Transfer');
  const [account, setAccount] = useState(orig?.account || 'Bank BRI');
  const [notes, setNotes] = useState(orig?.notes || p.notes || '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const simpleType = type === 'Pemasukan' || type === 'Pengeluaran';

  const amt = Math.round(Number(amount.replace(/[^\d]/g, '')) || 0);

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
      });
      toast(editing ? 'Transaksi diperbarui.' : `${type} ${formatRp(amt)} tercatat.`);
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
            setCategory(CATS[t][0]);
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
          <Chips value={category} onChange={setCategory} options={CATS[type as EditType].map((c) => ({ value: c, label: c }))} />
        </>
      ) : null}
      <Field label="Kategori lain (ketik bila tidak ada di atas)" value={category} onChangeText={setCategory} />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Field label="Kamar (1 sampai 16, kosongkan bila umum)" value={room} onChangeText={setRoom} keyboardType="number-pad" maxLength={2} />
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
      {editing ? <Field label="Alasan koreksi / hapus (opsional)" value={reason} onChangeText={setReason} /> : null}
      <Btn icon="checkmark-circle-outline" title={editing ? 'Simpan perubahan' : 'Simpan transaksi'} onPress={save} busy={busy} />
      {editing ? <Btn tone="danger" icon="trash-outline" title="Hapus transaksi" onPress={remove} disabled={busy} /> : null}
    </Screen>
  );
}

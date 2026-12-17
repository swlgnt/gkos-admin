import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Btn, Chips, Field, Label, P, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { formatRp, todayWibIso } from '../shared/format';
import type { FinanceType } from '../shared/types';

const CATS: Record<'Pemasukan' | 'Pengeluaran', string[]> = {
  Pemasukan: ['Sewa kamar', 'Pelunasan DP', 'Perpanjangan', 'Denda', 'Lainnya'],
  Pengeluaran: ['Listrik', 'Air', 'Wifi', 'Kebersihan', 'Perbaikan & perawatan', 'Gaji', 'Lainnya'],
};

export default function FinanceNew() {
  const p = useLocalSearchParams<{ type?: string; room?: string; party?: string; amount?: string; category?: string; notes?: string }>();
  const { call, refresh, toast } = useApp();
  const [type, setType] = useState<'Pemasukan' | 'Pengeluaran'>(p.type === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan');
  const [category, setCategory] = useState(p.category || (p.type === 'Pengeluaran' ? 'Listrik' : 'Sewa kamar'));
  const [amount, setAmount] = useState(p.amount || '');
  const [date, setDate] = useState(todayWibIso());
  const [room, setRoom] = useState(p.room || '');
  const [party, setParty] = useState(p.party || '');
  const [method, setMethod] = useState('Transfer');
  const [account, setAccount] = useState('Bank BRI');
  const [notes, setNotes] = useState(p.notes || '');
  const [busy, setBusy] = useState(false);

  const amt = Math.round(Number(amount.replace(/[^\d]/g, '')) || 0);

  const save = async () => {
    if (amt <= 0) {
      toast('Isi nominal lebih dari 0.', true);
      return;
    }
    setBusy(true);
    try {
      await call('saveFinance', {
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
      toast(`${type} ${formatRp(amt)} tercatat.`);
      refresh(true);
      router.back();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Chips<'Pemasukan' | 'Pengeluaran'>
        value={type}
        onChange={(t) => {
          setType(t);
          setCategory(CATS[t][0]);
        }}
        options={[
          { value: 'Pemasukan', label: 'Pemasukan' },
          { value: 'Pengeluaran', label: 'Pengeluaran' },
        ]}
      />
      <Field label="Nominal (Rp)" value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="0" />
      {amt > 0 ? (
        <P muted size={13}>
          {formatRp(amt)}
        </P>
      ) : null}
      <Label>Kategori</Label>
      <Chips value={category} onChange={setCategory} options={CATS[type].map((c) => ({ value: c, label: c }))} />
      <Field label="Kategori lain (ketik bila tidak ada di atas)" value={category} onChangeText={setCategory} />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Field label="Kamar (1 sampai 16, kosongkan bila umum)" value={room} onChangeText={setRoom} keyboardType="number-pad" maxLength={2} />
      <Field label={type === 'Pemasukan' ? 'Dari (penghuni)' : 'Dibayar ke'} value={party} onChangeText={setParty} />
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
      <Btn title="Simpan transaksi" onPress={save} busy={busy} />
    </Screen>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Btn, Chips, Field, Label, P, Screen, SwitchRow } from '../../components/ui';
import { useApp } from '../../lib/store';
import { formatRp, padRoom, todayWibIso } from '../../shared/format';
import type { RepairRecord } from '../../shared/types';

type Status = RepairRecord['status'];

export default function RepairForm() {
  const { id, room: roomParam } = useLocalSearchParams<{ id: string; room?: string }>();
  const { account, call, refresh, toast } = useApp();
  const existing = id && id !== 'baru' ? (account?.repairs || []).find((x) => x.id === id) : undefined;

  const [title, setTitle] = useState(existing?.title || '');
  const [detail, setDetail] = useState(existing?.detail || '');
  const [room, setRoom] = useState(existing ? String(existing.room || '') : roomParam || '');
  const [date, setDate] = useState(existing?.date || todayWibIso());
  const [status, setStatus] = useState<Status>(existing?.status || 'Baru');
  const [cost, setCost] = useState(existing?.cost ? String(existing.cost) : '');
  const [recordCost, setRecordCost] = useState(!existing?.financeId);
  const [busy, setBusy] = useState(false);

  const costNum = Math.round(Number(cost.replace(/[^\d]/g, '')) || 0);
  const willRecord = recordCost && status === 'Selesai' && costNum > 0 && !existing?.financeId;

  const save = async () => {
    if (!title.trim()) {
      toast('Isi judul perbaikan.', true);
      return;
    }
    setBusy(true);
    try {
      const roomNo = Math.max(0, Math.min(16, Number(room) || 0));
      let financeId = existing?.financeId || '';
      if (willRecord) {
        const fin = await call<{ id?: string }>('saveFinance', {
          date,
          type: 'Pengeluaran',
          category: 'Perbaikan & perawatan',
          room: roomNo || '',
          party: '',
          amount: costNum,
          method: 'Tunai',
          account: 'Kas Tunai',
          notes: `Perbaikan: ${title.trim()}`,
        });
        financeId = fin?.id || '';
      }
      await call('saveRepair', {
        id: existing?.id || '',
        title: title.trim(),
        detail: detail.trim(),
        room: roomNo,
        date: date.trim(),
        status,
        cost: costNum,
        financeId,
      });
      toast(willRecord ? `Perbaikan disimpan, biaya ${formatRp(costNum)} tercatat di Keuangan.` : 'Perbaikan disimpan.');
      refresh(true);
      router.back();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan perbaikan.', true);
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert('Hapus laporan ini?', existing?.title || '', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await call('deleteRepair', existing?.id);
            toast('Laporan perbaikan dihapus.');
            refresh(true);
            router.back();
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Gagal menghapus.', true);
          }
        },
      },
    ]);

  return (
    <Screen>
      <Field label="Judul" value={title} onChangeText={setTitle} placeholder="Contoh: Keran kamar mandi bocor" />
      <Field label="Kamar (kosongkan untuk area umum)" value={room} onChangeText={setRoom} keyboardType="number-pad" maxLength={2} />
      {Number(room) > 0 ? (
        <P muted size={13}>
          Kamar {padRoom(Number(room))}
        </P>
      ) : null}
      <Field label="Detail" value={detail} onChangeText={setDetail} multiline placeholder="Apa yang rusak, siapa yang mengerjakan..." />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Label>Status</Label>
      <Chips<Status>
        value={status}
        onChange={setStatus}
        options={[
          { value: 'Baru', label: 'Baru' },
          { value: 'Dikerjakan', label: 'Dikerjakan' },
          { value: 'Selesai', label: 'Selesai' },
        ]}
      />
      <Field label="Biaya (Rp)" value={cost} onChangeText={setCost} keyboardType="number-pad" placeholder="0" />
      {existing?.financeId ? (
        <P muted size={13}>
          Biaya sudah tercatat di Keuangan ({existing.financeId}).
        </P>
      ) : (
        <SwitchRow label="Catat biaya ke Keuangan saat Selesai (Kas Tunai)" value={recordCost} onChange={setRecordCost} />
      )}
      <Btn title="Simpan" onPress={save} busy={busy} />
      {existing ? <Btn tone="danger" title="Hapus laporan" onPress={remove} /> : null}
    </Screen>
  );
}

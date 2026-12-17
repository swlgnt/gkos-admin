import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Btn, Chips, Field, Label, P, Screen } from '../components/ui';
import { useApp } from '../lib/store';

type Zone = 'tenant' | 'admin';

const TEMPLATES: { label: string; text: string }[] = [
  {
    label: 'Pemadaman listrik',
    text: 'Info untuk penghuni G Kost: akan ada pemadaman listrik dari PLN pada [tanggal] pukul [jam]. Mohon simpan pekerjaan dan isi daya HP lebih dulu. Terima kasih.',
  },
  {
    label: 'Kerja bakti',
    text: 'Halo penghuni G Kost, kita akan kerja bakti membersihkan area bersama pada [hari, tanggal] pukul [jam]. Mohon partisipasinya. Terima kasih.',
  },
  {
    label: 'Pengingat bayar',
    text: 'Pengingat ramah: pembayaran sewa bulan ini mohon diselesaikan sebelum tanggal jatuh tempo masing-masing. Rekening resmi ada di halaman Kamar saya. Terima kasih.',
  },
  {
    label: 'Air mati',
    text: 'Info untuk penghuni G Kost: aliran air sementara mati pada [tanggal] pukul [jam] karena perbaikan. Mohon menampung air secukupnya. Terima kasih.',
  },
];

export default function Announce() {
  const { act } = useApp();
  const [zone, setZone] = useState<Zone>('tenant');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const send = () => {
    if (!msg.trim()) return;
    if (/\[[^\]]+\]/.test(msg)) {
      Alert.alert('Masih ada [isian]', 'Ganti teks dalam kurung siku dengan info sebenarnya sebelum dikirim.');
      return;
    }
    Alert.alert(
      `Kirim ke Grup ${zone === 'tenant' ? 'Penghuni' : 'Admin'}?`,
      msg.trim().slice(0, 300),
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Kirim',
          onPress: async () => {
            setBusy(true);
            const ok = await act(
              `Pengumuman terkirim ke Grup ${zone === 'tenant' ? 'Penghuni' : 'Admin'}.`,
              'sendFonnteGroupAnnouncement',
              zone,
              msg.trim(),
              ''
            );
            setBusy(false);
            if (ok) setMsg('');
          },
        },
      ]
    );
  };

  return (
    <Screen>
      <P muted>Dikirim lewat bot WhatsApp (Fonnte) ke grup yang sudah diatur di panel web.</P>
      <Label>Tujuan</Label>
      <Chips<Zone>
        value={zone}
        onChange={setZone}
        options={[
          { value: 'tenant', label: 'Grup Penghuni' },
          { value: 'admin', label: 'Grup Admin' },
        ]}
      />
      <Label>Template cepat</Label>
      <Chips value="" onChange={(t) => setMsg(TEMPLATES.find((x) => x.label === t)?.text || '')} options={TEMPLATES.map((t) => ({ value: t.label, label: t.label }))} />
      <Field label="Isi pengumuman" value={msg} onChangeText={setMsg} multiline placeholder="Tulis pengumuman..." />
      <Btn title="Kirim pengumuman" onPress={send} busy={busy} disabled={!msg.trim()} />
    </Screen>
  );
}

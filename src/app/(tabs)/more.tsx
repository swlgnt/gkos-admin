import { router, type Href } from 'expo-router';
import React from 'react';
import { Linking } from 'react-native';
import { Badge, Card, P, Row, Screen } from '../../components/ui';
import { API_BASE } from '../../lib/api';
import { useApp } from '../../lib/store';

function Item({ title, desc, href, badge }: { title: string; desc: string; href: Href; badge?: number }) {
  return (
    <Card onPress={() => router.push(href)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <P bold>{title}</P>
        {badge ? <Badge text={String(badge)} tone="amber" /> : null}
      </Row>
      <P muted size={13}>
        {desc}
      </P>
    </Card>
  );
}

export default function More() {
  const { account } = useApp();
  const fbNew = (account?.feedbacks || []).filter((f) => f.status === 'Baru').length;
  const repairsOpen = (account?.repairs || []).filter((r) => r.status !== 'Selesai').length;
  return (
    <Screen>
      <Item title="Catat keuangan" desc="Pemasukan atau pengeluaran, langsung masuk Buku Besar." href="/finance-new" />
      <Item title="Laporan perbaikan" desc="Keran, AC, lampu, dan perbaikan lain beserta biayanya." href="/repairs" badge={repairsOpen} />
      <Item title="Kalender hunian" desc="Kapan tiap kamar terisi, kosong, dan siapa yang akan keluar." href="/calendar" />
      <Item title="Pengumuman grup WA" desc="Kirim info ke grup penghuni atau grup admin lewat Fonnte." href="/announce" />
      <Item title="Kritik & saran" desc="Masukan anonim dari penghuni." href="/feedback" badge={fbNew} />
      <Item title="Pengaturan aplikasi" desc="Notifikasi, PIN, perangkat terdaftar, keluar." href="/settings" />
      <Card onPress={() => Linking.openURL(`${API_BASE}/admin`)}>
        <P bold>Buka panel admin web</P>
        <P muted size={13}>
          Untuk pengaturan lengkap: Sale, promo, tema, bot, pengguna, dan buku besar.
        </P>
      </Card>
    </Screen>
  );
}

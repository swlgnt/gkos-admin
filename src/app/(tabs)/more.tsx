import { router } from 'expo-router';
import React from 'react';
import { Linking, Platform, View } from 'react-native';
import { Badge, Card, H2, ListItem, P, Screen, SwitchRow } from '../../components/ui';
import { API_BASE } from '../../lib/api';
import { useApp } from '../../lib/store';
import { setTabVisible, TAB_CHOICES, useHiddenTabs } from '../../lib/tabPrefs';
import { currentVersionLabel, openUpdate } from '../../lib/update';

export default function More() {
  const { account, update, toast } = useApp();
  const { hidden } = useHiddenTabs();
  const fbNew = (account?.feedbacks || []).filter((f) => f.status === 'Baru').length;
  const repairsOpen = (account?.repairs || []).filter((r) => r.status !== 'Selesai').length;
  return (
    <Screen tabScreen title="Lainnya">
      {update ? (
        <ListItem
          icon="cloud-download-outline"
          tone="violet"
          title={`Pembaruan tersedia: ${update.version} (build ${update.build})`}
          subtitle="Ketuk untuk memperbarui"
          onPress={() => openUpdate(update)}
        />
      ) : null}

      <H2>Pesan & pengumuman</H2>
      <ListItem icon="logo-whatsapp" tone="green" title="Template WA" subtitle="Semua template dari web, sesuai kondisi kamar. Pratinjau lalu salin." onPress={() => router.push('/templates')} />
      <ListItem icon="megaphone-outline" tone="amber" title="Pengumuman grup WA" subtitle="Kirim ke Grup Penghuni atau Grup Admin lewat bot." onPress={() => router.push('/announce')} />
      <ListItem
        icon="chatbubble-ellipses-outline"
        tone="sky"
        title="Kritik & saran"
        subtitle="Masukan anonim dari penghuni."
        right={fbNew ? <Badge text={String(fbNew)} tone="amber" /> : undefined}
        onPress={() => router.push('/feedback')}
      />

      <H2>Pengelolaan</H2>
      <ListItem icon="wallet-outline" tone="green" title="Keuangan" subtitle="Ringkasan, grafik, tunggakan, daftar transaksi." onPress={() => router.push('/keuangan')} />
      <ListItem icon="add-circle-outline" tone="green" title="Catat keuangan" subtitle="Pemasukan atau pengeluaran ke Buku Besar." onPress={() => router.push('/finance-new')} />
      <ListItem
        icon="construct-outline"
        tone="sky"
        title="Laporan perbaikan"
        subtitle="Kerusakan kamar & biaya perbaikan."
        right={repairsOpen ? <Badge text={String(repairsOpen)} tone="amber" /> : undefined}
        onPress={() => router.push('/repairs')}
      />
      <ListItem icon="calendar-outline" tone="violet" title="Kalender hunian" subtitle="Kapan kamar terisi, kosong, dan siapa yang keluar." onPress={() => router.push('/calendar')} />

      <H2>Tab di bawah</H2>
      <Card style={{ gap: 4 }}>
        {TAB_CHOICES.map((t) => (
          <SwitchRow
            key={t.name}
            label={`${t.title}  ·  ${t.note}`}
            value={!hidden.includes(t.name)}
            onChange={async (v) => {
              const ok = await setTabVisible(t.name, v);
              if (!ok) toast('Sisakan minimal satu tab selain Lainnya.', true);
            }}
          />
        ))}
        <P muted size={12}>
          {Platform.OS === 'ios'
            ? 'Di iOS, tampilkan maksimal 5 tab agar bar Liquid Glass tetap penuh tanpa menu More.'
            : 'Tab Lainnya selalu tampil. Tab yang disembunyikan tetap bisa dibuka lewat notifikasi dan tautan di dalam aplikasi.'}
        </P>
      </Card>

      <H2>Aplikasi</H2>
      <ListItem icon="globe-outline" tone="green" title="Beranda Web" subtitle="Lihat tampilan depan griyakos.vercel.app." onPress={() => router.push('/web')} />
      <ListItem icon="settings-outline" tone="soft" title="Pengaturan aplikasi" subtitle="Notifikasi, PIN, perangkat, pembaruan." onPress={() => router.push('/settings')} />
      <ListItem icon="desktop-outline" tone="soft" title="Panel admin web" subtitle="Sale, promo, tema, bot, pengguna, buku besar." onPress={() => Linking.openURL(`${API_BASE}/admin`)} />
      <View style={{ alignItems: 'center', paddingTop: 6 }}>
        <P muted size={12}>
          G Kost Admin {currentVersionLabel()}
        </P>
      </View>
    </Screen>
  );
}

import { router } from 'expo-router';
import React from 'react';
import { Linking, View } from 'react-native';
import { Badge, H2, ListItem, P, Screen } from '../../components/ui';
import { API_BASE } from '../../lib/api';
import { useApp } from '../../lib/store';
import { currentVersionLabel } from '../../lib/update';
import { summarizeTenantDeposits } from '../../shared/depositLedger';
import { formatRp } from '../../shared/format';

export default function More() {
  const { account, update, refresh } = useApp();
  const reminders = account?.settings;
  const reminderActive = reminders?.autoRemindActive ?? reminders?.autoRemindEnabled;
  const fbNew = (account?.feedbacks || []).filter((f) => f.status === 'Baru').length;
  const repairsOpen = (account?.repairs || []).filter((r) => r.status !== 'Selesai').length;
  const activeSales = (account?.settings?.roomSales || []).filter((s) => s.enabled).length;
  const pendingMgm = (account?.mgmClaims || []).filter((c) => c.status === 'PENDING').length;
  const pendingOrders = (account?.orders || []).filter(
    (o) => o.status === 'WAITING_TRANSFER' || o.status === 'WAITING_VERIFICATION'
  ).length;
  const emptyRooms = (account?.rooms || []).filter((r) => r.status === 'Kosong').length;
  const userCount = (account?.users || []).length;
  const depSummary = summarizeTenantDeposits(account?.tenantDeposits || [], account?.rooms || []);

  return (
    <Screen tabScreen tabName="more" title="Lainnya" onRefresh={() => refresh()}>
      {update ? (
        <ListItem
          icon="cloud-download-outline"
          tone="violet"
          title={`Pembaruan tersedia: ${update.version} (build ${update.build})`}
          subtitle={update.headline || 'Ketuk untuk lihat rincian & perbarui'}
          onPress={() => router.push('/update')}
        />
      ) : null}

      <H2>Aplikasi</H2>
      <ListItem
        icon="settings-outline"
        tone="green"
        title="Pengaturan aplikasi"
        subtitle="Urutan tab bawah (drag-and-drop), tampilan 3D & warna, notifikasi, PIN, perangkat, pembaruan."
        onPress={() => router.push('/settings')}
      />
      <ListItem
        icon="color-palette-outline"
        tone="violet"
        title="Tampilan & tema web global"
        subtitle="Atur layout Traveloka, Tiket, Trip, Mamikos, Cove & warna griyakos.vercel.app."
        onPress={() => router.push('/web-theme')}
      />
      <ListItem
        icon="globe-outline"
        tone="sky"
        title="Beranda Web"
        subtitle="Lihat tampilan depan griyakos.vercel.app."
        onPress={() => router.push('/web')}
      />
      <ListItem
        icon="desktop-outline"
        tone="soft"
        title="Panel admin web"
        subtitle="Pengaturan lengkap bot, pengguna, buku besar, dan jadwal di web."
        onPress={() => Linking.openURL(`${API_BASE}/admin`)}
      />

      <H2>Pengelolaan</H2>
      <ListItem
        icon="today-outline"
        tone="green"
        title="Hari ini"
        subtitle="Ringkasan harian, perlu tindakan, dan aksi cepat."
        onPress={() => router.push('/today')}
      />
      <ListItem
        icon="bed-outline"
        tone="green"
        title="Kamar"
        subtitle="Peta 16 kamar, status penghuni, dan tagihan."
        right={emptyRooms ? <Badge text={`${emptyRooms} kosong`} tone="soft" /> : undefined}
        onPress={() => router.push('/kamar')}
      />
      <ListItem
        icon="receipt-outline"
        tone="amber"
        title="Pesanan"
        subtitle="Pesanan masuk & verifikasi bukti transfer."
        right={pendingOrders ? <Badge text={`${pendingOrders} aktif`} tone="amber" /> : undefined}
        onPress={() => router.push('/pesanan')}
      />
      <ListItem
        icon="pricetag-outline"
        tone="amber"
        title="Harga & diskon kamar"
        subtitle="Atur tarif kamar & promo sale massal (bulk) atau satuan per kamar."
        right={activeSales ? <Badge text={`${activeSales} aktif`} tone="amber" /> : undefined}
        onPress={() => router.push('/room-pricing')}
      />
      <ListItem
        icon="gift-outline"
        tone="green"
        title="Member Get Member (MGM)"
        subtitle="Proses klaim potongan bulan depan / token listrik & atur lokasi banner."
        right={pendingMgm ? <Badge text={`${pendingMgm} menunggu`} tone="amber" /> : undefined}
        onPress={() => router.push('/mgm')}
      />
      <ListItem
        icon="people-outline"
        tone="sky"
        title="Pengguna & akun penghuni"
        subtitle="Sinkronkan penghuni kamar (email & WA-only) serta pantau masa akses pasca keluar."
        right={userCount ? <Badge text={String(userCount)} tone="soft" /> : undefined}
        onPress={() => router.push('/users')}
      />
      <ListItem icon="wallet-outline" tone="green" title="Keuangan" subtitle="Ringkasan, grafik, tunggakan, daftar transaksi." onPress={() => router.push('/finance')} />
      <ListItem
        icon="save-outline"
        tone="sky"
        title="Deposit penghuni"
        subtitle="Titipan sewa berikutnya: setor, pakai ke sewa, dan pengembalian."
        right={depSummary.totalHeldDeposit > 0 ? <Badge text={formatRp(depSummary.totalHeldDeposit)} tone="sky" /> : undefined}
        onPress={() => router.push('/deposits')}
      />
      <ListItem icon="add-circle-outline" tone="green" title="Catat keuangan" subtitle="Pemasukan atau pengeluaran ke Buku Besar." onPress={() => router.push('/finance-new')} />
      <ListItem
        icon="time-outline"
        tone="soft"
        title="Log aktivitas & audit"
        subtitle="Riwayat perubahan beserta asal (HP/Web/Bot), IP, dan perangkat."
        onPress={() => router.push('/audit-logs')}
      />
      <ListItem
        icon="construct-outline"
        tone="sky"
        title="Laporan perbaikan"
        subtitle="Kerusakan kamar & biaya perbaikan."
        right={repairsOpen ? <Badge text={String(repairsOpen)} tone="amber" /> : undefined}
        onPress={() => router.push('/repairs')}
      />
      <ListItem icon="calendar-outline" tone="violet" title="Kalender hunian" subtitle="Kapan kamar terisi, kosong, dan siapa yang keluar." onPress={() => router.push('/calendar')} />

      <H2>Pesan & pengumuman</H2>
      <ListItem
        icon="alarm-outline"
        tone="amber"
        title="Pengingat pembayaran"
        subtitle="Atur WA, email dan rekap Telegram."
        right={<Badge text={reminderActive ? `Aktif · ${String(reminders?.autoRemindHour ?? 9).padStart(2, '0')}:00` : 'Nonaktif'} tone={reminderActive ? 'green' : 'soft'} />}
        onPress={() => router.push('/auto-remind')}
      />
      <ListItem
        icon="logo-whatsapp"
        tone="green"
        title="Pesan & pengumuman WA"
        subtitle="Grup Penghuni, Grup Admin & Personal. Salin, kirim bot, atau kirim WA."
        onPress={() => router.push('/templates')}
      />
      <ListItem
        icon="chatbubble-ellipses-outline"
        tone="sky"
        title="Kritik & saran"
        subtitle="Masukan anonim dari penghuni."
        right={fbNew ? <Badge text={String(fbNew)} tone="amber" /> : undefined}
        onPress={() => router.push('/feedback')}
      />

      <View style={{ alignItems: 'center', paddingTop: 6 }}>
        <P muted size={12}>
          G Kost Admin {currentVersionLabel()}
        </P>
      </View>
    </Screen>
  );
}

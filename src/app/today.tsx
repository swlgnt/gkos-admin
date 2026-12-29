import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassSurface } from '../components/glass';
import { Badge, C, Card, H2, Hero, ListItem, P, Row, Screen, Tile, type IconName, type Tone5 } from '../components/ui';
import { backendIsOutdated } from '../lib/api';
import { monthLabel, monthSummary, needsBilling, sortedRooms } from '../lib/derive';
import { useApp } from '../lib/store';
import { resolveTabRoute, useTabPrefs, type TabName } from '../lib/tabPrefs';
import { useAppTheme } from '../lib/theme';
import { getThemeChartColors } from '../lib/themePresets';
import { formatRp, todayWibIso } from '../shared/format';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function todayLabel() {
  const iso = todayWibIso();
  const d = new Date(`${iso}T12:00:00+07:00`);
  return `${DAYS.at(d.getUTCDay())}, ${Number(iso.slice(8))} ${MONTHS.at(Number(iso.slice(5, 7)) - 1)} ${iso.slice(0, 4)}`;
}

function HeroStat({ n, label, dot, onPress }: { n: number; label: string; dot: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Lihat kamar ${label}`}
      onPress={onPress}
      style={({ pressed }) => [hs.stat, pressed && { opacity: 0.78 }]}
    >
      <Text style={hs.statN}>{n}</Text>
      <View style={hs.statRow}>
        <View style={[hs.statDot, { backgroundColor: dot }]} />
        <Text style={hs.statL}>{label}</Text>
      </View>
    </Pressable>
  );
}

function Todo({ count, text, icon, tone, onPress }: { count: number; text: string; icon: IconName; tone: Tone5; onPress: () => void }) {
  if (!count) return null;
  return <ListItem icon={icon} tone={tone} title={text} right={<Badge text={String(count)} tone={tone} />} onPress={onPress} />;
}

export default function Today({
  tabScreen,
  tabName,
}: {
  tabScreen?: boolean;
  tabName?: TabName;
} = {}) {
  const { account, refresh, lastSync, pulse, email, adminName, update } = useApp();
  const { colors } = useAppTheme();
  const chart = getThemeChartColors(colors);
  const { hidden } = useTabPrefs();
  const [finScope, setFinScope] = useState<'all' | 'month'>('all');
  const thisMonth = todayWibIso().slice(0, 7);
  const finPeriod = finScope === 'all' ? 'all' : thisMonth;
  const sum = monthSummary(account, finPeriod);

  const orders = account?.orders || [];
  const rooms = sortedRooms(account);
  const waitingProof = orders.filter((o) => o.status === 'WAITING_VERIFICATION').length;
  const waitingTransfer = orders.filter((o) => o.status === 'WAITING_TRANSFER').length;
  const billRooms = rooms.filter((r) => needsBilling(r, account)).length;
  const planReq = rooms.filter((r) => Number(r.pendingPlanMonths || 0) > 0).length;
  const fbNew = (account?.feedbacks || []).filter((f) => f.status === 'Baru').length;
  const repairsOpen = (account?.repairs || []).filter((r) => r.status !== 'Selesai').length;
  const pendingMgm = (account?.mgmClaims || []).filter((c) => c.status === 'PENDING').length;
  const allClear = !waitingProof && !waitingTransfer && !billRooms && !planReq && !fbNew && !repairsOpen && !pendingMgm;
  const hello = adminName ? adminName.split(' ')[0] : 'Admin';

  return (
    <Screen tabScreen={tabScreen} tabName={tabName} title={tabScreen ? 'Hari ini' : undefined} onRefresh={() => refresh()}>
      <Hero>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={[hs.date, { color: colors.mint }]}>{todayLabel()}</Text>
            <Text style={hs.hello} numberOfLines={1}>Halo, {hello}</Text>
          </View>
          <GlassSurface glassStyle="clear" tintColor="rgba(255,255,255,0.18)" style={hs.syncGlass} fallbackStyle={hs.syncFallback}>
            <View style={hs.liveDot} />
            <Text style={[hs.syncText, { color: '#FFFFFF' }]}>
              {lastSync ? new Date(lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'memuat'}
            </Text>
          </GlassSurface>
        </Row>
        <Text style={hs.email} numberOfLines={1}>Griya Kost Putri · {email}</Text>
        <View style={hs.stats}>
          <HeroStat n={sum.empty} label="Kosong" dot="#E5E7EB" onPress={() => router.push(resolveTabRoute('rooms', hidden, 'f=Kosong') as never)} />
          <HeroStat n={sum.booked} label="Dipesan" dot="#FBBF24" onPress={() => router.push(resolveTabRoute('rooms', hidden, 'f=Dipesan') as never)} />
          <HeroStat n={sum.occupied} label="Terisi" dot={colors.mint} onPress={() => router.push(resolveTabRoute('rooms', hidden, 'f=Terisi') as never)} />
        </View>
      </Hero>

      {update ? (
        <ListItem
          icon="cloud-download-outline"
          tone="violet"
          title={`Versi baru ${update.version} (build ${update.build}) tersedia`}
          subtitle={update.headline || 'Ketuk untuk lihat rincian & perbarui'}
          onPress={() => router.push('/update')}
        />
      ) : null}

      {pulse && backendIsOutdated(pulse.version) ? (
        <ListItem icon="warning-outline" tone="amber" title="Backend Apps Script masih versi lama" subtitle="Tempel Code.gs terbaru lalu Deploy versi baru." />
      ) : null}

      <H2>Perlu tindakan</H2>
      {!account ? <P muted>Memuat data kos...</P> : null}
      {account && allClear ? <ListItem icon="checkmark-done-circle-outline" tone="green" title="Semua beres" subtitle="Tidak ada yang perlu ditindaklanjuti sekarang." /> : null}
      <Todo count={waitingProof} icon="receipt-outline" tone="amber" text="Bukti transfer perlu diverifikasi" onPress={() => router.push(resolveTabRoute('orders', hidden, 'f=verif') as never)} />
      <Todo count={waitingTransfer} icon="time-outline" tone="sky" text="Pesanan menunggu transfer" onPress={() => router.push(resolveTabRoute('orders', hidden, 'f=transfer') as never)} />
      <Todo count={billRooms} icon="notifications-outline" tone="rose" text="Kamar perlu ditagih / diingatkan" onPress={() => router.push(resolveTabRoute('rooms', hidden, 'f=tagih') as never)} />
      <Todo count={planReq} icon="swap-horizontal-outline" tone="violet" text="Permintaan ubah paket" onPress={() => router.push(resolveTabRoute('rooms', hidden, 'f=paket') as never)} />
      <Todo count={pendingMgm} icon="gift-outline" tone="green" text="Klaim Member Get Member menunggu" onPress={() => router.push('/mgm')} />
      <Todo count={fbNew} icon="chatbubble-ellipses-outline" tone="amber" text="Kritik & saran baru" onPress={() => router.push('/feedback')} />
      <Todo count={repairsOpen} icon="construct-outline" tone="sky" text="Perbaikan belum selesai" onPress={() => router.push('/repairs')} />

      <H2
        action={
          <View style={[hs.scopeWrap, { backgroundColor: colors.soft, borderColor: colors.line }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: finScope === 'all' }}
              onPress={() => setFinScope('all')}
              style={[hs.scopeBtn, finScope === 'all' && { backgroundColor: colors.accent }]}
            >
              <Text style={[hs.scopeText, { color: finScope === 'all' ? '#FFFFFF' : colors.muted }]}>Semua</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: finScope === 'month' }}
              onPress={() => setFinScope('month')}
              style={[hs.scopeBtn, finScope === 'month' && { backgroundColor: colors.accent }]}
            >
              <Text style={[hs.scopeText, { color: finScope === 'month' ? '#FFFFFF' : colors.muted }]}>Bulan ini</Text>
            </Pressable>
          </View>
        }
      >
        {finScope === 'all' ? 'Keuangan · Semua' : `Keuangan ${monthLabel(thisMonth)}`}
      </H2>
      <Card onPress={() => router.push(resolveTabRoute('keuangan', hidden) as never)}>
        <View style={hs.money}>
          <View style={[hs.moneyBox, { backgroundColor: chart.incomeSoft }]}>
            <Row>
              <Ionicons name="arrow-down-circle" size={16} color={chart.income} />
              <Text style={[hs.moneyL, { color: colors.ink }]}>Pemasukan</Text>
            </Row>
            <Text style={[hs.moneyN, { color: chart.income }]}>{formatRp(sum.income)}</Text>
          </View>
          <View style={[hs.moneyBox, { backgroundColor: chart.expenseSoft }]}>
            <Row>
              <Ionicons name="arrow-up-circle" size={16} color={chart.expense} />
              <Text style={[hs.moneyL, { color: colors.ink }]}>Pengeluaran</Text>
            </Row>
            <Text style={[hs.moneyN, { color: chart.expense }]}>{formatRp(sum.expense)}</Text>
          </View>
        </View>
        <View style={hs.netRow}>
          <Text style={[hs.netL, { color: colors.muted }]}>Selisih</Text>
          <Text style={[hs.netN, { color: sum.net >= 0 ? chart.income : colors.rose }]}>{formatRp(sum.net)}</Text>
        </View>
        <Row style={{ justifyContent: 'flex-end', gap: 4, paddingTop: 2 }}>
          <Text style={[hs.link, { color: colors.accent }]}>Buka Keuangan</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.accent} />
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <P muted>Tunggakan saat ini ({sum.outstandingRooms} kamar)</P>
          <P bold color={sum.outstanding ? colors.rose : colors.accent}>
            {formatRp(sum.outstanding)}
          </P>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <P muted>Tingkat hunian</P>
          <P bold>
            {sum.occupancyPct}% ({sum.occupied + sum.booked}/{rooms.length || 16})
          </P>
        </Row>
        <View style={[hs.track, { backgroundColor: colors.soft }]}>
          <View style={[hs.fill, { width: `${sum.occupancyPct}%`, backgroundColor: colors.accent2 }]} />
        </View>
      </Card>

      <H2>Aksi cepat</H2>
      <View style={hs.tiles}>
        <Tile icon="add-circle-outline" title="Catat keuangan" onPress={() => router.push('/finance-new')} />
        <Tile icon="construct-outline" tone="sky" title="Lapor perbaikan" onPress={() => router.push('/repair/baru')} />
        <Tile icon="calendar-outline" tone="violet" title="Kalender hunian" onPress={() => router.push('/calendar')} />
        <Tile icon="logo-whatsapp" tone="amber" title="Pesan & WA" onPress={() => router.push('/templates')} />
      </View>
    </Screen>
  );
}

const hs = StyleSheet.create({
  date: { color: C.mint, fontSize: 12, fontWeight: '500' },
  hello: { color: '#FFFFFF', fontSize: 22, lineHeight: 28, fontWeight: '700', marginTop: 2 },
  email: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  syncGlass: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  syncFallback: { backgroundColor: 'rgba(255,255,255,0.16)' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6EE7B7' },
  syncText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', gap: 8, marginTop: 4 },
  stat: { flex: 1, minHeight: 44, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 12, gap: 4 },
  statN: { color: '#FFFFFF', fontSize: 24, lineHeight: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statDot: { width: 6, height: 6, borderRadius: 3 },
  statL: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '500' },
  link: { color: C.accent2, fontWeight: '600', fontSize: 13 },
  scopeWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, padding: 2, borderWidth: 1, gap: 2 },
  scopeBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  scopeText: { fontSize: 12, fontWeight: '700' },
  periodTitle: { fontSize: 12, fontWeight: '600', color: C.muted },
  money: { flexDirection: 'row', gap: 8 },
  moneyBox: { flex: 1, borderRadius: 12, padding: 12, gap: 4 },
  moneyL: { fontSize: 12, fontWeight: '600', color: C.ink },
  moneyN: { fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  netRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 },
  netL: { fontSize: 13, color: C.muted, fontWeight: '500' },
  netN: { fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sep: { height: 1, backgroundColor: C.line, marginVertical: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.accent2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

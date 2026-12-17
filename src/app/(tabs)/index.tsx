import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FinanceChart } from '../../components/FinanceChart';
import { Badge, C, Card, Chips, H2, Hero, ListItem, P, Row, Screen, Tile, type IconName, type Tone5 } from '../../components/ui';
import { backendIsOutdated } from '../../lib/api';
import {
  categoryBreakdown,
  financeMonths,
  monthLabel,
  monthlySeries,
  monthSummary,
  needsBilling,
  sortedRooms,
} from '../../lib/derive';
import { useApp } from '../../lib/store';
import { openUpdate } from '../../lib/update';
import { formatRp, todayWibIso } from '../../shared/format';

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function todayLabel() {
  const iso = todayWibIso();
  const d = new Date(`${iso}T12:00:00+07:00`);
  return `${DAYS.at(d.getUTCDay())}, ${Number(iso.slice(8))} ${MONTHS.at(Number(iso.slice(5, 7)) - 1)} ${iso.slice(0, 4)}`;
}

function HeroStat({ n, label, dot }: { n: number; label: string; dot: string }) {
  return (
    <View style={hs.stat}>
      <Text style={hs.statN}>{n}</Text>
      <View style={hs.statRow}>
        <View style={[hs.statDot, { backgroundColor: dot }]} />
        <Text style={hs.statL}>{label}</Text>
      </View>
    </View>
  );
}

function Todo({ count, text, icon, tone, onPress }: { count: number; text: string; icon: IconName; tone: Tone5; onPress: () => void }) {
  if (!count) return null;
  return <ListItem icon={icon} tone={tone} title={text} right={<Badge text={String(count)} tone={tone} />} onPress={onPress} />;
}

export default function Today() {
  const { account, refresh, lastSync, pulse, email, adminName, update } = useApp();
  const months = useMemo(() => financeMonths(account), [account]);
  const [period, setPeriod] = useState<string>(todayWibIso().slice(0, 7));
  const series = useMemo(() => monthlySeries(account, [...months].reverse()), [account, months]);
  const sum = monthSummary(account, period);
  const topIn = categoryBreakdown(account, period, 'Pemasukan');
  const topOut = categoryBreakdown(account, period, 'Pengeluaran');

  const orders = account?.orders || [];
  const rooms = sortedRooms(account);
  const waitingProof = orders.filter((o) => o.status === 'WAITING_VERIFICATION').length;
  const waitingTransfer = orders.filter((o) => o.status === 'WAITING_TRANSFER').length;
  const billRooms = rooms.filter((r) => needsBilling(r, account)).length;
  const planReq = rooms.filter((r) => Number(r.pendingPlanMonths || 0) > 0).length;
  const fbNew = (account?.feedbacks || []).filter((f) => f.status === 'Baru').length;
  const repairsOpen = (account?.repairs || []).filter((r) => r.status !== 'Selesai').length;
  const allClear = !waitingProof && !waitingTransfer && !billRooms && !planReq && !fbNew && !repairsOpen;
  const hello = adminName ? adminName.split(' ')[0] : 'admin';

  return (
    <Screen onRefresh={() => refresh()}>
      <Hero>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={hs.date}>{todayLabel()}</Text>
            <Text style={hs.hello}>Halo, {hello} 👋</Text>
          </View>
          <View style={hs.sync}>
            <Ionicons name="cloud-done-outline" size={14} color={C.mint} />
            <Text style={hs.syncText}>
              {lastSync ? new Date(lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'memuat'}
            </Text>
          </View>
        </Row>
        <Text style={hs.email}>{email}</Text>
        <View style={hs.stats}>
          <HeroStat n={sum.empty} label="Kosong" dot="#E5E7EB" />
          <HeroStat n={sum.booked} label="Dipesan" dot="#FBBF24" />
          <HeroStat n={sum.occupied} label="Terisi" dot={C.mint} />
        </View>
      </Hero>

      {update ? (
        <ListItem
          icon="cloud-download-outline"
          tone="violet"
          title={`Versi baru ${update.version} (build ${update.build}) tersedia`}
          subtitle="Ketuk untuk memperbarui aplikasi"
          onPress={() => openUpdate(update)}
        />
      ) : null}

      {pulse && backendIsOutdated(pulse.version) ? (
        <ListItem icon="warning-outline" tone="amber" title="Backend Apps Script masih versi lama" subtitle="Tempel Code.gs terbaru lalu Deploy versi baru." />
      ) : null}

      <H2>Perlu tindakan</H2>
      {!account ? <P muted>Memuat data kos...</P> : null}
      {account && allClear ? <ListItem icon="checkmark-done-circle-outline" tone="green" title="Semua beres" subtitle="Tidak ada yang perlu ditindaklanjuti sekarang." /> : null}
      <Todo count={waitingProof} icon="receipt-outline" tone="amber" text="Bukti transfer perlu diverifikasi" onPress={() => router.push('/orders?f=verif')} />
      <Todo count={waitingTransfer} icon="time-outline" tone="sky" text="Pesanan menunggu transfer" onPress={() => router.push('/orders?f=transfer')} />
      <Todo count={billRooms} icon="notifications-outline" tone="rose" text="Kamar perlu ditagih / diingatkan" onPress={() => router.push('/rooms?f=tagih')} />
      <Todo count={planReq} icon="swap-horizontal-outline" tone="violet" text="Permintaan ubah paket" onPress={() => router.push('/rooms?f=paket')} />
      <Todo count={fbNew} icon="chatbubble-ellipses-outline" tone="amber" text="Kritik & saran baru" onPress={() => router.push('/feedback')} />
      <Todo count={repairsOpen} icon="construct-outline" tone="sky" text="Perbaikan belum selesai" onPress={() => router.push('/repairs')} />

      <H2>Ringkasan keuangan</H2>
      <Chips
        scroll
        value={period}
        onChange={setPeriod}
        options={[...months.map((m) => ({ value: m, label: monthLabel(m) })), { value: 'all', label: 'Semua bulan' }]}
      />
      <Card>
        <Text style={hs.periodTitle}>{monthLabel(period)}</Text>
        <View style={hs.money}>
          <View style={[hs.moneyBox, { backgroundColor: C.accentSoft }]}>
            <Row>
              <Ionicons name="arrow-down-circle" size={16} color={C.accent2} />
              <Text style={hs.moneyL}>Pemasukan</Text>
            </Row>
            <Text style={[hs.moneyN, { color: C.accent }]}>{formatRp(sum.income)}</Text>
          </View>
          <View style={[hs.moneyBox, { backgroundColor: C.amberSoft }]}>
            <Row>
              <Ionicons name="arrow-up-circle" size={16} color={C.amber} />
              <Text style={hs.moneyL}>Pengeluaran</Text>
            </Row>
            <Text style={[hs.moneyN, { color: C.amber }]}>{formatRp(sum.expense)}</Text>
          </View>
        </View>
        <View style={hs.netRow}>
          <Text style={hs.netL}>Selisih</Text>
          <Text style={[hs.netN, { color: sum.net >= 0 ? C.accent : C.rose }]}>{formatRp(sum.net)}</Text>
        </View>
        {topIn.length || topOut.length ? <View style={hs.sep} /> : null}
        {topIn.map((c) => (
          <Row key={`i-${c.category}`} style={{ justifyContent: 'space-between' }}>
            <P size={13} muted>
              + {c.category}
            </P>
            <P size={13} bold>
              {formatRp(c.amount)}
            </P>
          </Row>
        ))}
        {topOut.map((c) => (
          <Row key={`o-${c.category}`} style={{ justifyContent: 'space-between' }}>
            <P size={13} muted>
              − {c.category}
            </P>
            <P size={13} bold>
              {formatRp(c.amount)}
            </P>
          </Row>
        ))}
      </Card>

      <Card>
        <P bold>Grafik pemasukan & pengeluaran</P>
        {series.length ? (
          <FinanceChart data={series} selected={period} onSelect={setPeriod} />
        ) : (
          <P muted>Belum ada data keuangan.</P>
        )}
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <P muted>Tunggakan saat ini ({sum.outstandingRooms} kamar)</P>
          <P bold color={sum.outstanding ? C.rose : C.accent}>
            {formatRp(sum.outstanding)}
          </P>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <P muted>Tingkat hunian</P>
          <P bold>
            {sum.occupancyPct}% ({sum.occupied + sum.booked}/{rooms.length || 16})
          </P>
        </Row>
        <View style={hs.track}>
          <View style={[hs.fill, { width: `${sum.occupancyPct}%` }]} />
        </View>
      </Card>

      <H2>Aksi cepat</H2>
      <View style={hs.tiles}>
        <Tile icon="wallet-outline" title="Catat keuangan" onPress={() => router.push('/finance-new')} />
        <Tile icon="construct-outline" tone="sky" title="Lapor perbaikan" onPress={() => router.push('/repair/baru')} />
        <Tile icon="calendar-outline" tone="violet" title="Kalender hunian" onPress={() => router.push('/calendar')} />
        <Tile icon="logo-whatsapp" tone="amber" title="Template WA" onPress={() => router.push('/templates')} />
      </View>
    </Screen>
  );
}

const hs = StyleSheet.create({
  date: { color: C.mint, fontSize: 13, fontWeight: '600' },
  hello: { color: '#FFFFFF', fontSize: 24, lineHeight: 31, fontWeight: '800', marginTop: 2 },
  email: { color: 'rgba(236,253,245,0.75)', fontSize: 12 },
  sync: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  syncText: { color: C.mint, fontSize: 12, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 6 },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 16, paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  statN: { color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontWeight: '800' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statDot: { width: 8, height: 8, borderRadius: 4 },
  statL: { color: C.mintSoft, fontSize: 13, fontWeight: '600' },
  periodTitle: { fontSize: 13, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  money: { flexDirection: 'row', gap: 10 },
  moneyBox: { flex: 1, borderRadius: 14, padding: 12, gap: 6 },
  moneyL: { fontSize: 12, fontWeight: '700', color: C.ink },
  moneyN: { fontSize: 17, lineHeight: 22, fontWeight: '800' },
  netRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 },
  netL: { fontSize: 14, color: C.muted, fontWeight: '600' },
  netN: { fontSize: 18, lineHeight: 24, fontWeight: '800' },
  sep: { height: 1, backgroundColor: C.line, marginVertical: 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: C.accent2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});

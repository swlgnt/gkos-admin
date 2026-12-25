import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FinanceChart } from '../components/FinanceChart';
import { Btn, C, Card, Chips, Empty, H2, IconBubble, P, Row, s as ui, Screen, type IconName, type Tone5 } from '../components/ui';
import { billingOf, categoryBreakdown, financeMonths, monthLabel, monthlySeries, monthSummary, sortedRooms } from '../lib/derive';
import { summarizeTenantDeposits } from '../shared/depositLedger';
import { useApp } from '../lib/store';
import type { TabName } from '../lib/tabPrefs';
import { useAppTheme } from '../lib/theme';
import { getThemeChartColors, type AppPaletteColors, type ThemeChartColors } from '../lib/themePresets';
import { fmtDate, formatRp, padRoom, todayWibIso } from '../shared/format';
import type { FinanceRecord } from '../shared/types';

type TxFilter = 'all' | 'in' | 'out' | 'other';
const PAGE = 30;

function txLook(
  f: FinanceRecord,
  colors: AppPaletteColors,
  chart: ThemeChartColors
): { icon: IconName; tone: Tone5; sign: string; color: string; bubbleBg?: string } {
  if (f.type === 'Pemasukan') {
    return { icon: 'arrow-down', tone: 'green', sign: '+', color: chart.income, bubbleBg: chart.incomeSoft };
  }
  if (f.type === 'Pengeluaran') {
    return { icon: 'arrow-up', tone: 'amber', sign: '−', color: chart.expense, bubbleBg: chart.expenseSoft };
  }
  if (f.type === 'Pindah Buku') return { icon: 'swap-horizontal', tone: 'sky', sign: '', color: colors.sky };
  if (f.type === 'Modal') return { icon: 'add', tone: 'violet', sign: '+', color: colors.violet };
  return { icon: 'remove', tone: 'violet', sign: '−', color: colors.violet };
}

function CategoryBars({
  title,
  rows,
  color,
  trackColor,
  titleColor,
}: {
  title: string;
  rows: { category: string; amount: number }[];
  color: string;
  trackColor: string;
  titleColor: string;
}) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <View style={{ gap: 8 }}>
      <Text style={[ks.catTitle, { color: titleColor }]}>{title}</Text>
      {rows.map((r) => (
        <View key={r.category} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P size={13} numberOfLines={1} style={{ flex: 1 }}>
              {r.category}
            </P>
            <P size={13} bold>
              {formatRp(r.amount)}
            </P>
          </Row>
          <View style={[ks.track, { backgroundColor: trackColor }]}>
            <View style={[ks.fill, { width: `${Math.max(3, (r.amount / max) * 100)}%`, backgroundColor: color }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function Finance({
  tabScreen,
  tabName,
}: {
  tabScreen?: boolean;
  tabName?: TabName;
} = {}) {
  const { account, refresh } = useApp();
  const { colors } = useAppTheme();
  const chart = getThemeChartColors(colors);
  const months = useMemo(() => financeMonths(account), [account]);
  const [period, setPeriod] = useState<string>(todayWibIso().slice(0, 7));
  const [txFilter, setTxFilter] = useState<TxFilter>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const series = useMemo(() => monthlySeries(account, [...months].reverse()), [account, months]);
  const sum = monthSummary(account, period);
  const catIn = categoryBreakdown(account, period, 'Pemasukan', 6);
  const catOut = categoryBreakdown(account, period, 'Pengeluaran', 6);
  const depSummary = useMemo(
    () => summarizeTenantDeposits(account?.tenantDeposits || [], account?.rooms || []),
    [account]
  );

  const arrears = useMemo(
    () =>
      sortedRooms(account)
        .map((r) => ({ r, rem: billingOf(r).remaining }))
        .filter((x) => x.r.status !== 'Kosong' && x.rem > 0)
        .sort((a, b) => b.rem - a.rem),
    [account]
  );

  const txs = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (account?.finances || [])
      .filter((f) => period === 'all' || String(f.date || '').startsWith(period))
      .filter((f) => {
        if (txFilter === 'in') return f.type === 'Pemasukan';
        if (txFilter === 'out') return f.type === 'Pengeluaran';
        if (txFilter === 'other') return f.type !== 'Pemasukan' && f.type !== 'Pengeluaran';
        return true;
      })
      .filter((f) => {
        if (!needle) return true;
        const room = f.room ? `kamar ${f.room} ${padRoom(Number(f.room))}` : '';
        return [f.category, f.party, f.notes, f.method, f.account, f.type, room, String(f.amount)].join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  }, [account, period, txFilter, q]);

  return (
    <Screen tabScreen={tabScreen} tabName={tabName} title={tabScreen ? 'Keuangan' : undefined} onRefresh={() => refresh()}>
      <Chips
        scroll
        value={period}
        onChange={(v) => {
          setPeriod(v);
          setLimit(PAGE);
        }}
        options={[...months.map((m) => ({ value: m, label: monthLabel(m) })), { value: 'all', label: 'Semua bulan' }]}
      />

      <Card>
        <Text style={[ks.periodTitle, { color: colors.muted }]}>{monthLabel(period)}</Text>
        <View style={ks.money}>
          <View style={[ks.moneyBox, { backgroundColor: chart.incomeSoft }]}>
            <Row>
              <Ionicons name="arrow-down-circle" size={16} color={chart.income} />
              <Text style={[ks.moneyL, { color: colors.ink }]}>Pemasukan</Text>
            </Row>
            <Text style={[ks.moneyN, { color: chart.income }]}>{formatRp(sum.income)}</Text>
          </View>
          <View style={[ks.moneyBox, { backgroundColor: chart.expenseSoft }]}>
            <Row>
              <Ionicons name="arrow-up-circle" size={16} color={chart.expense} />
              <Text style={[ks.moneyL, { color: colors.ink }]}>Pengeluaran</Text>
            </Row>
            <Text style={[ks.moneyN, { color: chart.expense }]}>{formatRp(sum.expense)}</Text>
          </View>
        </View>
        <View style={ks.netRow}>
          <Text style={[ks.netL, { color: colors.muted }]}>Selisih</Text>
          <Text style={[ks.netN, { color: sum.net >= 0 ? chart.income : colors.rose }]}>{formatRp(sum.net)}</Text>
        </View>
      </Card>

      <Btn icon="add-circle-outline" title="Catat transaksi" onPress={() => router.push('/finance-new')} />
      <Btn
        tone="quiet"
        icon="save-outline"
        title={
          depSummary.totalHeldDeposit > 0
            ? `Dana deposit penghuni: ${formatRp(depSummary.totalHeldDeposit)} (${depSummary.activeTenantCount} kmr)`
            : 'Kelola deposit sewa penghuni'
        }
        onPress={() => router.push('/deposits')}
      />
      <Btn tone="quiet" icon="time-outline" title="Lihat log aktivitas & audit" onPress={() => router.push('/audit-logs')} />

      <Card>
        <P bold>Grafik pemasukan & pengeluaran</P>
        {series.length ? <FinanceChart data={series} selected={period} onSelect={setPeriod} /> : <P muted>Belum ada data keuangan.</P>}
      </Card>

      {catIn.length || catOut.length ? (
        <Card style={{ gap: 14 }}>
          <P bold>Per kategori</P>
          <CategoryBars title="Pemasukan" rows={catIn} color={chart.income} trackColor={colors.soft} titleColor={colors.muted} />
          <CategoryBars title="Pengeluaran" rows={catOut} color={chart.expense} trackColor={colors.soft} titleColor={colors.muted} />
        </Card>
      ) : null}

      <H2>Tunggakan saat ini</H2>
      {arrears.length ? (
        <Card style={{ gap: 0, paddingVertical: 6 }}>
          {arrears.map(({ r, rem }, i) => (
            <Pressable key={r.number} onPress={() => router.push(`/room/${r.number}`)} style={({ pressed }) => [ks.line, i > 0 && [ks.lineSep, { borderTopColor: colors.line }], pressed && { opacity: 0.7 }]}>
              <View style={[ks.roomChip, { backgroundColor: colors.roseSoft }]}>
                <Text style={[ks.roomChipText, { color: colors.rose }]}>{padRoom(r.number)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <P bold numberOfLines={1}>
                  {r.name || 'Penghuni'}
                </P>
                <P muted size={12}>
                  {r.status}
                </P>
              </View>
              <P bold color={colors.rose}>
                {formatRp(rem)}
              </P>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </Pressable>
          ))}
          <View style={[ks.line, ks.lineSep, { borderTopColor: colors.line }]}>
            <P muted style={{ flex: 1 }}>
              Total {arrears.length} kamar
            </P>
            <P bold color={colors.rose}>
              {formatRp(sum.outstanding)}
            </P>
          </View>
        </Card>
      ) : (
        <Empty icon="checkmark-circle-outline" text="Tidak ada tunggakan." />
      )}

      <H2>Transaksi</H2>
      <View style={[ui.input, { borderColor: colors.line, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 0 }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={q}
          onChangeText={(t) => {
            setQ(t);
            setLimit(PAGE);
          }}
          placeholder="Cari kategori, kamar, nama, catatan..."
          placeholderTextColor="#94A39B"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={{ flex: 1, fontSize: 16, color: colors.ink, minHeight: 46 }}
        />
      </View>
      <Chips<TxFilter>
        scroll
        value={txFilter}
        onChange={(v) => {
          setTxFilter(v);
          setLimit(PAGE);
        }}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'in', label: 'Pemasukan' },
          { value: 'out', label: 'Pengeluaran' },
          { value: 'other', label: 'Pindah buku, modal, prive' },
        ]}
      />
      {!txs.length ? <Empty icon="document-text-outline" text="Belum ada transaksi untuk pilihan ini." /> : null}
      {txs.length ? (
        <Card style={{ gap: 0, paddingVertical: 6 }}>
          {txs.slice(0, limit).map((f, i) => {
            const look = txLook(f, colors, chart);
            const meta = [fmtDate(f.date), f.room ? `Kamar ${padRoom(Number(f.room))}` : '', f.party, f.type === 'Pindah Buku' ? `${f.account} ke ${f.toAccount}` : f.account]
              .filter(Boolean)
              .join(' · ');
            return (
              <Pressable
                key={f.id}
                onPress={() => router.push({ pathname: '/finance-new', params: { id: f.id } })}
                style={({ pressed }) => [ks.line, i > 0 && [ks.lineSep, { borderTopColor: colors.line }], pressed && { opacity: 0.7 }]}
              >
                {look.bubbleBg ? (
                  <View style={{ width: 36, height: 36, borderRadius: 14, backgroundColor: look.bubbleBg, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={look.icon} size={18} color={look.color} />
                  </View>
                ) : (
                  <IconBubble name={look.icon} tone={look.tone} size={36} />
                )}
                <View style={{ flex: 1, gap: 1 }}>
                  <P bold numberOfLines={1}>
                    {f.category}
                  </P>
                  <P muted size={12} numberOfLines={2}>
                    {meta}
                  </P>
                </View>
                <Text style={[ks.amount, { color: look.color }]}>
                  {look.sign}
                  {formatRp(Number(f.amount) || 0)}
                </Text>
              </Pressable>
            );
          })}
        </Card>
      ) : null}
      {txs.length > limit ? <Btn tone="quiet" title={`Tampilkan lebih banyak (${txs.length - limit} lagi)`} onPress={() => setLimit((n) => n + PAGE)} /> : null}
    </Screen>
  );
}

const ks = StyleSheet.create({
  periodTitle: { fontSize: 13, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  money: { flexDirection: 'row', gap: 10 },
  moneyBox: { flex: 1, borderRadius: 14, padding: 12, gap: 6 },
  moneyL: { fontSize: 12, fontWeight: '700', color: C.ink },
  moneyN: { fontSize: 17, lineHeight: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  netRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 },
  netL: { fontSize: 14, color: C.muted, fontWeight: '600' },
  netN: { fontSize: 18, lineHeight: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  catTitle: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.soft, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  lineSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  roomChip: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.roseSoft, alignItems: 'center', justifyContent: 'center' },
  roomChipText: { color: C.rose, fontWeight: '800', fontSize: 13, lineHeight: 16, includeFontPadding: false, textAlignVertical: 'center' },
  amount: { fontSize: 14, lineHeight: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
});

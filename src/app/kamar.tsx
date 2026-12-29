import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Btn, C, Card, Chips, Empty, P, Row, Screen } from '../components/ui';
import { billingOf, docStateOf, graceLabel, needsBilling, sortedRooms } from '../lib/derive';
import { useApp } from '../lib/store';
import type { TabName } from '../lib/tabPrefs';
import { useAppTheme } from '../lib/theme';
import { calcLateFee } from '../shared/billing';
import { fmtDate, formatRp, padRoom, resolveDatePrecision } from '../shared/format';

type Filter = 'all' | 'Kosong' | 'Dipesan' | 'Terisi' | 'tagih' | 'paket';

const COLS = 8;
const GAP = 6;

export default function Kamar({
  tabScreen,
  tabName,
}: {
  tabScreen?: boolean;
  tabName?: TabName;
} = {}) {
  const { account, refresh } = useApp();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ f?: string }>();
  const [filter, setFilter] = useState<Filter>('all');
  const [gridW, setGridW] = useState(0);
  const cell = Math.floor((gridW - GAP * (COLS - 1)) / COLS);
  const statusColor: Record<string, string> = { Kosong: '#9CA3AF', Dipesan: '#D97706', Terisi: colors.accent2 };
  const activeSales = (account?.settings?.roomSales || []).filter((s) => s.enabled);

  useEffect(() => {
    if (params.f === 'tagih' || params.f === 'paket' || params.f === 'Kosong' || params.f === 'Dipesan' || params.f === 'Terisi' || params.f === 'all') {
      setFilter(params.f);
    }
  }, [params.f]);

  const graceDays = Number(account?.settings?.paymentGraceDays ?? 7);
  const continueRate = Number(account?.settings?.lateFeeContinuePerDay ?? 25000);
  const leaveRate = Number(account?.settings?.lateFeeLeavePerDay ?? 50000);

  const all = sortedRooms(account);
  const rooms = useMemo(
    () =>
      all.filter((r) => {
        if (filter === 'all') return true;
        if (filter === 'tagih') return needsBilling(r, account);
        if (filter === 'paket') return Number(r.pendingPlanMonths || 0) > 0;
        return r.status === filter;
      }),
    [all, account, filter]
  );

  return (
    <Screen tabScreen={tabScreen} tabName={tabName} title={tabScreen ? 'Kamar' : undefined} onRefresh={() => refresh()}>
      {/* Mini map of all 16 rooms */}
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <P bold>Peta kamar</P>
          <Pressable onPress={() => router.push('/calendar')} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="calendar-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>Kalender</Text>
          </Pressable>
        </Row>
        {/* Measured grid: 8 equal square cells per row, numbers centred. */}
        <View style={rs.grid} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
          {gridW
            ? all.map((r) => (
                <Pressable
                  key={r.number}
                  accessibilityRole="button"
                  accessibilityLabel={`Kamar ${padRoom(r.number)}, ${r.status}`}
                  onPress={() => router.push(`/room/${r.number}`)}
                  style={({ pressed }) => [rs.cell, { width: cell, height: cell, backgroundColor: statusColor[r.status] || colors.muted }, pressed && { opacity: 0.8 }]}
                >
                  <Text style={rs.cellText}>{padRoom(r.number)}</Text>
                </Pressable>
              ))
            : null}
        </View>
        <Row style={{ gap: 14 }}>
          {['Kosong', 'Dipesan', 'Terisi'].map((k) => (
            <Row key={k} style={{ gap: 5 }}>
              <View style={[rs.dot, { backgroundColor: statusColor[k] }]} />
              <P size={12} muted>
                {k}
              </P>
            </Row>
          ))}
        </Row>
      </Card>

      <Row style={{ gap: 8 }}>
        <Btn
          small
          tone="quiet"
          icon="cash-outline"
          title="Set Harga"
          style={{ flex: 1 }}
          onPress={() => router.push('/room-pricing?tab=price')}
        />
        <Btn
          small
          tone="quiet"
          icon="pricetag-outline"
          title={activeSales.length ? `Set Diskon (${activeSales.length})` : 'Set Diskon'}
          style={{ flex: 1 }}
          onPress={() => router.push('/room-pricing?tab=sale')}
        />
      </Row>

      <Chips<Filter>
        scroll
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'tagih', label: 'Perlu ditagih' },
          { value: 'Kosong', label: 'Kosong' },
          { value: 'Dipesan', label: 'Dipesan' },
          { value: 'Terisi', label: 'Terisi' },
          { value: 'paket', label: 'Ubah paket' },
        ]}
      />
      {rooms.length === 0 ? <Empty icon="bed-outline" text="Tidak ada kamar untuk filter ini." /> : null}
      {rooms.map((r) => {
        const b = billingOf(r);
        const g = graceLabel(r, account);
        const ds = r.status !== 'Kosong' ? docStateOf(r, account) : null;
        const estFee =
          r.status !== 'Kosong'
            ? calcLateFee(r, { graceDays, continuePerDay: continueRate, leavePerDay: leaveRate })
            : null;
        const matchedRule = r.sale || activeSales.find((s) => s.rooms.includes(r.number));
        return (
          <Card key={r.number} onPress={() => router.push(`/room/${r.number}`)} style={rs.roomCard}>
            <View style={[rs.stripe, { backgroundColor: statusColor[r.status] || colors.muted }]} />
            <View style={[rs.num, { backgroundColor: colors.soft }]}>
              <Text style={[rs.numText, { color: colors.accent }]}>{padRoom(r.number)}</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P bold numberOfLines={1} style={{ flex: 1 }}>
                  {r.status === 'Kosong' ? 'Kamar kosong' : r.name || 'Penghuni'}
                </P>
                <Badge text={r.status} tone={r.status === 'Terisi' ? 'green' : r.status === 'Dipesan' ? 'amber' : 'soft'} />
              </Row>
              <P muted size={13} numberOfLines={1}>
                {formatRp(r.price)}/bln
                {r.status !== 'Kosong' ? ` · s.d. ${fmtDate(r.end, resolveDatePrecision(r.status))}` : ''}
              </P>
              {r.status !== 'Kosong' && b.remaining > 0 ? (
                <P size={13} bold color={colors.rose}>
                  Sisa tagihan {formatRp(b.remaining)}
                </P>
              ) : null}
              {g || (estFee && estFee.amount > 0) || (r.lateFeeConfig?.mode === 'none' && ds?.graceTier === 'overdue_max') || matchedRule || r.pendingPlanMonths || r.willLeave ? (
                <Row style={{ flexWrap: 'wrap', gap: 6 }}>
                  {g ? <Badge text={g.text} tone={g.tone} /> : null}
                  {estFee && estFee.amount > 0 ? (
                    <Badge
                      text={`${estFee.mode === 'manual' ? 'Denda Manual' : 'Denda'} ${formatRp(estFee.amount)}`}
                      tone="rose"
                    />
                  ) : null}
                  {estFee?.amount === 0 && r.lateFeeConfig?.mode === 'none' && ds?.graceTier === 'overdue_max' ? (
                    <Badge text="Tanpa denda" tone="soft" />
                  ) : null}
                  {matchedRule ? <Badge text={matchedRule.label || 'Promo Sale'} tone="amber" /> : null}
                  {r.pendingPlanMonths ? <Badge text={`Minta paket ${r.pendingPlanMonths} bln`} tone="violet" /> : null}
                  {r.willLeave ? <Badge text="Akan keluar" tone="soft" /> : null}
                </Row>
              ) : null}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const rs = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  cell: { borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cellText: { color: '#FFF', fontWeight: '600', fontSize: 13, lineHeight: 16, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center', fontVariant: ['tabular-nums'] },
  dot: { width: 10, height: 10, borderRadius: 3 },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    paddingLeft: 16,
    overflow: 'hidden',
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  num: { width: 46, height: 46, borderRadius: 14, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 17, fontWeight: '800', color: C.accent },
});

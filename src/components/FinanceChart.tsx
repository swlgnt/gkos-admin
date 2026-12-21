import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { monthShort, rpShort, type MonthPoint } from '../lib/derive';
import { useAppTheme } from '../lib/theme';
import { getThemeChartColors } from '../lib/themePresets';

const H = 150;

/**
 * Grouped bars per month: income vs expense synced to the active app theme. Tap a month to select it.
 * Scrolls sideways when there are many months; opens scrolled to the newest month.
 */
export function FinanceChart({
  data,
  selected,
  onSelect,
}: {
  data: MonthPoint[];
  selected: string;
  onSelect: (month: string) => void;
}) {
  const { colors } = useAppTheme();
  const chart = getThemeChartColors(colors);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)));
  const colW = 56;

  return (
    <View style={{ gap: 10 }}>
      <View style={cs.legend}>
        <View style={cs.legendItem}>
          <View style={[cs.dot, { backgroundColor: chart.income }]} />
          <Text style={[cs.legendText, { color: colors.muted }]}>Pemasukan</Text>
        </View>
        <View style={cs.legendItem}>
          <View style={[cs.dot, { backgroundColor: chart.expense }]} />
          <Text style={[cs.legendText, { color: colors.muted }]}>Pengeluaran</Text>
        </View>
        <Text style={[cs.legendText, { color: colors.muted, marginLeft: 'auto', fontVariant: ['tabular-nums'] }]}>
          puncak {rpShort(max)}
        </Text>
      </View>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}
        contentContainerStyle={{ paddingRight: 4 }}
      >
        <View style={[cs.plot, { borderColor: colors.line }]}>
          {data.map((d) => {
            const on = d.month === selected;
            return (
              <Pressable
                key={d.month}
                onPress={() => onSelect(d.month)}
                style={[cs.col, { width: colW }, on && { backgroundColor: colors.accentSoft }]}
              >
                <View style={cs.bars}>
                  <View style={[cs.bar, { height: Math.max(2, (d.income / max) * H), backgroundColor: chart.income, opacity: on ? 1 : 0.72 }]} />
                  <View style={[cs.bar, { height: Math.max(2, (d.expense / max) * H), backgroundColor: chart.expense, opacity: on ? 1 : 0.72 }]} />
                </View>
                <Text style={[cs.mLabel, { color: on ? colors.accent : colors.muted }, on && { fontWeight: '800' }]}>
                  {monthShort(d.month)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const cs = StyleSheet.create({
  legend: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 12, fontWeight: '600' },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1 },
  col: { alignItems: 'center', gap: 6, paddingTop: 6, paddingBottom: 6, borderRadius: 12 },
  bars: { height: H, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: { width: 14, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  mLabel: { fontSize: 11, fontWeight: '600' },
});

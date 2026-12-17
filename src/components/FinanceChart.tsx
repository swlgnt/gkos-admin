import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { monthShort, rpShort, type MonthPoint } from '../lib/derive';
import { C } from './ui';

const H = 150;
const INCOME = '#1F6B4F';
const EXPENSE = '#E39B3B';

/**
 * Grouped bars per month: income (green) vs expense (amber). Tap a month to select it.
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
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)));
  const colW = 56;

  return (
    <View style={{ gap: 10 }}>
      <View style={cs.legend}>
        <View style={cs.legendItem}>
          <View style={[cs.dot, { backgroundColor: INCOME }]} />
          <Text style={cs.legendText}>Pemasukan</Text>
        </View>
        <View style={cs.legendItem}>
          <View style={[cs.dot, { backgroundColor: EXPENSE }]} />
          <Text style={cs.legendText}>Pengeluaran</Text>
        </View>
        <Text style={[cs.legendText, { marginLeft: 'auto' }]}>puncak {rpShort(max)}</Text>
      </View>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}
        contentContainerStyle={{ paddingRight: 4 }}
      >
        <View style={cs.plot}>
          {data.map((d) => {
            const on = d.month === selected;
            return (
              <Pressable key={d.month} onPress={() => onSelect(d.month)} style={[cs.col, { width: colW }, on && cs.colOn]}>
                <View style={cs.bars}>
                  <View style={[cs.bar, { height: Math.max(2, (d.income / max) * H), backgroundColor: INCOME, opacity: on ? 1 : 0.75 }]} />
                  <View style={[cs.bar, { height: Math.max(2, (d.expense / max) * H), backgroundColor: EXPENSE, opacity: on ? 1 : 0.75 }]} />
                </View>
                <Text style={[cs.mLabel, on && { color: C.accent, fontWeight: '800' }]}>{monthShort(d.month)}</Text>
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
  legendText: { fontSize: 12, color: C.muted, fontWeight: '600' },
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1, borderColor: C.line },
  col: { alignItems: 'center', gap: 6, paddingTop: 6, paddingBottom: 6, borderRadius: 12 },
  colOn: { backgroundColor: C.accentSoft },
  bars: { height: H, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: { width: 14, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  mLabel: { fontSize: 11, color: C.muted, fontWeight: '600' },
});

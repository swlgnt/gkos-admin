import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useApp } from '../lib/store';
import {
  moveTabInOrder,
  resetTabPrefs,
  setTabOrder,
  setTabVisible,
  TAB_CHOICES,
  useTabPrefs,
  type ConfigurableTabName,
} from '../lib/tabPrefs';
import { useAppTheme } from '../lib/theme';
import { Btn, P, Row, type IconName } from './ui';

const ROW_H = 68;
const CHOICE_MAP = Object.fromEntries(TAB_CHOICES.map((t) => [t.name, t])) as Record<
  ConfigurableTabName,
  (typeof TAB_CHOICES)[number]
>;

export function TabOrderEditor({ onDragChange }: { onDragChange?: (dragging: boolean) => void }) {
  const { toast } = useApp();
  const { colors } = useAppTheme();
  const { hidden, order } = useTabPrefs();

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [liveOrder, setLiveOrder] = useState<ConfigurableTabName[] | null>(null);

  const displayedOrder = liveOrder ?? order;
  const displayedRef = useRef<ConfigurableTabName[]>(displayedOrder);
  displayedRef.current = displayedOrder;
  const startIdxRef = useRef<number | null>(null);
  const currentIdxRef = useRef<number | null>(null);
  const dragY = useRef(new Animated.Value(0)).current;

  const endDrag = (commit: boolean) => {
    const finalOrder = displayedRef.current;
    startIdxRef.current = null;
    currentIdxRef.current = null;
    dragY.setValue(0);
    setDragIdx(null);
    setLiveOrder(null);
    onDragChange?.(false);
    if (commit) {
      setTabOrder(finalOrder);
    }
  };

  const responders = useMemo(() => {
    const map: Record<string, ReturnType<typeof PanResponder.create>> = {};
    for (const tab of TAB_CHOICES) {
      map[tab.name] = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          const idx = displayedRef.current.indexOf(tab.name);
          if (idx < 0) return;
          startIdxRef.current = idx;
          currentIdxRef.current = idx;
          dragY.setValue(0);
          setDragIdx(idx);
          setLiveOrder([...displayedRef.current]);
          onDragChange?.(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        onPanResponderMove: (_evt, gs) => {
          const startIdx = startIdxRef.current;
          const curIdx = currentIdxRef.current;
          if (startIdx === null || curIdx === null) return;
          const deltaSteps = Math.round(gs.dy / ROW_H);
          const targetIdx = Math.max(0, Math.min(displayedRef.current.length - 1, startIdx + deltaSteps));
          if (targetIdx !== curIdx) {
            const next = moveTabInOrder(displayedRef.current, curIdx, targetIdx);
            displayedRef.current = next;
            currentIdxRef.current = targetIdx;
            setDragIdx(targetIdx);
            setLiveOrder(next);
            Haptics.selectionAsync().catch(() => {});
          }
          const offsetAdjust = (curIdx - startIdx) * ROW_H;
          dragY.setValue(gs.dy - offsetAdjust);
        },
        onPanResponderRelease: () => endDrag(true),
        onPanResponderTerminate: () => endDrag(true),
      });
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stepMove = (idx: number, delta: -1 | 1) => {
    const next = moveTabInOrder(displayedOrder, idx, idx + delta);
    if (next !== displayedOrder) {
      Haptics.selectionAsync().catch(() => {});
      setTabOrder(next);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <P muted size={12}>
        Seret ikon garis di kiri ke atas/bawah untuk mengatur urutan tab. Tab Lainnya tetap di ujung kanan. Ketuk 2x tab bawah untuk kembali ke atas, dan ketuk 3x untuk muat ulang (refresh).
      </P>

      <View style={{ gap: 6 }}>
        {displayedOrder.map((name, idx) => {
          const info = CHOICE_MAP[name];
          if (!info) return null;
          const active = dragIdx === idx;
          const visible = !hidden.includes(name);

          return (
            <Animated.View
              key={name}
              style={[
                te.row,
                {
                  backgroundColor: active ? colors.accentSoft : colors.soft,
                  borderColor: active ? colors.accent : colors.line,
                },
                active && {
                  zIndex: 30,
                  elevation: 8,
                  transform: [{ translateY: dragY }, { scale: 1.02 }],
                },
              ]}
            >
              <View {...responders[name].panHandlers} style={[te.handle, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Ionicons name="reorder-three" size={20} color={colors.accent} />
              </View>

              <Ionicons name={info.icon as IconName} size={18} color={visible ? colors.accent : colors.muted} />

              <View style={{ flex: 1, gap: 1 }}>
                <Text style={[te.title, { color: colors.ink }]} numberOfLines={1}>
                  {info.title}
                </Text>
                <Text style={[te.note, { color: colors.muted }]} numberOfLines={1}>
                  {info.note}
                </Text>
              </View>

              <View style={te.arrows}>
                <Pressable
                  disabled={idx === 0}
                  onPress={() => stepMove(idx, -1)}
                  hitSlop={6}
                  style={{ opacity: idx === 0 ? 0.25 : 0.85, padding: 2 }}
                >
                  <Ionicons name="chevron-up" size={16} color={colors.ink} />
                </Pressable>
                <Pressable
                  disabled={idx === displayedOrder.length - 1}
                  onPress={() => stepMove(idx, 1)}
                  hitSlop={6}
                  style={{ opacity: idx === displayedOrder.length - 1 ? 0.25 : 0.85, padding: 2 }}
                >
                  <Ionicons name="chevron-down" size={16} color={colors.ink} />
                </Pressable>
              </View>

              <Switch
                value={visible}
                trackColor={{ true: colors.accent2, false: colors.line }}
                onValueChange={async (v) => {
                  const ok = await setTabVisible(name, v);
                  if (!ok) toast('Sisakan minimal satu tab selain Lainnya.', true);
                }}
              />
            </Animated.View>
          );
        })}
      </View>

      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <P muted size={11} style={{ flex: 1 }}>
          Urutan dan visibilitas berlaku langsung di iOS dan Android.
        </P>
        <Btn
          small
          tone="quiet"
          title="Reset urutan"
          onPress={async () => {
            await resetTabPrefs();
            toast('Urutan tab dikembalikan ke bawaan.');
          }}
        />
      </Row>
    </View>
  );
}

const te = StyleSheet.create({
  row: {
    height: ROW_H - 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  handle: {
    width: 34,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 14, fontWeight: '700' },
  note: { fontSize: 11.5 },
  arrows: { flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginRight: 2 },
});

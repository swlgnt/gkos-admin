import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../lib/store';

export const C = {
  bg: '#F4F1EA',
  surface: '#FFFFFF',
  soft: '#EEF2EE',
  line: '#DCE2DC',
  ink: '#16231E',
  muted: '#5B6B63',
  accent: '#0D4A38',
  accentSoft: '#DCEBE4',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  rose: '#B91C1C',
  roseSoft: '#FEE2E2',
  sky: '#0369A1',
  skySoft: '#E0F2FE',
};

export function Screen({
  children,
  onRefresh,
  refreshing = false,
  scroll = true,
}: {
  children: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  scroll?: boolean;
}) {
  if (!scroll) return <View style={s.screen}>{children}</View>;
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={s.h1}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={s.h2}>{children}</Text>;
}
export function P({ children, muted, bold, size }: { children: React.ReactNode; muted?: boolean; bold?: boolean; size?: number }) {
  return <Text style={[s.p, muted && { color: C.muted }, bold && { fontWeight: '700' }, size ? { fontSize: size } : null]}>{children}</Text>;
}
export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

type Tone = 'primary' | 'quiet' | 'danger';
export function Btn({
  title,
  onPress,
  tone = 'primary',
  disabled,
  busy,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  tone?: Tone;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const bg = tone === 'primary' ? C.accent : tone === 'danger' ? C.rose : C.surface;
  const fg = tone === 'quiet' ? C.ink : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, borderColor: tone === 'quiet' ? C.line : bg },
        (disabled || busy) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor="#94A39B" style={[s.input, rest.multiline && { minHeight: 90, textAlignVertical: 'top' }, style]} {...rest} />
    </View>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.chip, on && { backgroundColor: C.accent, borderColor: C.accent }]}>
            <Text style={[s.chipText, on && { color: '#FFF' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Badge({ text, tone = 'soft' }: { text: string; tone?: 'soft' | 'green' | 'amber' | 'rose' | 'sky' }) {
  const map = {
    soft: [C.soft, C.muted],
    green: [C.accentSoft, C.accent],
    amber: [C.amberSoft, C.amber],
    rose: [C.roseSoft, C.rose],
    sky: [C.skySoft, C.sky],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.row, style]}>{children}</View>;
}

export function KeyVal({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <View style={s.kv}>
      <Text style={s.kvK}>{k}</Text>
      <Text style={s.kvV}>{v}</Text>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <Card>
      <P muted>{text}</P>
    </Card>
  );
}

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
      <View style={{ flex: 1 }}>
        <P>{label}</P>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent, false: C.line }} />
    </View>
  );
}

export function ToastHost() {
  const { toasts } = useApp();
  if (!toasts.length) return null;
  return (
    <SafeAreaView edges={['bottom']} style={s.toastWrap} pointerEvents="none">
      {toasts.map((t) => (
        <View key={t.id} style={[s.toast, t.error && { backgroundColor: C.rose }]}>
          <Text style={s.toastText}>{t.text}</Text>
        </View>
      ))}
    </SafeAreaView>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14, gap: 8 },
  h1: { fontSize: 22, fontWeight: '800', color: C.ink },
  h2: { fontSize: 16, fontWeight: '700', color: C.ink },
  p: { fontSize: 14, color: C.ink, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '600', color: C.ink },
  btn: { minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnSmall: { minHeight: 40, paddingHorizontal: 12 },
  btnText: { fontSize: 15, fontWeight: '700' },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: C.ink,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, paddingHorizontal: 12, paddingVertical: 8 },
  chipText: { fontSize: 13, fontWeight: '600', color: C.ink },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  kvK: { fontSize: 13, color: C.muted, flexShrink: 0 },
  kvV: { fontSize: 13, color: C.ink, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 70, alignItems: 'center', gap: 6, paddingHorizontal: 16 },
  toast: { backgroundColor: C.ink, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, maxWidth: 520 },
  toastText: { color: '#FFF', fontSize: 14 },
});

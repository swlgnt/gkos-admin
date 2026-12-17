import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../lib/store';
import { GlassSurface, supportsLiquidGlass } from './glass';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Warna mengikuti web griyakos.vercel.app (theme #0f3d2e). */
export const C = {
  bg: '#F3F6F2',
  surface: '#FFFFFF',
  soft: '#EDF3EF',
  line: '#E1E8E3',
  ink: '#10231B',
  muted: '#5E7068',
  accent: '#0F3D2E',
  accent2: '#1F6B4F',
  mint: '#A7F3D0',
  mintSoft: '#ECFDF5',
  accentSoft: '#DDEFE6',
  amber: '#B45309',
  amberSoft: '#FEF3C7',
  rose: '#BE123C',
  roseSoft: '#FFE4E6',
  sky: '#0369A1',
  skySoft: '#E0F2FE',
  violet: '#6D28D9',
  violetSoft: '#EDE9FE',
};

export const shadow: ViewStyle = Platform.select({
  ios: { shadowColor: '#0F3D2E', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  default: { elevation: 2 },
}) as ViewStyle;

/**
 * Scrolling page. The pull-to-refresh spinner only shows while the user is pulling,
 * never for background refreshes (that caused the stuck spinner on iOS).
 */
export function Screen({
  children,
  onRefresh,
  scroll = true,
  padded = true,
  title,
  tabScreen,
}: {
  children: React.ReactNode;
  onRefresh?: () => unknown;
  scroll?: boolean;
  padded?: boolean;
  title?: string;
  tabScreen?: boolean;
}) {
  const [pulling, setPulling] = useState(false);
  const pull = useCallback(async () => {
    if (!onRefresh) return;
    setPulling(true);
    try {
      await onRefresh();
    } finally {
      setPulling(false);
    }
  }, [onRefresh]);
  if (!scroll) return <View style={s.screen}>{children}</View>;
  const showIosTabHeader = Platform.OS === 'ios' && Boolean(tabScreen && title);
  return (
    <View style={s.screen}>
      {showIosTabHeader ? (
        <SafeAreaView edges={['top']} style={s.iosHeaderWrap}>
          <Text style={s.iosHeaderTitle}>{title}</Text>
        </SafeAreaView>
      ) : null}
      <ScrollView
        style={s.screen}
        contentContainerStyle={padded ? s.content : { paddingBottom: Platform.OS === 'ios' ? 110 : 40 }}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? (showIosTabHeader ? 'never' : 'automatic') : undefined}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={C.accent} colors={[C.accent]} /> : undefined}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, shadow, style, pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, shadow, style]}>{children}</View>;
}

export function Hero({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <LinearGradient colors={['#0F3D2E', '#1F6B4F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, style]}>
      {children}
    </LinearGradient>
  );
}

export function H1({ children, color }: { children: React.ReactNode; color?: string }) {
  return <Text style={[s.h1, color ? { color } : null]}>{children}</Text>;
}
export function H2({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <View style={s.h2row}>
      <Text style={s.h2}>{children}</Text>
      {action}
    </View>
  );
}
export function P({
  children,
  muted,
  bold,
  size,
  color,
  style,
  numberOfLines,
  selectable,
}: {
  children: React.ReactNode;
  muted?: boolean;
  bold?: boolean;
  size?: number;
  color?: string;
  style?: TextStyle;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        s.p,
        muted && { color: C.muted },
        bold && { fontWeight: '700' },
        size ? { fontSize: size, lineHeight: Math.round(size * 1.3) } : null,
        color ? { color } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export type Tone5 = 'soft' | 'green' | 'amber' | 'rose' | 'sky' | 'violet';
const TONES: Record<Tone5, [string, string]> = {
  soft: [C.soft, C.muted],
  green: [C.accentSoft, C.accent],
  amber: [C.amberSoft, C.amber],
  rose: [C.roseSoft, C.rose],
  sky: [C.skySoft, C.sky],
  violet: [C.violetSoft, C.violet],
};

export function IconBubble({ name, tone = 'green', size = 40 }: { name: IconName; tone?: Tone5; size?: number }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2.6, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={fg} />
    </View>
  );
}

type Tone = 'primary' | 'quiet' | 'danger';
export function Btn({
  title,
  onPress,
  tone = 'primary',
  disabled,
  busy,
  small,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  tone?: Tone;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  icon?: IconName;
  style?: ViewStyle;
}) {
  const bg = tone === 'primary' ? C.accent : tone === 'danger' ? C.rose : C.surface;
  const fg = tone === 'quiet' ? C.accent : '#FFFFFF';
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
        pressed && { opacity: 0.82 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={s.btnInner}>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
          <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Square action tile with an icon, used for quick actions. */
export function Tile({ icon, title, tone = 'green', onPress, badge }: { icon: IconName; title: string; tone?: Tone5; onPress: () => void; badge?: number }) {
  const glass = supportsLiquidGlass();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.tilePress, pressed && (glass ? { transform: [{ scale: 0.97 }] } : { opacity: 0.85 })]}>
      <GlassSurface
        glassStyle="regular"
        interactive={glass}
        tintColor="rgba(255,255,255,0.6)"
        style={[s.tile, glass && s.tileGlass]}
        fallbackStyle={[s.tileFallback, shadow]}
      >
        <IconBubble name={icon} tone={tone} size={42} />
        <Text style={s.tileText} numberOfLines={2}>
          {title}
        </Text>
        {badge ? (
          <View style={s.tileBadge}>
            <Text style={s.tileBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </GlassSurface>
    </Pressable>
  );
}

/** Row with icon, title, subtitle and chevron. */
export function ListItem({
  icon,
  tone = 'green',
  title,
  subtitle,
  right,
  onPress,
}: {
  icon: IconName;
  tone?: Tone5;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconBubble name={icon} tone={tone} />
      <View style={{ flex: 1, gap: 2 }}>
        <P bold>{title}</P>
        {subtitle ? (
          <P muted size={13}>
            {subtitle}
          </P>
        ) : null}
      </View>
      {right ? <View style={{ alignSelf: 'center', justifyContent: 'center' }}>{right}</View> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={C.muted} style={{ alignSelf: 'center' }} /> : null}
    </Card>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor="#94A39B" style={[s.input, rest.multiline && { minHeight: 100, textAlignVertical: 'top' }, style]} {...rest} />
    </View>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  scroll,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  scroll?: boolean;
}) {
  const glass = supportsLiquidGlass();
  const items = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable key={o.value} onPress={() => onChange(o.value)} style={({ pressed }) => [pressed && { transform: [{ scale: 0.96 }] }]}>
        <GlassSurface
          glassStyle="regular"
          interactive={glass}
          tintColor={on ? C.accent : 'rgba(255,255,255,0.55)'}
          style={[s.chip, glass && s.chipGlass]}
          fallbackStyle={[s.chipFallback, on && { backgroundColor: C.accent, borderColor: C.accent }]}
        >
          <Text style={[s.chipText, on && { color: '#FFF' }]}>{o.label}</Text>
        </GlassSurface>
      </Pressable>
    );
  });
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        {items}
      </ScrollView>
    );
  }
  return <View style={s.chips}>{items}</View>;
}

export function Badge({ text, tone = 'soft' }: { text: string; tone?: Tone5 }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.row, style]}>{children}</View>;
}

export function KeyVal({ k, v, strong }: { k: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <View style={s.kv}>
      <Text style={s.kvK}>{k}</Text>
      <Text style={[s.kvV, strong && { fontSize: 15, color: C.accent }]}>{v}</Text>
    </View>
  );
}

export function Empty({ text, icon = 'checkmark-circle-outline' }: { text: string; icon?: IconName }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
      <Ionicons name={icon} size={28} color={C.muted} />
      <P muted style={{ textAlign: 'center' }}>
        {text}
      </P>
    </Card>
  );
}

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
      <View style={{ flex: 1 }}>
        <P>{label}</P>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.accent2, false: C.line }} />
    </View>
  );
}

export function ToastHost() {
  const { toasts } = useApp();
  if (!toasts.length) return null;
  return (
    <SafeAreaView edges={['bottom']} style={s.toastWrap} pointerEvents="none">
      {toasts.map((t) => (
        <GlassSurface
          key={t.id}
          glassStyle="regular"
          tintColor={t.error ? 'rgba(190,18,60,0.82)' : 'rgba(15,61,46,0.86)'}
          style={s.toast}
          fallbackStyle={[s.toastFallback, t.error && { backgroundColor: C.rose }]}
        >
          <Ionicons name={t.error ? 'alert-circle' : 'checkmark-circle'} size={18} color="#FFF" />
          <Text style={s.toastText}>{t.text}</Text>
        </GlassSurface>
      ))}
    </SafeAreaView>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  iosHeaderWrap: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8, backgroundColor: C.bg },
  iosHeaderTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: C.ink, letterSpacing: -0.4 },
  content: { padding: 16, gap: 12, paddingBottom: Platform.OS === 'ios' ? 110 : 40 },
  card: { backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 14, gap: 8 },
  hero: { borderRadius: 22, padding: 18, gap: 10 },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: C.ink },
  h2row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  h2: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: C.ink },
  p: { fontSize: 14, color: C.ink, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '700', color: C.ink },
  btn: { minHeight: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnSmall: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12 },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnText: { fontSize: 15, fontWeight: '700' },
  tilePress: { flexBasis: '47%', flexGrow: 1 },
  tile: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
    minHeight: 104,
  },
  tileGlass: { overflow: 'hidden' },
  tileFallback: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  tileText: { fontSize: 14, fontWeight: '700', color: C.ink },
  tileBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: C.rose,
    borderRadius: 999,
    minWidth: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  tileBadgeText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: C.ink,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipGlass: { overflow: 'hidden' },
  chipFallback: { borderWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  chipText: { fontSize: 13, fontWeight: '700', color: C.ink },
  badge: { borderRadius: 999, paddingHorizontal: 10, minHeight: 24, minWidth: 26, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: '800', textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  kvK: { fontSize: 13, color: C.muted, flexShrink: 0 },
  kvV: { fontSize: 13, color: C.ink, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: Platform.OS === 'ios' ? 90 : 74, alignItems: 'center', gap: 6, paddingHorizontal: 16 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11, maxWidth: 520, overflow: 'hidden' },
  toastFallback: { backgroundColor: C.ink },
  toastText: { color: '#FFF', fontSize: 14, flexShrink: 1 },
});

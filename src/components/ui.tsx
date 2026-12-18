import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useRef, useState } from 'react';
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
import { useTabAction } from '../lib/tabActions';
import type { TabName } from '../lib/tabPrefsLogic';
import { useAppTheme } from '../lib/theme';
import { APP_PALETTES, type AppPaletteColors, type AppSurfaceStyle } from '../lib/themePresets';
import { GlassSurface, supportsLiquidGlass } from './glass';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Default emerald palette export kept for static StyleSheet compatibility. */
export const C = APP_PALETTES.emerald;

export const shadow: ViewStyle = Platform.select({
  ios: { shadowColor: '#059669', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  default: { elevation: 4 },
}) as ViewStyle;

export function cardDepthStyle(
  colors: AppPaletteColors,
  surface: AppSurfaceStyle,
  pressed = false
): ViewStyle {
  if (surface === '3d') {
    return {
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.line,
      borderTopColor: '#FFFFFF',
      borderBottomWidth: pressed ? 2 : 4.5,
      borderBottomColor: colors.bevel,
      ...Platform.select({
        ios: {
          shadowColor: colors.shadowColor,
          shadowOpacity: pressed ? 0.08 : 0.15,
          shadowRadius: pressed ? 6 : 14,
          shadowOffset: { width: 0, height: pressed ? 2 : 7 },
        },
        default: { elevation: pressed ? 2 : 5 },
      }),
      ...(pressed ? { transform: [{ translateY: 2 }, { scale: 0.99 }] } : null),
    };
  }
  if (surface === 'glass') {
    return {
      backgroundColor: 'rgba(255,255,255,0.82)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.9)',
      ...Platform.select({
        ios: {
          shadowColor: colors.shadowColor,
          shadowOpacity: 0.09,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
        },
        default: { elevation: 3 },
      }),
      ...(pressed ? { opacity: 0.9, transform: [{ scale: 0.99 }] } : null),
    };
  }
  return {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
      default: { elevation: 1 },
    }),
    ...(pressed ? { opacity: 0.88 } : null),
  };
}

/**
 * Scrolling page with pull-to-refresh and 2x (scroll top) / 3x (refresh) tab tap support.
 */
export function Screen({
  children,
  onRefresh,
  scroll = true,
  scrollEnabled = true,
  padded = true,
  title,
  tabScreen,
  tabName,
}: {
  children: React.ReactNode;
  onRefresh?: () => unknown;
  scroll?: boolean;
  scrollEnabled?: boolean;
  padded?: boolean;
  title?: string;
  tabScreen?: boolean;
  tabName?: TabName;
}) {
  const { colors } = useAppTheme();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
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

  useTabAction(tabName, {
    onScrollTop: () => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    },
    onRefresh: () => {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      pull();
    },
  });

  if (!scroll) return <View style={[s.screen, { backgroundColor: colors.bg }]}>{children}</View>;
  const showIosTabHeader = Platform.OS === 'ios' && Boolean(tabScreen && title);
  return (
    <View style={[s.screen, { backgroundColor: colors.bg }]}>
      {showIosTabHeader ? (
        <SafeAreaView edges={['top']} style={[s.iosHeaderWrap, { backgroundColor: colors.bg }]}>
          <Text style={[s.iosHeaderTitle, { color: colors.ink }]}>{title}</Text>
        </SafeAreaView>
      ) : null}
      <ScrollView
        ref={scrollRef}
        scrollEnabled={scrollEnabled}
        style={[s.screen, { backgroundColor: colors.bg }]}
        contentContainerStyle={padded ? s.content : { paddingBottom: Platform.OS === 'ios' ? 110 : 40 }}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? (showIosTabHeader ? 'never' : 'automatic') : undefined}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={colors.accent} colors={[colors.accent]} /> : undefined}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; onPress?: () => void }) {
  const { colors, surface } = useAppTheme();
  const glass = surface === 'glass' && supportsLiquidGlass();
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          s.card,
          glass ? s.cardGlass : cardDepthStyle(colors, surface, pressed),
          style,
          glass && pressed && { transform: [{ scale: 0.985 }] },
        ]}
      >
        {glass ? (
          <GlassSurface
            glassStyle="regular"
            interactive
            tintColor="rgba(255,255,255,0.72)"
            style={s.cardGlassInner}
          >
            {children}
          </GlassSurface>
        ) : (
          children
        )}
      </Pressable>
    );
  }
  if (glass) {
    return (
      <GlassSurface
        glassStyle="regular"
        tintColor="rgba(255,255,255,0.72)"
        style={[s.card, s.cardGlass, style]}
      >
        {children}
      </GlassSurface>
    );
  }
  return <View style={[s.card, cardDepthStyle(colors, surface), style]}>{children}</View>;
}

export function Hero({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { colors, surface } = useAppTheme();
  return (
    <LinearGradient
      colors={colors.heroGrad}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        s.hero,
        surface === '3d' && {
          borderBottomWidth: 5,
          borderBottomColor: colors.accentLip,
          ...Platform.select({
            ios: { shadowColor: colors.shadowColor, shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
            default: { elevation: 7 },
          }),
        },
        style,
      ]}
    >
      <View pointerEvents="none" style={s.heroGlowTop} />
      <View pointerEvents="none" style={s.heroGlowBottom} />
      {children}
    </LinearGradient>
  );
}

export function H1({ children, color }: { children: React.ReactNode; color?: string }) {
  const { colors } = useAppTheme();
  return <Text style={[s.h1, { color: color || colors.ink }]}>{children}</Text>;
}

export function H2({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={s.h2row}>
      <Text style={[s.h2, { color: colors.ink }]}>{children}</Text>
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
  const { colors } = useAppTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        s.p,
        { color: muted ? colors.muted : colors.ink },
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
  const { colors } = useAppTheme();
  return <Text style={[s.label, { color: colors.ink }]}>{children}</Text>;
}

export type Tone5 = 'soft' | 'green' | 'amber' | 'rose' | 'sky' | 'violet';

function toneColors(colors: AppPaletteColors, tone: Tone5): [string, string] {
  switch (tone) {
    case 'soft':
      return [colors.soft, colors.muted];
    case 'green':
      return [colors.accentSoft, colors.accent];
    case 'amber':
      return [colors.amberSoft, colors.amber];
    case 'rose':
      return [colors.roseSoft, colors.rose];
    case 'sky':
      return [colors.skySoft, colors.sky];
    case 'violet':
      return [colors.violetSoft, colors.violet];
  }
}

export function IconBubble({ name, tone = 'green', size = 40 }: { name: IconName; tone?: Tone5; size?: number }) {
  const { colors, surface } = useAppTheme();
  const [bg, fg] = toneColors(colors, tone);
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2.5,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        surface === '3d' && {
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.85)',
          borderBottomWidth: 2.5,
          borderBottomColor: 'rgba(0,0,0,0.08)',
        },
      ]}
    >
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
  const { colors, surface } = useAppTheme();
  const bg = tone === 'primary' ? colors.accent : tone === 'danger' ? colors.rose : colors.surface;
  const fg = tone === 'quiet' ? colors.accent : '#FFFFFF';
  const lip = tone === 'primary' ? colors.accentLip : tone === 'danger' ? colors.roseLip : colors.bevel;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        {
          backgroundColor: bg,
          borderColor: tone === 'quiet' ? colors.line : bg,
        },
        surface === '3d' && {
          borderBottomWidth: pressed ? 1.5 : 4,
          borderBottomColor: lip,
          ...Platform.select({
            ios: {
              shadowColor: tone === 'quiet' ? colors.shadowColor : bg,
              shadowOpacity: pressed ? 0.08 : tone === 'quiet' ? 0.1 : 0.24,
              shadowRadius: pressed ? 4 : 10,
              shadowOffset: { width: 0, height: pressed ? 2 : 5 },
            },
            default: { elevation: pressed ? 1 : 4 },
          }),
          ...(pressed ? { transform: [{ translateY: 2 }] } : null),
        },
        surface !== '3d' && pressed && { opacity: 0.84 },
        (disabled || busy) && { opacity: 0.5 },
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
  const { colors, surface } = useAppTheme();
  const glass = surface === 'glass' && supportsLiquidGlass();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.tilePress, pressed && (glass ? { transform: [{ scale: 0.97 }] } : null)]}>
      {({ pressed }) => (
        <GlassSurface
          enabled={glass}
          glassStyle="regular"
          interactive={glass}
          tintColor="rgba(255,255,255,0.68)"
          style={[s.tile, glass && s.tileGlass]}
          fallbackStyle={[s.tileFallback, cardDepthStyle(colors, surface, pressed)]}
        >
          <IconBubble name={icon} tone={tone} size={42} />
          <Text style={[s.tileText, { color: colors.ink }]} numberOfLines={2}>
            {title}
          </Text>
          {badge ? (
            <View style={[s.tileBadge, { backgroundColor: colors.rose }]}>
              <Text style={s.tileBadgeText}>{badge}</Text>
            </View>
          ) : null}
        </GlassSurface>
      )}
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
  const { colors } = useAppTheme();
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
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} style={{ alignSelf: 'center' }} /> : null}
    </Card>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor="#94A39B"
        style={[
          s.input,
          { borderColor: colors.line, backgroundColor: colors.surface, color: colors.ink },
          rest.multiline && { minHeight: 100, textAlignVertical: 'top' },
          style,
        ]}
        {...rest}
      />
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
  const { colors, surface } = useAppTheme();
  const glass = surface === 'glass' && supportsLiquidGlass();
  const items = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable key={o.value} onPress={() => onChange(o.value)} style={({ pressed }) => [pressed && { transform: [{ scale: 0.96 }] }]}>
        <GlassSurface
          enabled={glass}
          glassStyle="regular"
          interactive={glass}
          tintColor={on ? colors.accent : 'rgba(255,255,255,0.62)'}
          style={[s.chip, glass && s.chipGlass]}
          fallbackStyle={[
            s.chipFallback,
            { borderColor: colors.line, backgroundColor: colors.surface },
            surface === '3d' && { borderBottomWidth: 3, borderBottomColor: on ? colors.accentLip : colors.bevel },
            on && { backgroundColor: colors.accent, borderColor: colors.accent },
          ]}
        >
          <Text style={[s.chipText, { color: on ? '#FFF' : colors.ink }]}>{o.label}</Text>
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
  const { colors } = useAppTheme();
  const [bg, fg] = toneColors(colors, tone);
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
  const { colors } = useAppTheme();
  return (
    <View style={s.kv}>
      <Text style={[s.kvK, { color: colors.muted }]}>{k}</Text>
      <Text style={[s.kvV, { color: colors.ink }, strong && { fontSize: 15, color: colors.accent }]}>{v}</Text>
    </View>
  );
}

export function Empty({ text, icon = 'checkmark-circle-outline' }: { text: string; icon?: IconName }) {
  const { colors } = useAppTheme();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
      <Ionicons name={icon} size={28} color={colors.muted} />
      <P muted style={{ textAlign: 'center' }}>
        {text}
      </P>
    </Card>
  );
}

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
      <View style={{ flex: 1 }}>
        <P>{label}</P>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent2, false: colors.line }} />
    </View>
  );
}

export function ToastHost() {
  const { toasts } = useApp();
  const { colors } = useAppTheme();
  if (!toasts.length) return null;
  return (
    <SafeAreaView edges={['bottom']} style={s.toastWrap} pointerEvents="none">
      {toasts.map((t) => (
        <GlassSurface
          key={t.id}
          glassStyle="regular"
          tintColor={t.error ? 'rgba(190,18,60,0.88)' : colors.accent}
          style={s.toast}
          fallbackStyle={[s.toastFallback, { backgroundColor: t.error ? colors.rose : colors.accent }]}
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
  card: { backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 14, gap: 8 },
  cardGlass: { padding: 14, overflow: 'hidden', borderWidth: 0 },
  cardGlassInner: { padding: 14, gap: 8, borderRadius: 20 },
  hero: { borderRadius: 24, padding: 18, gap: 10, overflow: 'hidden' },
  heroGlowTop: {
    position: 'absolute',
    right: -28,
    top: -32,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  heroGlowBottom: {
    position: 'absolute',
    left: -34,
    bottom: -44,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: C.ink },
  h2row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  h2: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: C.ink },
  p: { fontSize: 14, color: C.ink, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '700', color: C.ink },
  btn: { minHeight: 48, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnSmall: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12 },
  btnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnText: { fontSize: 15, fontWeight: '700' },
  tilePress: { flexBasis: '47%', flexGrow: 1 },
  tile: {
    borderRadius: 20,
    padding: 14,
    gap: 10,
    minHeight: 108,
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

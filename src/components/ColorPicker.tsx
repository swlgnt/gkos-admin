import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppTheme } from '../lib/theme';
import { hexToHsl, hslToHex, normalizeHex } from '../lib/themePresets';

const HUE_STOPS = [
  '#FF0000',
  '#FFFF00',
  '#00FF00',
  '#00FFFF',
  '#0000FF',
  '#FF00FF',
  '#FF0000',
] as const;

export function ColorPicker({
  value,
  onChange,
  onDragChange,
}: {
  value: string;
  onChange: (hex: string) => void;
  onDragChange?: (dragging: boolean) => void;
}) {
  const { colors } = useAppTheme();
  const initialHsl = useMemo(() => hexToHsl(value), [value]);

  const [hue, setHue] = useState(initialHsl.h);
  const [toneRatio, setToneRatio] = useState(() => Math.max(0, Math.min(1, (56 - initialHsl.l) / 28)));
  const [hexInput, setHexInput] = useState(normalizeHex(value) || '#2563EB');

  const hueWRef = useRef(1);
  const toneWRef = useRef(1);
  const hueRef = useRef(hue);
  const toneRef = useRef(toneRatio);
  const [hueW, setHueW] = useState(0);
  const [toneW, setToneW] = useState(0);

  hueRef.current = hue;
  toneRef.current = toneRatio;

  useEffect(() => {
    const clean = normalizeHex(value);
    if (clean && clean !== normalizeHex(hexInput)) {
      const parsed = hexToHsl(clean);
      setHue(parsed.h);
      setToneRatio(Math.max(0, Math.min(1, (56 - parsed.l) / 28)));
      setHexInput(clean);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emitColor = (hVal: number, rVal: number) => {
    const clampedRatio = Math.max(0, Math.min(1, rVal));
    const sat = Math.round(88 - clampedRatio * 12);
    const light = Math.round(56 - clampedRatio * 28);
    const nextHex = hslToHex(hVal, sat, light);
    setHexInput(nextHex);
    onChange(nextHex);
  };

  const hueResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onDragChange?.(true);
          const x = Math.max(0, Math.min(hueWRef.current, evt.nativeEvent.locationX));
          const nextH = Math.round((x / Math.max(1, hueWRef.current)) * 360);
          setHue(nextH);
          emitColor(nextH, toneRef.current);
        },
        onPanResponderMove: (evt) => {
          const x = Math.max(0, Math.min(hueWRef.current, evt.nativeEvent.locationX));
          const nextH = Math.round((x / Math.max(1, hueWRef.current)) * 360);
          setHue(nextH);
          emitColor(nextH, toneRef.current);
        },
        onPanResponderRelease: () => onDragChange?.(false),
        onPanResponderTerminate: () => onDragChange?.(false),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const toneResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onDragChange?.(true);
          const x = Math.max(0, Math.min(toneWRef.current, evt.nativeEvent.locationX));
          const nextR = x / Math.max(1, toneWRef.current);
          setToneRatio(nextR);
          emitColor(hueRef.current, nextR);
        },
        onPanResponderMove: (evt) => {
          const x = Math.max(0, Math.min(toneWRef.current, evt.nativeEvent.locationX));
          const nextR = x / Math.max(1, toneWRef.current);
          setToneRatio(nextR);
          emitColor(hueRef.current, nextR);
        },
        onPanResponderRelease: () => onDragChange?.(false),
        onPanResponderTerminate: () => onDragChange?.(false),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const liveColor = hslToHex(hue, Math.round(88 - toneRatio * 12), Math.round(56 - toneRatio * 28));
  const hueThumbLeft = hueW ? Math.max(0, Math.min(hueW - 26, (hue / 360) * hueW - 13)) : 0;
  const toneThumbLeft = toneW ? Math.max(0, Math.min(toneW - 26, toneRatio * toneW - 13)) : 0;

  return (
    <View style={[cp.wrap, { backgroundColor: colors.soft, borderColor: colors.line }]}>
      <Text style={[cp.cap, { color: colors.ink }]}>Geser spektrum warna sesuka hati</Text>

      <View
        style={cp.trackWrap}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          hueWRef.current = w;
          setHueW(w);
        }}
        {...hueResponder.panHandlers}
      >
        <LinearGradient colors={HUE_STOPS} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={cp.track} />
        <View pointerEvents="none" style={[cp.thumb, { left: hueThumbLeft, backgroundColor: hslToHex(hue, 88, 50) }]} />
      </View>

      <Text style={[cp.cap, { color: colors.ink }]}>Atur kecerahan & kepekatan</Text>
      <View
        style={cp.trackWrap}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          toneWRef.current = w;
          setToneW(w);
        }}
        {...toneResponder.panHandlers}
      >
        <LinearGradient
          colors={[hslToHex(hue, 88, 56), hslToHex(hue, 82, 44), hslToHex(hue, 76, 28)]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={cp.track}
        />
        <View pointerEvents="none" style={[cp.thumb, { left: toneThumbLeft, backgroundColor: liveColor }]} />
      </View>

      <View style={cp.hexRow}>
        <View style={[cp.preview, { backgroundColor: liveColor, borderColor: colors.surface }]} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[cp.cap, { color: colors.muted }]}>Kode warna (HEX)</Text>
          <TextInput
            value={hexInput}
            onChangeText={(txt) => {
              const cleaned = txt.toUpperCase().replace(/[^#0-9A-F]/g, '').slice(0, 7);
              setHexInput(cleaned);
              const parsed = normalizeHex(cleaned);
              if (parsed) {
                const hsl = hexToHsl(parsed);
                setHue(hsl.h);
                setToneRatio(Math.max(0, Math.min(1, (56 - hsl.l) / 28)));
                onChange(parsed);
              }
            }}
            placeholder="#2563EB"
            autoCapitalize="characters"
            autoCorrect={false}
            style={[cp.hexInput, { borderColor: colors.line, backgroundColor: colors.surface, color: colors.ink }]}
          />
        </View>
      </View>
    </View>
  );
}

const cp = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 10 },
  cap: { fontSize: 12, fontWeight: '700' },
  trackWrap: { height: 32, justifyContent: 'center', position: 'relative' },
  track: { height: 22, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.9)' },
  thumb: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 2 },
  preview: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 2.5,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  hexInput: {
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
  },
});

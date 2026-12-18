import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable, type GlassStyle } from 'expo-glass-effect';
import React from 'react';
import { Platform, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

/**
 * True on iOS 26+ when Liquid Glass API and compiler support are active at runtime.
 * Falls back cleanly to false on older iOS versions and Android.
 */
export function supportsLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return Boolean(isLiquidGlassAvailable() && isGlassEffectAPIAvailable());
  } catch {
    return false;
  }
}

export function GlassSurface({
  children,
  style,
  fallbackStyle,
  glassStyle = 'regular',
  interactive = false,
  tintColor,
  enabled = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  fallbackStyle?: StyleProp<ViewStyle>;
  glassStyle?: GlassStyle;
  interactive?: boolean;
  tintColor?: ColorValue;
  enabled?: boolean;
}) {
  if (enabled && supportsLiquidGlass()) {
    return (
      <GlassView style={style} glassEffectStyle={glassStyle} isInteractive={interactive} tintColor={tintColor} colorScheme="light">
        {children}
      </GlassView>
    );
  }
  return <View style={[fallbackStyle, style]}>{children}</View>;
}

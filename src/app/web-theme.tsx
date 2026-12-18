import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Btn, Card, Chips, H2, Label, P, Row, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import type { AppearanceConfig } from '../shared/types';

const WEB_PALETTES: { id: AppearanceConfig['uiPalette']; label: string; dot: string }[] = [
  { id: 'emerald', label: 'Zamrud', dot: '#0d4a38' },
  { id: 'ocean', label: 'Samudra', dot: '#0f4c75' },
  { id: 'terracotta', label: 'Terakota', dot: '#9a3412' },
  { id: 'sage', label: 'Sage', dot: '#3f6212' },
  { id: 'rosewood', label: 'Rosewood', dot: '#881337' },
  { id: 'charcoal', label: 'Monokrom', dot: '#18181b' },
];

const WEB_PRESETS: {
  id: AppearanceConfig['uiLayout'];
  name: string;
  tag: string;
  desc: string;
  recommendedPalette: AppearanceConfig['uiPalette'];
  recommendedFont: AppearanceConfig['uiFontStyle'];
  recommendedRadius: AppearanceConfig['uiRadius'];
  swatch: string;
}[] = [
  {
    id: 'traveloka',
    name: 'Gaya Traveloka',
    tag: 'Paling Familiar (OTA)',
    desc: 'Banner tegas + kalkulator mengambang + kartu kamar horizontal.',
    recommendedPalette: 'ocean',
    recommendedFont: 'modern',
    recommendedRadius: 'soft',
    swatch: '#0f4c75',
  },
  {
    id: 'tiket',
    name: 'Gaya Tiket.com',
    tag: 'Visual & Flash Deal',
    desc: 'Galeri Bento 5 foto di atas + grid kartu kamar dengan badge promo.',
    recommendedPalette: 'ocean',
    recommendedFont: 'modern',
    recommendedRadius: 'round',
    swatch: '#0284c7',
  },
  {
    id: 'trip',
    name: 'Gaya Trip.com',
    tag: 'Perbandingan Jelas',
    desc: 'Kolase foto bersanding peta lokasi mini + perbandingan durasi sewa.',
    recommendedPalette: 'charcoal',
    recommendedFont: 'modern',
    recommendedRadius: 'soft',
    swatch: '#1e3a8a',
  },
  {
    id: 'mamikos',
    name: 'Gaya Mamikos / Airbnb',
    tag: 'Khas Pencari Kost',
    desc: 'Galeri bersih + layout 2 kolom dengan kartu simulasi sticky.',
    recommendedPalette: 'emerald',
    recommendedFont: 'modern',
    recommendedRadius: 'round',
    swatch: '#0d4a38',
  },
  {
    id: 'cove',
    name: 'Gaya Cove / Butik',
    tag: 'Tampilan Bawaan',
    desc: 'Hero foto penuh editorial + katalog grid 3 kolom klasik G Kost.',
    recommendedPalette: 'emerald',
    recommendedFont: 'editorial',
    recommendedRadius: 'soft',
    swatch: '#0d4a38',
  },
];

const CARD_STYLES: { value: AppearanceConfig['uiCardStyle']; label: string }[] = [
  { value: 'default', label: 'Default' },
  { value: 'elevated', label: '3D Timbul' },
  { value: 'glass', label: 'Kaca / Glass' },
  { value: 'frost', label: 'Frost' },
  { value: 'gradient', label: 'Gradasi' },
  { value: 'outlined', label: 'Garis Tegas' },
];

const RADII: { value: AppearanceConfig['uiRadius']; label: string }[] = [
  { value: 'soft', label: 'Lembut' },
  { value: 'round', label: 'Bulat' },
  { value: 'sharp', label: 'Tegas' },
];

const FONTS: { value: AppearanceConfig['uiFontStyle']; label: string }[] = [
  { value: 'editorial', label: 'Editorial' },
  { value: 'modern', label: 'Modern' },
  { value: 'classic', label: 'Klasik' },
];

const LAYOUTS: { value: AppearanceConfig['uiLayout']; label: string }[] = [
  { value: 'traveloka', label: 'Traveloka' },
  { value: 'tiket', label: 'Tiket.com' },
  { value: 'trip', label: 'Trip.com' },
  { value: 'mamikos', label: 'Mamikos' },
  { value: 'cove', label: 'Cove' },
  { value: 'split', label: 'Split' },
  { value: 'compact', label: 'Compact' },
];

export default function WebThemeScreen() {
  const { account, act } = useApp();
  const { colors } = useAppTheme();
  const [busy, setBusy] = useState(false);

  const [draft, setDraft] = useState<AppearanceConfig>({
    uiLayout: account?.settings?.uiLayout || 'cove',
    uiPalette: account?.settings?.uiPalette || 'emerald',
    uiCardStyle: account?.settings?.uiCardStyle || 'default',
    uiRadius: account?.settings?.uiRadius || 'soft',
    uiFontStyle: account?.settings?.uiFontStyle || 'editorial',
  });

  useEffect(() => {
    if (!account?.settings) return;
    setDraft((prev) => ({
      uiLayout: account.settings?.uiLayout || prev.uiLayout,
      uiPalette: account.settings?.uiPalette || prev.uiPalette,
      uiCardStyle: account.settings?.uiCardStyle || prev.uiCardStyle,
      uiRadius: account.settings?.uiRadius || prev.uiRadius,
      uiFontStyle: account.settings?.uiFontStyle || prev.uiFontStyle,
    }));
  }, [account?.settings]);

  const patch = (p: Partial<AppearanceConfig>) => setDraft((d) => ({ ...d, ...p }));

  const save = async () => {
    setBusy(true);
    await act('Tampilan & tema web global berhasil disimpan.', 'saveSettings', draft);
    setBusy(false);
  };

  return (
    <Screen>
      <Card>
        <P muted size={13}>
          Perubahan di sini langsung mengubah tampilan halaman utama griyakos.vercel.app untuk semua pengunjung dan calon penghuni secara global.
        </P>
      </Card>

      <H2>Preset beranda populer (1-ketuk)</H2>
      {WEB_PRESETS.map((preset) => {
        const active = draft.uiLayout === preset.id;
        return (
          <Card key={preset.id} style={active ? { borderColor: colors.accent, borderWidth: 2 } : undefined}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: 8, flex: 1 }}>
                <View style={[wt.swatchDot, { backgroundColor: preset.swatch }]} />
                <P bold>{preset.name}</P>
              </Row>
              <Badge text={preset.tag} tone={active ? 'green' : 'soft'} />
            </Row>
            <P muted size={12}>
              {preset.desc}
            </P>
            <Row style={{ gap: 8 }}>
              <Btn
                small
                tone={active ? 'primary' : 'quiet'}
                style={{ flex: 1 }}
                title={active ? 'Layout terpilih' : 'Pilih layout'}
                onPress={() => patch({ uiLayout: preset.id })}
              />
              <Btn
                small
                tone="quiet"
                style={{ flex: 1 }}
                title="Pakai paket rekomendasi"
                onPress={() =>
                  patch({
                    uiLayout: preset.id,
                    uiPalette: preset.recommendedPalette,
                    uiFontStyle: preset.recommendedFont,
                    uiRadius: preset.recommendedRadius,
                  })
                }
              />
            </Row>
          </Card>
        );
      })}

      <H2>Kustomisasi detail web</H2>
      <Card style={{ gap: 12 }}>
        <Label>Palet warna web</Label>
        <View style={wt.paletteGrid}>
          {WEB_PALETTES.map((p) => {
            const on = draft.uiPalette === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => patch({ uiPalette: p.id })}
                style={[
                  wt.palettePill,
                  {
                    backgroundColor: on ? colors.accentSoft : colors.soft,
                    borderColor: on ? colors.accent : colors.line,
                  },
                ]}
              >
                <View style={[wt.dot, { backgroundColor: p.dot }]} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: on ? colors.accent : colors.ink }}>
                  {p.label}
                </Text>
                {on ? <Ionicons name="checkmark-circle" size={15} color={colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>

        <Label>Tata letak</Label>
        <Chips<AppearanceConfig['uiLayout']> value={draft.uiLayout} onChange={(uiLayout) => patch({ uiLayout })} options={LAYOUTS} scroll />

        <Label>Model kartu</Label>
        <Chips<AppearanceConfig['uiCardStyle']> value={draft.uiCardStyle} onChange={(uiCardStyle) => patch({ uiCardStyle })} options={CARD_STYLES} />

        <Label>Bentuk sudut</Label>
        <Chips<AppearanceConfig['uiRadius']> value={draft.uiRadius} onChange={(uiRadius) => patch({ uiRadius })} options={RADII} />

        <Label>Gaya font</Label>
        <Chips<AppearanceConfig['uiFontStyle']> value={draft.uiFontStyle} onChange={(uiFontStyle) => patch({ uiFontStyle })} options={FONTS} />
      </Card>

      <Btn icon="save-outline" title="Simpan tema web global" onPress={save} busy={busy} />
      <Btn tone="quiet" icon="globe-outline" title="Pratinjau di Beranda Web" onPress={() => router.push('/web')} />
    </Screen>
  );
}

const wt = StyleSheet.create({
  swatchDot: { width: 16, height: 16, borderRadius: 8 },
  paletteGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  palettePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
});

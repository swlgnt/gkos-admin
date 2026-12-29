import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ColorPicker } from '../components/ColorPicker';
import { TabOrderEditor } from '../components/TabOrderEditor';
import { Badge, Btn, Card, Chips, H2, KeyVal, Label, P, Row, Screen, SwitchRow } from '../components/ui';
import { API_BASE, backendIsOutdated } from '../lib/api';
import {
  APP_ICON_MODEL_FILTERS,
  APP_ICON_PACK,
  getAppIconSource,
  type AppIconId,
  type AppIconModel,
} from '../lib/appIcons';
import { DEFAULT_PREFS, getNotifyPrefs, runPulse, setNotifyPrefs, setupNotifications, type NotifyPrefs } from '../lib/notify';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import { APP_PALETTE_LIST, APP_SURFACE_STYLES, type AppSurfaceStyle } from '../lib/themePresets';
import { currentVersionLabel } from '../lib/update';
import { DEFAULT_QRIS_CONFIG } from '../shared/format';
import type { AdminDeviceRecord } from '../shared/types';

export default function Settings() {
  const { account, email, adminName, call, act, logout, setPhase, toast, pulse } = useApp();
  const { palette, surface, customHex, appIcon, colors, setPalette, setSurface, setCustomHex, setAppIcon } = useAppTheme();
  const [prefs, setPrefs] = useState<NotifyPrefs>(DEFAULT_PREFS);
  const [devices, setDevices] = useState<AdminDeviceRecord[] | null>(null);
  const [busy, setBusy] = useState('');
  const [draggingControl, setDraggingControl] = useState(false);
  const [showCustomPicker, setShowCustomPicker] = useState(palette === 'custom');
  const [iconFilter, setIconFilter] = useState<'all' | AppIconModel>('all');

  const visibleIcons = iconFilter === 'all' ? APP_ICON_PACK : APP_ICON_PACK.filter((item) => item.model === iconFilter);

  const chooseAppIcon = async (iconId: AppIconId, label: string) => {
    const res = await setAppIcon(iconId);
    if (res.applied) {
      toast(
        Platform.OS === 'android'
          ? `Ikon "${label}" dipilih. Launcher Android memperbarui ikon dalam beberapa detik.`
          : `Ikon aplikasi diubah ke "${label}".`
      );
      return;
    }
    toast(`Ikon "${label}" disimpan untuk tampilan dalam aplikasi.`);
  };

  const loadDevices = useCallback(async () => {
    try {
      setDevices(await call<AdminDeviceRecord[]>('listAdminDevices'));
    } catch {
      setDevices([]);
    }
  }, [call]);

  useEffect(() => {
    getNotifyPrefs().then(setPrefs);
    loadDevices();
  }, [loadDevices]);

  const updatePrefs = (patch: Partial<NotifyPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    setNotifyPrefs(next);
  };

  const testNow = async () => {
    setBusy('test');
    try {
      const ok = await setupNotifications();
      const p = await runPulse();
      toast(
        ok
          ? `Cek selesai: ${p?.pendingOrders.length ?? 0} pesanan aktif, ${p?.feedbackNew.length ?? 0} kritik baru.`
          : 'Izin notifikasi belum diberikan. Aktifkan di Pengaturan HP.',
        !ok
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal cek.', true);
    } finally {
      setBusy('');
    }
  };

  const revoke = (d: AdminDeviceRecord) =>
    Alert.alert('Cabut perangkat ini?', `${d.name} (${d.email})`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Cabut',
        style: 'destructive',
        onPress: async () => {
          try {
            await call('revokeAdminDevice', d.id);
            toast('Perangkat dicabut.');
            loadDevices();
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Gagal mencabut.', true);
          }
        },
      },
    ]);

  const signOut = () =>
    Alert.alert('Keluar dari HP ini?', 'Login di HP ini dihapus dan perangkat dicabut. Untuk masuk lagi perlu OTP.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => logout(true) },
    ]);

  const currentSurfaceMeta = APP_SURFACE_STYLES.find((s) => s.id === surface);
  const webUi = account?.settings;
  const reminderActive = webUi?.autoRemindActive ?? webUi?.autoRemindEnabled;
  const channels = [webUi?.autoRemindWa !== false && 'WA', webUi?.autoRemindEmail !== false && 'Email', webUi?.autoRemindTg !== false && 'Telegram'].filter(Boolean);
  const qrisCfg = { ...DEFAULT_QRIS_CONFIG, ...(account?.settings?.qris || {}) };
  const hasQrisPayload = Boolean(qrisCfg.staticPayload?.trim());

  const toggleQrisField = async (patch: { enabled?: boolean; includeInWa?: boolean }) => {
    if (patch.enabled === true && !hasQrisPayload) {
      toast('Payload QRIS statis belum diatur. Upload gambar QRIS 1x di Panel Admin Web.', true);
      return;
    }
    const payload: Record<string, boolean> = {};
    if (patch.enabled !== undefined) payload.qrisEnabled = patch.enabled;
    if (patch.includeInWa !== undefined) payload.qrisIncludeInWa = patch.includeInWa;
    setBusy('qris');
    await act('Pengaturan QRIS DANA diperbarui.', 'saveSettings', payload);
    setBusy('');
  };

  return (
    <Screen scrollEnabled={!draggingControl}>
      <Card>
        <KeyVal k="Nama" v={adminName || '-'} />
        <KeyVal k="Akun" v={email || '-'} />
        <KeyVal k="Versi aplikasi" v={currentVersionLabel()} />
        <KeyVal k="Versi backend" v={pulse?.version || '-'} />
        {pulse && backendIsOutdated(pulse.version) ? <Badge text="Backend perlu diperbarui" tone="rose" /> : null}
      </Card>

      <Btn tone="quiet" icon="cloud-download-outline" title="Cek pembaruan aplikasi" onPress={() => router.push('/update')} />

      <H2>Tampilan aplikasi</H2>
      <Card style={{ gap: 12 }}>
        <Label>Gaya kartu & tombol</Label>
        <Chips<AppSurfaceStyle>
          scroll
          value={surface}
          onChange={(v) => {
            setSurface(v);
          }}
          options={APP_SURFACE_STYLES.map((x) => ({ value: x.id, label: x.label }))}
        />
        {currentSurfaceMeta ? (
          <P muted size={12}>
            {currentSurfaceMeta.note}
          </P>
        ) : null}

        <Label>Warna tema (pilih cepat atau bebas)</Label>
        <View style={ss.swatchWrap}>
          {APP_PALETTE_LIST.map((p) => {
            const on = p.id === palette && !showCustomPicker;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  setShowCustomPicker(false);
                  setPalette(p.id);
                }}
                style={({ pressed }) => [
                  ss.swatch,
                  {
                    backgroundColor: on ? p.accentSoft : colors.soft,
                    borderColor: on ? p.accent : colors.line,
                  },
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}
              >
                <View style={[ss.dot, { backgroundColor: p.accent }]} />
                <Text style={[ss.swatchText, { color: on ? p.accent : colors.ink }]}>{p.label}</Text>
                {on ? <Ionicons name="checkmark-circle" size={16} color={p.accent} /> : null}
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => {
              setShowCustomPicker(true);
              if (palette !== 'custom') setCustomHex(customHex);
            }}
            style={({ pressed }) => [
              ss.swatch,
              {
                backgroundColor: palette === 'custom' || showCustomPicker ? colors.accentSoft : colors.soft,
                borderColor: palette === 'custom' || showCustomPicker ? colors.accent : colors.line,
              },
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <View style={[ss.dot, { backgroundColor: palette === 'custom' ? colors.accent : customHex }]} />
            <Text style={[ss.swatchText, { color: palette === 'custom' || showCustomPicker ? colors.accent : colors.ink }]}>
              Warna bebas
            </Text>
            {palette === 'custom' ? <Ionicons name="color-wand" size={15} color={colors.accent} /> : null}
          </Pressable>
        </View>

        {showCustomPicker || palette === 'custom' ? (
          <ColorPicker
            value={customHex}
            onChange={(hex) => setCustomHex(hex)}
            onDragChange={setDraggingControl}
          />
        ) : null}
      </Card>

      <H2>Paket ikon aplikasi</H2>
      <Card style={{ gap: 12 }}>
        <P muted size={12}>
          Pilih model &amp; warna ikon untuk layar utama HP serta layar kunci PIN.
        </P>
        <Chips<'all' | AppIconModel>
          scroll
          value={iconFilter}
          onChange={setIconFilter}
          options={APP_ICON_MODEL_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
        />
        <View style={ss.iconGrid}>
          {visibleIcons.map((item) => {
            const active = item.id === appIcon;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => chooseAppIcon(item.id, item.label)}
                style={({ pressed }) => [
                  ss.iconCard,
                  {
                    backgroundColor: active ? colors.accentSoft : colors.soft,
                    borderColor: active ? colors.accent : colors.line,
                  },
                  pressed && { transform: [{ scale: 0.97 }] },
                ]}
              >
                <View style={ss.iconImgWrap}>
                  <Image source={getAppIconSource(item.id)} style={ss.iconImg} />
                  {active ? (
                    <View style={[ss.iconCheck, { backgroundColor: colors.accent }]}>
                      <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                    </View>
                  ) : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    numberOfLines={1}
                    style={[ss.iconLabel, { color: active ? colors.accent : colors.ink }]}
                  >
                    {item.label}
                  </Text>
                  <Text numberOfLines={1} style={[ss.iconMeta, { color: colors.muted }]}>
                    {item.modelLabel}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <H2>Tema web global</H2>
      <Card style={{ gap: 10 }}>
        <P muted size={13}>
          Ubah tata letak, palet warna, model kartu, dan font halaman publik griyakos.vercel.app untuk seluruh pengunjung langsung dari HP.
        </P>
        <KeyVal k="Tata letak aktif" v={webUi?.uiLayout || 'cove'} />
        <KeyVal k="Palet warna web" v={webUi?.uiPalette || 'emerald'} />
        <KeyVal k="Model kartu web" v={webUi?.uiCardStyle || 'default'} />
        <Btn
          small
          icon="color-palette-outline"
          title="Atur tampilan & tema web global"
          onPress={() => router.push('/web-theme')}
        />
      </Card>

      <H2>Pembayaran QRIS DANA (Toggle cepat)</H2>
      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <P bold>{qrisCfg.merchantName || 'Griya Kost Putri'}</P>
          <Badge text={qrisCfg.enabled && hasQrisPayload ? 'Aktif' : 'Nonaktif'} tone={qrisCfg.enabled && hasQrisPayload ? 'green' : 'soft'} />
        </Row>
        <KeyVal k="Payload QRIS statis" v={hasQrisPayload ? 'Terpasang' : 'Belum diatur di Web Admin'} />
        <SwitchRow
          label="Aktifkan QRIS DANA Dinamis"
          value={Boolean(qrisCfg.enabled && hasQrisPayload)}
          onChange={(enabled) => toggleQrisField({ enabled })}
        />
        <SwitchRow
          label="Default lampirkan QRIS saat kirim WA Bot"
          value={Boolean(qrisCfg.includeInWa)}
          onChange={(includeInWa) => toggleQrisField({ includeInWa })}
        />
        <P muted size={12}>
          Unggah &amp; pindai gambar QRIS statis awal cukup dilakukan 1x di Panel Admin Web.
        </P>
      </Card>

      <H2>Pengingat otomatis pembayaran</H2>
      <Card style={{ gap: 10 }}>
        <Row style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
          <Badge text={reminderActive ? 'Aktif' : 'Nonaktif'} tone={reminderActive ? 'green' : 'soft'} />
          <P bold>{String(webUi?.autoRemindHour ?? 9).padStart(2, '0')}:00 WIB</P>
        </Row>
        <P muted>{channels.join(' / ') || 'Belum ada saluran aktif'}</P>
        <Btn icon="alarm-outline" title="Atur pengingat otomatis" onPress={() => router.push('/auto-remind')} />
      </Card>

      <H2>Tab di bawah</H2>
      <Card>
        <TabOrderEditor onDragChange={setDraggingControl} />
      </Card>

      <H2>Notifikasi</H2>
      <Card>
        <P muted size={13}>
          Aplikasi mengecek server tiap 1 menit saat dibuka, dan berkala di latar belakang (jadwal diatur sistem HP, bisa lebih jarang). Telegram tetap jadi notifikasi utama.
        </P>
        <SwitchRow label="Pesanan baru" value={prefs.orders} onChange={(orders) => updatePrefs({ orders })} />
        <SwitchRow label="Bukti transfer masuk" value={prefs.proofs} onChange={(proofs) => updatePrefs({ proofs })} />
        <SwitchRow label="Kritik & saran baru" value={prefs.feedback} onChange={(feedback) => updatePrefs({ feedback })} />
        <Btn small tone="quiet" title="Cek sekarang" onPress={testNow} busy={busy === 'test'} />
      </Card>

      <H2>Keamanan</H2>
      <Card>
        <P muted size={13}>
          Aplikasi terkunci otomatis setelah 5 menit di latar belakang. Login perangkat berlaku selama dipakai minimal sekali dalam 90 hari.
        </P>
        <Btn small tone="quiet" title="Ganti PIN" onPress={() => setPhase('setpin')} />
      </Card>

      <H2>Perangkat terdaftar</H2>
      {devices === null ? (
        <Card>
          <P muted>Memuat...</P>
        </Card>
      ) : (
        devices.map((d) => (
          <Card key={d.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P bold>
                {d.name}
                {d.current ? ' (HP ini)' : ''}
              </P>
              <Badge text={d.status} tone={d.status === 'Aktif' ? 'green' : 'soft'} />
            </Row>
            <P muted size={12}>
              {d.email} · {d.platform} · terakhir {d.lastUsedAt || '-'}
            </P>
            {d.status === 'Aktif' && !d.current ? <Btn small tone="quiet" title="Cabut" onPress={() => revoke(d)} /> : null}
          </Card>
        ))
      )}

      <Btn tone="quiet" title="Buka panel admin web" onPress={() => Linking.openURL(`${API_BASE}/admin`)} />
      <Btn tone="danger" title="Keluar dari HP ini" onPress={signOut} />
    </Screen>
  );
}

const ss = StyleSheet.create({
  swatchWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  dot: { width: 14, height: 14, borderRadius: 7 },
  swatchText: { fontSize: 13, fontWeight: '700' },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  iconImgWrap: { position: 'relative', width: 44, height: 44 },
  iconImg: { width: 44, height: 44, borderRadius: 10 },
  iconCheck: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  iconLabel: { fontSize: 12.5, fontWeight: '700' },
  iconMeta: { fontSize: 11, fontWeight: '500' },
});

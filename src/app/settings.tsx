import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { Badge, Btn, Card, H2, KeyVal, P, Row, Screen, SwitchRow } from '../components/ui';
import { API_BASE, backendIsOutdated } from '../lib/api';
import { DEFAULT_PREFS, getNotifyPrefs, runPulse, setNotifyPrefs, setupNotifications, type NotifyPrefs } from '../lib/notify';
import { useApp } from '../lib/store';
import { currentVersionLabel } from '../lib/update';
import type { AdminDeviceRecord } from '../shared/types';

export default function Settings() {
  const { email, adminName, call, logout, setPhase, toast, pulse } = useApp();
  const [prefs, setPrefs] = useState<NotifyPrefs>(DEFAULT_PREFS);
  const [devices, setDevices] = useState<AdminDeviceRecord[] | null>(null);
  const [busy, setBusy] = useState('');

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

  return (
    <Screen>
      <Card>
        <KeyVal k="Nama" v={adminName || '-'} />
        <KeyVal k="Akun" v={email || '-'} />
        <KeyVal k="Versi aplikasi" v={currentVersionLabel()} />
        <KeyVal k="Versi backend" v={pulse?.version || '-'} />
        {pulse && backendIsOutdated(pulse.version) ? <Badge text="Backend perlu diperbarui" tone="rose" /> : null}
      </Card>

      <Btn tone="quiet" icon="cloud-download-outline" title="Cek pembaruan aplikasi" onPress={() => router.push('/update')} />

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

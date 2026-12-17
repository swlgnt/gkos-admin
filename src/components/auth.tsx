import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rpc } from '../lib/api';
import { setupNotifications } from '../lib/notify';
import { MAX_PIN_FAILS, getPin, getPinFails, savePin, saveDevice, setPinFails } from '../lib/secure';
import { useApp } from '../lib/store';
import { Btn, C, Field, H1, P } from './ui';

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={a.shell}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={a.inner}>
        <View style={a.brand}>
          <Image source={require('../../assets/icon.png')} style={a.logo} />
          <Text style={a.brandText}>G Kost Admin</Text>
        </View>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------- Login OTP (sekali per HP) ---------- */
export function LoginView() {
  const { signedIn, toast } = useApp();
  const [step, setStep] = useState<'id' | 'otp'>('id');
  const [ident, setIdent] = useState('');
  const [code, setCode] = useState('');
  const [masked, setMasked] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const requestCode = async () => {
    const id = ident.trim();
    if (!id) return;
    setBusy(true);
    try {
      const res = await rpc<{
        registered?: boolean;
        statusReason?: 'inactive' | 'not_registered';
        throttled?: boolean;
        channel?: 'whatsapp' | 'email';
        maskedTarget?: string;
        whatsapp?: string;
      }>('requestCode', id);
      if (!res || res.registered === false) {
        setNotice(
          res?.statusReason === 'inactive'
            ? 'Akun ini sudah nonaktif. Minta admin utama mengaktifkannya lagi di panel web (Pengguna).'
            : 'Email atau nomor WhatsApp ini belum terdaftar sebagai admin G Kost. Periksa penulisannya, atau minta admin utama menambahkannya di panel web (Pengguna, peran Admin).'
        );
        return;
      }
      setNotice('');
      setMasked(`${res.channel === 'whatsapp' ? 'WhatsApp' : 'email'} ${res.maskedTarget || id}`);
      if (res.throttled) toast('Kode sebelumnya masih berlaku. Cek WhatsApp/email Anda, atau tunggu sebentar untuk kirim ulang.');
      setStep('otp');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengirim kode.', true);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) {
      toast('Masukkan 6 digit kode OTP.', true);
      return;
    }
    setBusy(true);
    try {
      const res = await rpc<{ token: string; role: string }>('verifyCode', ident.trim(), clean);
      if (!res?.token || res.token === '__cookie__') {
        throw new Error('Server web belum mendukung aplikasi admin. Pastikan versi terbaru sudah di-deploy ke Vercel.');
      }
      if (res.role !== 'admin') {
        rpc('logout', res.token).catch(() => {});
        throw new Error('Aplikasi ini khusus admin G Kost.');
      }
      const deviceName = Device.deviceName || Device.modelName || (Platform.OS === 'ios' ? 'iPhone' : 'HP Android');
      let reg: { deviceToken: string; email: string; name?: string };
      try {
        reg = await rpc<{ deviceToken: string; email: string; name?: string }>('registerAdminDevice', res.token, {
          name: deviceName,
          platform: Platform.OS,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (/tidak dikenal|tidak tersedia/i.test(msg)) {
          throw new Error('Backend belum diperbarui: Code.gs versi aplikasi admin belum di-deploy di Apps Script.');
        }
        throw err;
      }
      await saveDevice(reg.deviceToken, reg.email, reg.name || '');
      await signedIn(reg.email, reg.name || '');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Kode salah atau kedaluwarsa.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      {step === 'id' ? (
        <View style={a.form}>
          <H1>Masuk sebagai admin</H1>
          <P muted>Login OTP cukup sekali di HP ini. Setelah itu aplikasi dibuka dengan Face ID, sidik jari, atau PIN.</P>
          <Field
            label="Email atau nomor WhatsApp admin"
            value={ident}
            onChangeText={(v) => {
              setIdent(v);
              if (notice) setNotice('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            placeholder="nama@gmail.com atau 0812..."
            returnKeyType="send"
            onSubmitEditing={requestCode}
          />
          {notice ? (
            <View style={a.notice}>
              <Text style={a.noticeText}>{notice}</Text>
            </View>
          ) : null}
          <Btn title="Kirim kode OTP" onPress={requestCode} busy={busy} />
        </View>
      ) : (
        <View style={a.form}>
          <H1>Masukkan kode</H1>
          <P muted>Kode 6 digit dikirim ke {masked}.</P>
          <Field
            label="Kode OTP"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            textContentType="oneTimeCode"
            returnKeyType="done"
            onSubmitEditing={verify}
          />
          <Btn title="Masuk" onPress={verify} busy={busy} />
          <Btn title="Ganti email / nomor" tone="quiet" onPress={() => setStep('id')} />
        </View>
      )}
    </Shell>
  );
}

/* ---------- PIN pad ---------- */
function PinPad({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: (v: string) => void }) {
  const press = (k: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (k === 'del') return onChange(value.slice(0, -1));
    if (value.length >= 6) return;
    const next = value + k;
    onChange(next);
    if (next.length === 6) setTimeout(() => onDone(next), 80);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return (
    <View style={{ gap: 18 }}>
      <View style={a.dots}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={[a.dot, i < value.length && a.dotOn]} />
        ))}
      </View>
      <View style={a.pad}>
        {keys.map((k, i) =>
          k === '' ? (
            <View key={i} style={a.key} />
          ) : (
            <Pressable key={i} onPress={() => press(k)} style={({ pressed }) => [a.key, a.keyBtn, pressed && { backgroundColor: C.accentSoft }]}>
              <Text style={a.keyText}>{k === 'del' ? '⌫' : k}</Text>
            </Pressable>
          )
        )}
      </View>
    </View>
  );
}

/* ---------- Buat / ganti PIN ---------- */
export function SetPinView() {
  const { setPhase, toast } = useApp();
  const [first, setFirst] = useState('');
  const [value, setValue] = useState('');

  const done = async (v: string) => {
    if (!first) {
      setFirst(v);
      setValue('');
      return;
    }
    if (v !== first) {
      toast('PIN tidak sama. Ulangi dari awal.', true);
      setFirst('');
      setValue('');
      return;
    }
    await savePin(v);
    await setupNotifications().catch(() => false);
    toast('PIN tersimpan. Aplikasi siap dipakai.');
    setPhase('ready');
  };

  return (
    <Shell>
      <View style={a.form}>
        <H1>{first ? 'Ulangi PIN' : 'Buat PIN 6 digit'}</H1>
        <P muted>PIN dipakai bila Face ID atau sidik jari tidak tersedia. Salah PIN {MAX_PIN_FAILS} kali menghapus login di HP ini.</P>
        <PinPad value={value} onChange={setValue} onDone={done} />
      </View>
    </Shell>
  );
}

/* ---------- Kunci aplikasi ---------- */
export function LockView() {
  const { setPhase, logout, toast, email } = useApp();
  const [value, setValue] = useState('');
  const [bioLabel, setBioLabel] = useState('');
  const prompting = useRef(false);
  const autoTried = useRef(false);

  const unlockBio = useCallback(async () => {
    if (prompting.current || AppState.currentState !== 'active') return;
    prompting.current = true;
    try {
      const has = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      if (!has) return;
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Buka G Kost Admin',
        cancelLabel: 'Pakai PIN',
        disableDeviceFallback: true,
      });
      if (res.success) {
        await setPinFails(0);
        setPhase('ready');
      }
    } catch {
      // fall back to PIN
    } finally {
      prompting.current = false;
    }
  }, [setPhase]);

  useEffect(() => {
    (async () => {
      const types: LocalAuthentication.AuthenticationType[] = await LocalAuthentication.supportedAuthenticationTypesAsync().catch(
        () => [] as LocalAuthentication.AuthenticationType[]
      );
      setBioLabel(
        types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
          ? 'Face ID'
          : types.length
          ? 'Sidik jari'
          : ''
      );
      if (!autoTried.current) {
        autoTried.current = true;
        unlockBio();
      }
    })();
  }, [unlockBio]);

  const check = async (v: string) => {
    const pin = await getPin();
    if (v === pin) {
      await setPinFails(0);
      setPhase('ready');
      return;
    }
    const fails = (await getPinFails()) + 1;
    setValue('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (fails >= MAX_PIN_FAILS) {
      await logout(true);
      toast(`PIN salah ${MAX_PIN_FAILS} kali. Login di HP ini dihapus, silakan login OTP lagi.`, true);
      return;
    }
    await setPinFails(fails);
    toast(`PIN salah. Sisa ${MAX_PIN_FAILS - fails} kali percobaan.`, true);
  };

  return (
    <Shell>
      <View style={a.form}>
        <H1>Aplikasi terkunci</H1>
        <P muted>{email}</P>
        <PinPad value={value} onChange={setValue} onDone={check} />
        {bioLabel ? <Btn title={`Buka dengan ${bioLabel}`} tone="quiet" onPress={unlockBio} /> : null}
      </View>
    </Shell>
  );
}

const a = StyleSheet.create({
  shell: { flex: 1, backgroundColor: C.bg },
  inner: { flex: 1, padding: 24, justifyContent: 'center', gap: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'center' },
  logo: { width: 52, height: 52, borderRadius: 14 },
  brandText: { fontSize: 20, fontWeight: '800', color: C.accent },
  form: { gap: 14, width: '100%', maxWidth: 420, alignSelf: 'center' },
  notice: { backgroundColor: C.amberSoft, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#FCD34D' },
  noticeText: { color: '#78350F', fontSize: 14, lineHeight: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: C.accent },
  dotOn: { backgroundColor: C.accent },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, maxWidth: 300, alignSelf: 'center' },
  key: { width: 76, height: 64, alignItems: 'center', justifyContent: 'center' },
  keyBtn: { borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  keyText: { fontSize: 24, fontWeight: '700', color: C.ink },
});

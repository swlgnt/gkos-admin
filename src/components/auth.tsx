import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rpc } from '../lib/api';
import { loginRejectionNotice, type LoginStatusReason } from '../lib/authNotice';
import { setupNotifications } from '../lib/notify';
import { MAX_PIN_FAILS, getPin, getPinFails, savePin, saveDevice, setPinFails } from '../lib/secure';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import { GlassSurface, supportsLiquidGlass } from './glass';
import { Btn, C, cardDepthStyle, Field, H1, P } from './ui';

function BrandIcon() {
  const { colors } = useAppTheme();
  return (
    <LinearGradient
      colors={colors.heroGrad}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        a.logo,
        Platform.select({
          ios: { shadowColor: colors.shadowColor, shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
          default: { elevation: 5 },
        }),
      ]}
    >
      <Ionicons name="home-outline" size={28} color="#FFFFFF" />
    </LinearGradient>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <LinearGradient
      colors={[colors.accentSoft, colors.bg, colors.soft]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[a.shell, { backgroundColor: colors.bg }]}
    >
      <SafeAreaView style={a.safe}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={a.inner}>
          <View style={a.brand}>
            <BrandIcon />
            <Text style={[a.brandText, { color: colors.accent }]}>G Kost Admin</Text>
          </View>
          {children}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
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
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);

  const requestCode = async () => {
    const id = ident.trim();
    if (!id) {
      setNotice({
        title: 'Isi Email atau No. WhatsApp',
        body: 'Masukkan email atau nomor WhatsApp admin G Kost terlebih dahulu.',
      });
      return;
    }
    setBusy(true);
    try {
      const res = await rpc<{
        registered?: boolean;
        statusReason?: LoginStatusReason;
        throttled?: boolean;
        channel?: 'whatsapp' | 'email';
        maskedTarget?: string;
        whatsapp?: string;
      }>('requestCode', id, 'auto', true);
      if (!res || res.registered === false) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        setNotice(loginRejectionNotice(res?.statusReason));
        return;
      }
      setNotice(null);
      setMasked(`${res.channel === 'whatsapp' ? 'WhatsApp' : 'email'} ${res.maskedTarget || id}`);
      if (res.throttled) toast('Kode sebelumnya masih berlaku. Cek WhatsApp/email Anda, atau tunggu sebentar untuk kirim ulang.');
      setStep('otp');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim kode.';
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      if (/periksa alamat email|nomor|format|admin|terdaftar|nonaktif/i.test(msg)) {
        setNotice({ title: 'Tidak dapat masuk', body: msg });
      } else {
        toast(msg, true);
      }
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

  const { colors, surface } = useAppTheme();
  const glass = surface === 'glass' && supportsLiquidGlass();
  return (
    <Shell>
      <GlassSurface
        enabled={glass}
        glassStyle="regular"
        tintColor="rgba(255,255,255,0.68)"
        style={[a.glassCard, !glass && cardDepthStyle(colors, surface)]}
        fallbackStyle={a.glassCardFallback}
      >
        {step === 'id' ? (
          <View style={a.form}>
            <H1>Masuk sebagai admin</H1>
            <P muted>Login OTP cukup sekali di HP ini. Setelah itu aplikasi dibuka dengan Face ID, sidik jari, atau PIN.</P>
            <Field
              label="Email atau nomor WhatsApp admin"
              value={ident}
              onChangeText={(v) => {
                setIdent(v);
                if (notice) setNotice(null);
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
                <Ionicons name="alert-circle" size={20} color={C.rose} style={{ marginTop: 1 }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={a.noticeTitle}>{notice.title}</Text>
                  <Text style={a.noticeText}>{notice.body}</Text>
                </View>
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
      </GlassSurface>
    </Shell>
  );
}

/* ---------- PIN pad ---------- */
function PinPad({
  value,
  onChange,
  onDone,
  bioType = '',
  onBioPress,
}: {
  value: string;
  onChange: (v: string) => void;
  onDone: (v: string) => void;
  bioType?: 'face' | 'fingerprint' | '';
  onBioPress?: () => void;
}) {
  const { colors, surface } = useAppTheme();
  const glass = surface === 'glass' && supportsLiquidGlass();
  const press = (k: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (k === 'del') return onChange(value.slice(0, -1));
    if (value.length >= 6) return;
    const next = value + k;
    onChange(next);
    if (next.length === 6) setTimeout(() => onDone(next), 80);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];
  return (
    <View style={{ gap: 18 }}>
      <View style={a.dots}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={[a.dot, { borderColor: colors.accent }, i < value.length && { backgroundColor: colors.accent }]} />
        ))}
      </View>
      <View style={a.pad}>
        {keys.map((k, i) => {
          if (k === 'bio') {
            if (!bioType || !onBioPress) return <View key={i} style={a.key} />;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={bioType === 'face' ? 'Buka dengan Face ID' : 'Buka dengan sidik jari'}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onBioPress();
                }}
                style={({ pressed }) => [pressed && { transform: [{ scale: 0.94 }] }]}
              >
                {({ pressed }) => (
                  <GlassSurface
                    enabled={glass}
                    glassStyle="regular"
                    interactive={glass}
                    tintColor="rgba(255,255,255,0.65)"
                    style={[a.key, a.keyGlass]}
                    fallbackStyle={[a.keyBtn, cardDepthStyle(colors, surface, pressed)]}
                  >
                    {bioType === 'face' ? (
                      <MaterialCommunityIcons name="face-recognition" size={28} color={colors.accent} />
                    ) : (
                      <Ionicons name="finger-print-outline" size={28} color={colors.accent} />
                    )}
                  </GlassSurface>
                )}
              </Pressable>
            );
          }

          return (
            <Pressable
              key={i}
              onPress={() => press(k)}
              style={({ pressed }) => [pressed && { transform: [{ scale: 0.94 }] }]}
            >
              {({ pressed }) => (
                <GlassSurface
                  enabled={glass}
                  glassStyle="regular"
                  interactive={glass}
                  tintColor="rgba(255,255,255,0.65)"
                  style={[a.key, a.keyGlass]}
                  fallbackStyle={[a.keyBtn, cardDepthStyle(colors, surface, pressed)]}
                >
                  {k === 'del' ? (
                    <Ionicons name="backspace-outline" size={24} color={colors.ink} />
                  ) : (
                    <Text style={[a.keyText, { color: colors.ink }]}>{k}</Text>
                  )}
                </GlassSurface>
              )}
            </Pressable>
          );
        })}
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
        <View style={a.centerHead}>
          <H1>{first ? 'Ulangi PIN' : 'Buat PIN 6 digit'}</H1>
          <P muted style={a.centerText}>
            PIN dipakai bila Face ID atau sidik jari tidak tersedia. Salah PIN {MAX_PIN_FAILS} kali menghapus login di HP ini.
          </P>
        </View>
        <PinPad value={value} onChange={setValue} onDone={done} />
      </View>
    </Shell>
  );
}

/* ---------- Kunci aplikasi ---------- */
export function LockView() {
  const { setPhase, logout, toast, email } = useApp();
  const [value, setValue] = useState('');
  const [bioType, setBioType] = useState<'face' | 'fingerprint' | ''>('');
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
      if (Platform.OS === 'android') {
        setBioType(types.length ? 'fingerprint' : '');
      } else {
        setBioType(
          types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
            ? 'face'
            : types.length
            ? 'fingerprint'
            : ''
        );
      }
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
        <View style={a.centerHead}>
          <H1>Aplikasi terkunci</H1>
          <P muted style={a.centerText}>
            {email}
          </P>
        </View>
        <PinPad value={value} onChange={setValue} onDone={check} bioType={bioType} onBioPress={unlockBio} />
      </View>
    </Shell>
  );
}

const a = StyleSheet.create({
  shell: { flex: 1, backgroundColor: C.bg },
  safe: { flex: 1 },
  inner: { flex: 1, padding: 24, justifyContent: 'center', gap: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'center' },
  logo: { width: 52, height: 52, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontSize: 20, fontWeight: '800', color: C.accent },
  glassCard: { borderRadius: 24, padding: 20, width: '100%', maxWidth: 420, alignSelf: 'center', overflow: 'hidden' },
  glassCardFallback: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  form: { gap: 14, width: '100%', maxWidth: 420, alignSelf: 'center' },
  centerHead: { alignItems: 'center', gap: 4 },
  centerText: { textAlign: 'center' },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: C.roseSoft, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#FDA4AF' },
  noticeTitle: { color: C.rose, fontSize: 13, fontWeight: '800' },
  noticeText: { color: '#881337', fontSize: 13, lineHeight: 19 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: C.accent },
  dotOn: { backgroundColor: C.accent },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, maxWidth: 300, alignSelf: 'center' },
  key: { width: 76, height: 64, alignItems: 'center', justifyContent: 'center' },
  keyGlass: { borderRadius: 18, overflow: 'hidden' },
  keyBtn: { borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  keyText: { fontSize: 24, fontWeight: '700', color: C.ink },
});

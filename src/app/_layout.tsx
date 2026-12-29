import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LockView, LoginView, SetPinView } from '../components/auth';
import { ToastHost } from '../components/ui';
import { setRpcDeviceMeta } from '../lib/api';
import { formatAdminDeviceLabel } from '../lib/deviceLabel';
import '../lib/notify'; // defines the background task at startup
import { AppProvider, useApp } from '../lib/store';
import { resolveDeepLinkRoute, useTabPrefs } from '../lib/tabPrefs';
import { ThemeProvider, useAppTheme } from '../lib/theme';

function Gate() {
  const { phase } = useApp();
  const { colors } = useAppTheme();
  const { hidden } = useTabPrefs();
  const lastResponse = Notifications.useLastNotificationResponse();

  // Tapping a notification opens the order / feedback screen once the app is unlocked.
  useEffect(() => {
    if (phase !== 'ready' || !lastResponse) return;
    const url = lastResponse.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) {
      router.push(resolveDeepLinkRoute(url, hidden) as never);
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    }
  }, [phase, lastResponse, hidden]);

  if (phase === 'ready') return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      {phase === 'boot' ? (
        <View style={[st.boot, { backgroundColor: colors.bg }]}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : phase === 'login' ? (
        <LoginView />
      ) : phase === 'setpin' ? (
        <SetPinView />
      ) : (
        <LockView />
      )}
    </View>
  );
}

function AppShell() {
  const { colors } = useAppTheme();
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: Platform.OS === 'ios' ? undefined : { backgroundColor: colors.bg },
          headerTransparent: Platform.OS === 'ios',
          headerBlurEffect: Platform.OS === 'ios' ? 'systemChromeMaterialLight' : undefined,
          headerShadowVisible: false,
          headerTintColor: colors.accent,
          headerTitleStyle: { color: colors.ink, fontWeight: '800' },
          contentStyle: { backgroundColor: colors.bg },
          headerBackTitle: 'Kembali',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="web"
          options={{
            title: 'Beranda Web',
            headerTransparent: false,
            headerBlurEffect: undefined,
            headerStyle: { backgroundColor: colors.bg },
          }}
        />
        <Stack.Screen name="today" options={{ title: 'Hari ini' }} />
        <Stack.Screen name="pesanan" options={{ title: 'Pesanan' }} />
        <Stack.Screen name="kamar" options={{ title: 'Kamar' }} />
        <Stack.Screen name="finance" options={{ title: 'Keuangan' }} />
        <Stack.Screen name="deposits" options={{ title: 'Deposit penghuni' }} />
        <Stack.Screen name="room-pricing" options={{ title: 'Harga & diskon kamar' }} />
        <Stack.Screen name="web-theme" options={{ title: 'Tema web global' }} />
        <Stack.Screen name="order/[id]" options={{ title: 'Detail pesanan' }} />
        <Stack.Screen name="room/[number]" options={{ title: 'Detail kamar' }} />
        <Stack.Screen name="finance-new" options={{ title: 'Catat keuangan' }} />
        <Stack.Screen name="audit-logs" options={{ title: 'Log aktivitas' }} />
        <Stack.Screen name="repairs" options={{ title: 'Laporan perbaikan' }} />
        <Stack.Screen name="repair/[id]" options={{ title: 'Perbaikan' }} />
        <Stack.Screen name="calendar" options={{ title: 'Kalender hunian' }} />
        <Stack.Screen name="announce" options={{ title: 'Pesan & pengumuman WA' }} />
        <Stack.Screen name="feedback" options={{ title: 'Kritik & saran' }} />
        <Stack.Screen name="mgm" options={{ title: 'Member Get Member' }} />
        <Stack.Screen name="users" options={{ title: 'Pengguna & penghuni' }} />
        <Stack.Screen name="settings" options={{ title: 'Pengaturan aplikasi' }} />
        <Stack.Screen name="auto-remind" options={{ title: 'Pengingat otomatis' }} />
        <Stack.Screen name="templates" options={{ title: 'Pesan & pengumuman WA' }} />
        <Stack.Screen name="update" options={{ title: 'Pembaruan aplikasi' }} />
      </Stack>
      <Gate />
      <ToastHost />
    </AppProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    setRpcDeviceMeta({
      platform: Platform.OS,
      device: formatAdminDeviceLabel({
        brand: Device.brand,
        modelName: Device.modelName,
        deviceName: Device.deviceName,
        osName: Device.osName,
        osVersion: Device.osVersion,
        platform: Platform.OS,
        appVersion: Constants.expoConfig?.version,
      }),
    });
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppShell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

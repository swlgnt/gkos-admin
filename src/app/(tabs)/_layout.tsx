import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import React, { useEffect, useRef } from 'react';
import { Platform, type ColorValue } from 'react-native';
import { C, type IconName } from '../../components/ui';
import { useApp } from '../../lib/store';
import { firstVisibleTab, useHiddenTabs, type TabName } from '../../lib/tabPrefs';

function icon(name: IconName, active: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => <Ionicons name={focused ? active : name} size={23} color={color as string} />;
}

/** Opens on "Hari ini"; "Beranda" (the public website) sits on the far left. */
export const unstable_settings = { initialRouteName: 'index' };

export default function TabsLayout() {
  const { pulse, account } = useApp();
  const { hidden, loaded } = useHiddenTabs();
  const pathname = usePathname();
  const redirected = useRef(false);
  // "Hari ini" is the start tab; if the admin hid it, open the first visible tab instead.
  useEffect(() => {
    if (!loaded || redirected.current) return;
    redirected.current = true;
    if (hidden.includes('index') && pathname === '/') router.replace(firstVisibleTab(hidden) as never);
  }, [loaded, hidden, pathname]);
  const hide = (n: TabName) => (hidden.includes(n) ? { href: null } : {});
  const waitingProof =
    pulse?.pendingOrders.filter((o) => o.status === 'WAITING_VERIFICATION').length ??
    (account?.orders || []).filter((o) => o.status === 'WAITING_VERIFICATION').length;

  if (Platform.OS === 'ios') {
    return (
      <NativeTabs tintColor={C.accent} minimizeBehavior="onScrollDown" badgeBackgroundColor={C.rose}>
        <NativeTabs.Trigger name="beranda" hidden={hidden.includes('beranda')}>
          <NativeTabs.Trigger.Icon
            sf="globe"
            src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="globe-outline" />}
          />
          <NativeTabs.Trigger.Label>Beranda</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="index" hidden={hidden.includes('index')}>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
            src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="today-outline" />}
          />
          <NativeTabs.Trigger.Label>Hari ini</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="orders" hidden={hidden.includes('orders')}>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'doc.text', selected: 'doc.text.fill' }}
            src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="receipt-outline" />}
          />
          <NativeTabs.Trigger.Label>Pesanan</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Badge hidden={!waitingProof}>
            {waitingProof ? String(waitingProof) : ''}
          </NativeTabs.Trigger.Badge>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="rooms" hidden={hidden.includes('rooms')}>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'bed.double', selected: 'bed.double.fill' }}
            src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="bed-outline" />}
          />
          <NativeTabs.Trigger.Label>Kamar</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="keuangan" hidden={hidden.includes('keuangan')}>
          <NativeTabs.Trigger.Icon
            sf={{ default: 'creditcard', selected: 'creditcard.fill' }}
            src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="wallet-outline" />}
          />
          <NativeTabs.Trigger.Label>Keuangan</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="more">
          <NativeTabs.Trigger.Icon
            sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }}
            src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="grid-outline" />}
          />
          <NativeTabs.Trigger.Label>Lainnya</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    );
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: '#8A9A92',
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.line },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700' },
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { color: C.ink, fontWeight: '800', fontSize: 18 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="beranda" options={{ ...hide('beranda'), title: 'Beranda', headerShown: false, tabBarIcon: icon('globe-outline', 'globe') }} />
      <Tabs.Screen name="index" options={{ ...hide('index'), title: 'Hari ini', tabBarIcon: icon('today-outline', 'today') }} />
      <Tabs.Screen
        name="orders"
        options={{
          ...hide('orders'),
          title: 'Pesanan',
          tabBarBadge: waitingProof ? waitingProof : undefined,
          tabBarBadgeStyle: { backgroundColor: C.rose, fontSize: 11 },
          tabBarIcon: icon('receipt-outline', 'receipt'),
        }}
      />
      <Tabs.Screen name="rooms" options={{ ...hide('rooms'), title: 'Kamar', tabBarIcon: icon('bed-outline', 'bed') }} />
      <Tabs.Screen name="keuangan" options={{ ...hide('keuangan'), title: 'Keuangan', tabBarIcon: icon('wallet-outline', 'wallet') }} />
      <Tabs.Screen name="more" options={{ title: 'Lainnya', tabBarIcon: icon('grid-outline', 'grid') }} />
    </Tabs>
  );
}

import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { type ColorValue } from 'react-native';
import { C, type IconName } from '../../components/ui';
import { useApp } from '../../lib/store';

function icon(name: IconName, active: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => <Ionicons name={focused ? active : name} size={23} color={color as string} />;
}

/** Opens on "Hari ini"; "Beranda" (the public website) sits on the far left. */
export const unstable_settings = { initialRouteName: 'index' };

export default function TabsLayout() {
  const { pulse, account } = useApp();
  const waitingProof =
    pulse?.pendingOrders.filter((o) => o.status === 'WAITING_VERIFICATION').length ??
    (account?.orders || []).filter((o) => o.status === 'WAITING_VERIFICATION').length;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: '#8A9A92',
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.line },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { color: C.ink, fontWeight: '800', fontSize: 18 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="beranda" options={{ title: 'Beranda', headerShown: false, tabBarIcon: icon('globe-outline', 'globe') }} />
      <Tabs.Screen name="index" options={{ title: 'Hari ini', tabBarIcon: icon('today-outline', 'today') }} />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Pesanan',
          tabBarBadge: waitingProof ? waitingProof : undefined,
          tabBarBadgeStyle: { backgroundColor: C.rose, fontSize: 11 },
          tabBarIcon: icon('receipt-outline', 'receipt'),
        }}
      />
      <Tabs.Screen name="rooms" options={{ title: 'Kamar', tabBarIcon: icon('bed-outline', 'bed') }} />
      <Tabs.Screen name="more" options={{ title: 'Lainnya', tabBarIcon: icon('grid-outline', 'grid') }} />
    </Tabs>
  );
}

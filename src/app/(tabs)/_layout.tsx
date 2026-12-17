import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Text, type ColorValue } from 'react-native';
import { C } from '../../components/ui';
import { useApp } from '../../lib/store';

function Icon({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
}

export default function TabsLayout() {
  const { pulse, account } = useApp();
  const waitingProof =
    pulse?.pendingOrders.filter((o) => o.status === 'WAITING_VERIFICATION').length ??
    (account?.orders || []).filter((o) => o.status === 'WAITING_VERIFICATION').length;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.line },
        headerStyle: { backgroundColor: C.surface },
        headerTitleStyle: { color: C.ink, fontWeight: '800' },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Hari ini', tabBarIcon: ({ color }) => <Icon glyph="◉" color={color} /> }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Pesanan',
          tabBarBadge: waitingProof ? waitingProof : undefined,
          tabBarIcon: ({ color }) => <Icon glyph="☰" color={color} />,
        }}
      />
      <Tabs.Screen name="rooms" options={{ title: 'Kamar', tabBarIcon: ({ color }) => <Icon glyph="▦" color={color} /> }} />
      <Tabs.Screen name="more" options={{ title: 'Lainnya', tabBarIcon: ({ color }) => <Icon glyph="⋯" color={color} /> }} />
    </Tabs>
  );
}

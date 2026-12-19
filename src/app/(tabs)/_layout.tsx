import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, type ColorValue } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';
import { type IconName } from '../../components/ui';
import { useApp } from '../../lib/store';
import { emitTabAction } from '../../lib/tabActions';
import { firstVisibleTab, useTabPrefs, type ConfigurableTabName, type TabName } from '../../lib/tabPrefs';
import { createTabTapTracker } from '../../lib/tabTapTracker';
import { useAppTheme } from '../../lib/theme';

function icon(name: IconName, active: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : name} size={23} color={color as string} />
  );
}

interface TabDef {
  name: TabName;
  title: string;
  sf: SFSymbol | { default: SFSymbol; selected: SFSymbol };
  ionDefault: IconName;
  ionActive: IconName;
  headerShown?: boolean;
}

const TAB_DEFS: Record<TabName, TabDef> = {
  beranda: {
    name: 'beranda',
    title: 'Beranda',
    sf: 'globe',
    ionDefault: 'globe-outline',
    ionActive: 'globe',
    headerShown: false,
  },
  index: {
    name: 'index',
    title: 'Hari ini',
    sf: { default: 'sun.max', selected: 'sun.max.fill' },
    ionDefault: 'today-outline',
    ionActive: 'today',
  },
  pesan: {
    name: 'pesan',
    title: 'Pesan WA',
    sf: { default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' },
    ionDefault: 'logo-whatsapp',
    ionActive: 'logo-whatsapp',
  },
  orders: {
    name: 'orders',
    title: 'Pesanan',
    sf: { default: 'doc.text', selected: 'doc.text.fill' },
    ionDefault: 'receipt-outline',
    ionActive: 'receipt',
  },
  rooms: {
    name: 'rooms',
    title: 'Kamar',
    sf: { default: 'bed.double', selected: 'bed.double.fill' },
    ionDefault: 'bed-outline',
    ionActive: 'bed',
  },
  keuangan: {
    name: 'keuangan',
    title: 'Keuangan',
    sf: { default: 'creditcard', selected: 'creditcard.fill' },
    ionDefault: 'wallet-outline',
    ionActive: 'wallet',
  },
  more: {
    name: 'more',
    title: 'Lainnya',
    sf: { default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' },
    ionDefault: 'grid-outline',
    ionActive: 'grid',
  },
};

/** Opens on "Hari ini" unless hidden; order & visibility are customized in Pengaturan aplikasi. */
export const unstable_settings = { initialRouteName: 'index' };

export default function TabsLayout() {
  const { pulse, account } = useApp();
  const { colors } = useAppTheme();
  const { hidden, order, loaded } = useTabPrefs();
  const pathname = usePathname();
  const redirected = useRef(false);

  useEffect(() => {
    if (!loaded || redirected.current) return;
    redirected.current = true;
    if (hidden.includes('index') && pathname === '/') {
      router.replace(firstVisibleTab(hidden, order) as never);
    }
  }, [loaded, hidden, order, pathname]);

  const tracker = useMemo(
    () =>
      createTabTapTracker({
        windowMs: 450,
        onDoubleTap: (tab) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          emitTabAction(tab, 'scrollTop');
        },
        onTripleTap: (tab) => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          emitTabAction(tab, 'refresh');
        },
      }),
    []
  );

  const waitingProof =
    pulse?.pendingOrders.filter((o) => o.status === 'WAITING_VERIFICATION').length ??
    (account?.orders || []).filter((o) => o.status === 'WAITING_VERIFICATION').length;

  const fullOrder: TabName[] = [...order, 'more'];
  const hide = (n: ConfigurableTabName) => (hidden.includes(n) ? { href: null } : {});

  if (Platform.OS === 'ios') {
    return (
      <NativeTabs
        key={fullOrder.join(',')}
        tintColor={colors.accent}
        minimizeBehavior="onScrollDown"
        badgeBackgroundColor={colors.rose}
      >
        {fullOrder.map((tabName) => {
          const def = TAB_DEFS[tabName];
          const isHidden = tabName !== 'more' && hidden.includes(tabName);
          return (
            <NativeTabs.Trigger
              key={tabName}
              name={tabName}
              hidden={isHidden}
              disableScrollToTop
              listeners={{
                tabPress: () => {
                  tracker.recordTap(tabName);
                },
              }}
            >
              <NativeTabs.Trigger.Icon
                sf={def.sf}
                src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name={def.ionDefault} />}
              />
              <NativeTabs.Trigger.Label>{def.title}</NativeTabs.Trigger.Label>
              {tabName === 'orders' ? (
                <NativeTabs.Trigger.Badge hidden={!waitingProof}>
                  {waitingProof ? String(waitingProof) : ''}
                </NativeTabs.Trigger.Badge>
              ) : null}
            </NativeTabs.Trigger>
          );
        })}
      </NativeTabs>
    );
  }

  return (
    <Tabs
      key={fullOrder.join(',')}
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: '#8A9A92',
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700' },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTitleStyle: { color: colors.ink, fontWeight: '800', fontSize: 18 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {fullOrder.map((tabName) => {
        const def = TAB_DEFS[tabName];
        const hiddenOpt = tabName !== 'more' ? hide(tabName) : {};
        return (
          <Tabs.Screen
            key={tabName}
            name={tabName}
            listeners={{
              tabPress: () => {
                tracker.recordTap(tabName);
              },
            }}
            options={{
              ...hiddenOpt,
              title: def.title,
              headerShown: def.headerShown,
              tabBarBadge: tabName === 'orders' && waitingProof ? waitingProof : undefined,
              tabBarBadgeStyle: tabName === 'orders' ? { backgroundColor: colors.rose, fontSize: 11 } : undefined,
              tabBarIcon: icon(def.ionDefault, def.ionActive),
            }}
          />
        );
      })}
    </Tabs>
  );
}

import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { API_BASE } from '../lib/api';
import { useTabAction } from '../lib/tabActions';
import { useAppTheme } from '../lib/theme';
import { GlassSurface } from './glass';
import { C } from './ui';

type WV = WebView<object>;

const HOME = `${API_BASE}/`;
const HOST = new URL(API_BASE).host;

/** Public website viewer with back / home / reload / open-in-browser and iOS safe area support. */
export function WebPortalView({ standalone = false }: { standalone?: boolean }) {
  const { colors } = useAppTheme();
  const ref = useRef<WV>(null);
  const [loading, setLoading] = useState(true);
  const [canBack, setCanBack] = useState(false);
  const [url, setUrl] = useState(HOME);
  const [failed, setFailed] = useState(false);

  useTabAction(standalone ? undefined : 'beranda', {
    onScrollTop: () => {
      ref.current?.injectJavaScript('window.scrollTo({ top: 0, behavior: "smooth" }); true;');
    },
    onRefresh: () => {
      ref.current?.reload();
    },
  });

  const allow = (req: WebViewNavigation) => {
    try {
      const u = new URL(req.url);
      if ((u.protocol === 'https:' || u.protocol === 'http:') && u.host === HOST) return true;
      if (u.protocol === 'about:' || u.protocol === 'blob:' || u.protocol === 'data:') return true;
    } catch {
      return true;
    }
    Linking.openURL(req.url).catch(() => {});
    return false;
  };

  const barContent = (
    <View style={st.barInner}>
      <Pressable disabled={!canBack} onPress={() => ref.current?.goBack()} style={st.iconBtn} hitSlop={8}>
        <Ionicons name="chevron-back" size={22} color={canBack ? colors.accent : '#B8C4BD'} />
      </Pressable>
      <Pressable onPress={() => ref.current?.injectJavaScript(`window.location.href=${JSON.stringify(HOME)};true;`)} style={st.iconBtn} hitSlop={8}>
        <Ionicons name="home-outline" size={20} color={colors.accent} />
      </Pressable>
      <View style={[st.urlBox, { backgroundColor: colors.soft }]}>
        <Ionicons name="lock-closed" size={12} color={colors.accent2} />
        <Text style={[st.url, { color: colors.ink }]} numberOfLines={1}>
          {url.replace(/^https?:\/\//, '')}
        </Text>
      </View>
      <Pressable onPress={() => ref.current?.reload()} style={st.iconBtn} hitSlop={8}>
        <Ionicons name="refresh" size={20} color={colors.accent} />
      </Pressable>
      <Pressable onPress={() => Linking.openURL(url)} style={st.iconBtn} hitSlop={8}>
        <Ionicons name="open-outline" size={20} color={colors.accent} />
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView edges={standalone ? ['bottom'] : ['top']} style={[st.wrap, { backgroundColor: colors.bg }, standalone && Platform.OS === 'ios' && { paddingTop: 98 }]}>
      <GlassSurface
        glassStyle="regular"
        tintColor="rgba(255,255,255,0.72)"
        style={st.barWrap}
        fallbackStyle={st.barFallback}
      >
        {barContent}
      </GlassSurface>
      {failed ? (
        <View style={st.center}>
          <Ionicons name="cloud-offline-outline" size={36} color={C.muted} />
          <Text style={st.msg}>Halaman tidak bisa dimuat. Periksa koneksi internet.</Text>
          <Pressable
            onPress={() => {
              setFailed(false);
              ref.current?.reload();
            }}
            style={st.retry}
          >
            <Text style={st.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : null}
      <WebView<object>
        ref={ref}
        source={{ uri: HOME }}
        style={[st.web, failed && { height: 0, flex: 0 }]}
        pullToRefreshEnabled
        allowsBackForwardNavigationGestures
        sharedCookiesEnabled
        setSupportMultipleWindows={false}
        contentInset={!standalone && Platform.OS === 'ios' ? { bottom: 84 } : undefined}
        onShouldStartLoadWithRequest={allow}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => setFailed(true)}
        onNavigationStateChange={(n: WebViewNavigation) => {
          setCanBack(n.canGoBack);
          if (n.url) setUrl(n.url);
        }}
      />
      {loading && !failed ? (
        <View style={st.loading} pointerEvents="none">
          <ActivityIndicator color={C.accent} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg },
  barWrap: { marginHorizontal: 10, marginVertical: 6, borderRadius: 16, overflow: 'hidden' },
  barFallback: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  barInner: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6 },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  urlBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.soft, borderRadius: 10, paddingHorizontal: 10, height: 34 },
  url: { flex: 1, fontSize: 13, color: C.ink },
  web: { flex: 1, backgroundColor: C.bg },
  loading: { position: 'absolute', top: 76, alignSelf: 'center', backgroundColor: C.surface, borderRadius: 999, padding: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  msg: { color: C.muted, fontSize: 14, textAlign: 'center' },
  retry: { backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { color: '#FFF', fontWeight: '700' },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import { API_BASE } from '../lib/api';
import { useTabAction } from '../lib/tabActions';
import { useAppTheme } from '../lib/theme';
import { decideWebPortalNavigation } from '../lib/webPortalGuard';
import { C } from './ui';

type WV = WebView<object>;

const HOME = `${API_BASE}/`;
const HOST = new URL(API_BASE).host;

/** Public website viewer without browser chrome bar; iframes (Maps, Turnstile) stay inside the WebView. */
export function WebPortalView({ standalone = false }: { standalone?: boolean }) {
  const { colors } = useAppTheme();
  const ref = useRef<WV>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useTabAction(standalone ? undefined : 'beranda', {
    onScrollTop: () => {
      ref.current?.injectJavaScript('window.scrollTo({ top: 0, behavior: "smooth" }); true;');
    },
    onRefresh: () => {
      ref.current?.reload();
    },
  });

  const handleShouldStartLoad = (req: ShouldStartLoadRequest) => {
    const decision = decideWebPortalNavigation(req, HOST);
    if (decision === 'allow') return true;
    if (decision === 'external') {
      Linking.openURL(req.url).catch(() => {});
    }
    return false;
  };

  return (
    <SafeAreaView edges={standalone ? ['bottom'] : ['top']} style={[st.wrap, { backgroundColor: colors.bg }]}>
      {failed ? (
        <View style={st.center}>
          <Ionicons name="cloud-offline-outline" size={36} color={C.muted} />
          <Text style={st.msg}>Halaman tidak bisa dimuat. Periksa koneksi internet.</Text>
          <Pressable
            onPress={() => {
              setFailed(false);
              ref.current?.reload();
            }}
            style={[st.retry, { backgroundColor: colors.accent }]}
          >
            <Text style={st.retryText}>Coba lagi</Text>
          </Pressable>
        </View>
      ) : null}
      <WebView<object>
        ref={ref}
        source={{ uri: HOME }}
        style={[st.web, failed && { height: 0, flex: 0 }]}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        allowsInlineMediaPlayback
        originWhitelist={['*']}
        applicationNameForUserAgent={Platform.OS === 'ios' ? 'Version/18.0 Safari/604.1' : undefined}
        pullToRefreshEnabled
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        contentInset={!standalone && Platform.OS === 'ios' ? { bottom: 84 } : undefined}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => setFailed(true)}
        onNavigationStateChange={(_n: WebViewNavigation) => {}}
      />
      {loading && !failed ? (
        <View style={st.loading} pointerEvents="none">
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg },
  web: { flex: 1, backgroundColor: C.bg },
  loading: { position: 'absolute', top: 16, alignSelf: 'center', backgroundColor: C.surface, borderRadius: 999, padding: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  msg: { color: C.muted, fontSize: 14, textAlign: 'center' },
  retry: { backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { color: '#FFF', fontWeight: '700' },
});

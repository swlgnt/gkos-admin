import React, { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Btn, Card, Hero, KeyVal, P, Row, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import { currentBuild, currentVersionLabel, isNewer, openUpdate, SITE_URL, type LatestRelease } from '../lib/update';

/** Shows the installed and the latest published build, with release notes and the right download for this phone. */
export default function UpdateScreen() {
  const { checkUpdate, toast } = useApp();
  const { colors } = useAppTheme();
  const [latest, setLatest] = useState<LatestRelease | null>(null);
  const [busy, setBusy] = useState(true);

  const check = async () => {
    setBusy(true);
    const l = await checkUpdate();
    setLatest(l);
    setBusy(false);
    if (!l) toast('Tidak bisa memeriksa pembaruan. Periksa koneksi internet.', true);
  };

  useEffect(() => {
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const newer = isNewer(latest);
  const items = Array.isArray(latest?.items) ? latest.items.filter(Boolean) : [];
  const hasChangelog = Boolean(latest?.headline || items.length || latest?.notes);

  return (
    <Screen>
      <Hero>
        <P bold size={20} color="#FFF">
          {busy ? 'Memeriksa pembaruan...' : newer ? 'Versi baru tersedia' : 'Aplikasi sudah versi terbaru'}
        </P>
        <P color="#ECFDF5" size={13}>
          Terpasang: {currentVersionLabel()}
        </P>
      </Hero>
      {latest ? (
        <Card>
          <KeyVal k="Versi terbaru" v={`${latest.version} (build ${latest.build})`} />
          <KeyVal k="Terpasang" v={`build ${currentBuild() || '-'}`} />
          <KeyVal k="Dirilis" v={new Date(latest.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })} />
        </Card>
      ) : null}
      {latest && hasChangelog ? (
        <Card style={{ gap: 8 }}>
          <P bold size={16}>
            Yang baru di versi {latest.version}
          </P>
          {latest.headline ? (
            <P bold color={colors.accent}>
              {latest.headline}
            </P>
          ) : null}
          {items.length ? (
            <View style={{ gap: 6 }}>
              {items.map((item, idx) => (
                <Row key={idx} style={{ alignItems: 'flex-start', gap: 8 }}>
                  <P bold color={colors.accent}>
                    •
                  </P>
                  <P style={{ flex: 1 }}>{item}</P>
                </Row>
              ))}
            </View>
          ) : latest.notes ? (
            <P muted>{latest.notes}</P>
          ) : null}
        </Card>
      ) : null}
      {newer && latest ? (
        <>
          <Btn icon="cloud-download-outline" title={Platform.OS === 'ios' ? 'Perbarui lewat AltStore' : 'Unduh APK terbaru'} onPress={() => openUpdate(latest)} />
          <Card>
            <P muted size={13}>
              {Platform.OS === 'ios'
                ? 'AltStore akan membuka sumber G Kost Admin. Buka tab My Apps lalu ketuk UPDATE. Pastikan AltServer di Mac menyala.'
                : 'File APK akan diunduh. Buka file itu lalu pilih Perbarui. Data login di HP ini tetap tersimpan.'}
            </P>
          </Card>
        </>
      ) : null}
      <Btn tone="quiet" icon="refresh" title="Periksa lagi" onPress={check} busy={busy} />
      <Btn tone="quiet" icon="globe-outline" title="Buka laman unduh" onPress={() => Linking.openURL(`${SITE_URL}/`)} />
    </Screen>
  );
}

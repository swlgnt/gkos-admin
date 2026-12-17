import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { Btn, Card, Chips, Field, Label, P, Row, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { groupContext } from '../lib/templates';
import { GROUP_SHORTCUT_TEMPLATES } from '../shared/waTemplates';

type Zone = 'tenant' | 'admin';

/** Sends a message to the residents' or admins' WhatsApp group through the Fonnte bot (same as the web). */
export default function Announce() {
  const { act, account, toast } = useApp();
  const [zone, setZone] = useState<Zone>('tenant');
  const [tplId, setTplId] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const ctx = useMemo(() => groupContext(account), [account]);
  const templates = GROUP_SHORTCUT_TEMPLATES.filter((t) => t.zone === zone);

  const pickZone = (z: Zone) => {
    setZone(z);
    // A template belongs to one group: switching groups clears a message that came from the old list.
    const fromOld = GROUP_SHORTCUT_TEMPLATES.some((t) => t.zone === zone && t.build(ctx) === msg);
    if (fromOld || !msg.trim()) {
      setMsg('');
      setTplId('');
    }
  };

  const pickTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setTplId(id);
    setMsg(t.build(ctx));
  };

  const send = () => {
    if (!msg.trim()) return;
    if (/\[[^\]]+\]/.test(msg)) {
      Alert.alert('Masih ada [isian]', 'Ganti teks dalam kurung siku dengan info sebenarnya sebelum dikirim.');
      return;
    }
    const target = zone === 'tenant' ? 'Grup Penghuni' : 'Grup Admin';
    Alert.alert(`Kirim ke ${target}?`, msg.trim().slice(0, 300), [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Kirim',
        onPress: async () => {
          setBusy(true);
          const ok = await act(`Pengumuman terkirim ke ${target}.`, 'sendFonnteGroupAnnouncement', zone, msg.trim(), '');
          setBusy(false);
          if (ok) {
            setMsg('');
            setTplId('');
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <P muted>Dikirim lewat bot WhatsApp (Fonnte) ke grup yang diatur di panel web.</P>
      <Label>Tujuan</Label>
      <Chips<Zone>
        value={zone}
        onChange={pickZone}
        options={[
          { value: 'tenant', label: 'Grup Penghuni' },
          { value: 'admin', label: 'Grup Admin' },
        ]}
      />
      <Label>Template {zone === 'tenant' ? 'Grup Penghuni' : 'Grup Admin'} ({templates.length})</Label>
      <Chips value={tplId} onChange={pickTemplate} options={templates.map((t) => ({ value: t.id, label: t.label }))} />
      <Field label="Isi pengumuman" value={msg} onChangeText={setMsg} multiline placeholder="Pilih template atau tulis sendiri..." style={{ minHeight: 220 }} />
      <Card style={{ padding: 10 }}>
        <Row>
          <Btn
            small
            tone="quiet"
            icon="copy-outline"
            title="Salin"
            style={{ flex: 1 }}
            disabled={!msg.trim()}
            onPress={async () => {
              await Clipboard.setStringAsync(msg);
              toast('Pengumuman disalin.');
            }}
          />
          <Btn small icon="send" title="Kirim lewat bot" style={{ flex: 1.4 }} onPress={send} busy={busy} disabled={!msg.trim()} />
        </Row>
      </Card>
    </Screen>
  );
}

import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Badge, Card, Chips, Empty, P, Row, Screen, s as ui } from '../components/ui';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import type { AuditLogRecord } from '../shared/types';

type ChannelFilter = 'all' | 'app' | 'web' | 'bot';

export function classifyAuditChannel(
  a: Pick<AuditLogRecord, 'channel' | 'source'>
): { kind: 'app' | 'web' | 'bot'; icon: 'phone-portrait-outline' | 'desktop-outline' | 'chatbubble-ellipses-outline'; tone: 'green' | 'sky' | 'amber' } {
  const ch = String(a.channel || '').toLowerCase();
  const src = String(a.source || '').toLowerCase();
  const match = (s: string): 'app' | 'web' | 'bot' | null => {
    if (!s) return null;
    if (s.includes('bot') || s.includes('fonnte') || s.includes('telegram')) return 'bot';
    if (s.includes('hp') || s.includes('app admin') || s.includes('apk')) return 'app';
    if (s.includes('web')) return 'web';
    return null;
  };
  const kind = match(ch) || match(src) || 'web';
  if (kind === 'bot') return { kind, icon: 'chatbubble-ellipses-outline', tone: 'amber' };
  if (kind === 'app') return { kind, icon: 'phone-portrait-outline', tone: 'green' };
  return { kind, icon: 'desktop-outline', tone: 'sky' };
}

export default function AuditLogsScreen() {
  const { account, refresh } = useApp();
  const { colors } = useAppTheme();
  const [filter, setFilter] = useState<ChannelFilter>('all');
  const [q, setQ] = useState('');

  const logs = useMemo(() => account?.auditLogs || [], [account]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return logs.filter((a) => {
      if (filter !== 'all' && classifyAuditChannel(a).kind !== filter) return false;
      if (!needle) return true;
      return [a.action, a.source, a.refId, a.admin, a.channel, a.ip, a.device, a.before, a.after, a.reason]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [logs, filter, q]);

  return (
    <Screen onRefresh={() => refresh()}>
      <View style={[ui.input, { borderColor: colors.line, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 0 }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Cari aksi, kamar, IP, perangkat, admin..."
          placeholderTextColor="#94A39B"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={{ flex: 1, fontSize: 15, color: colors.ink, minHeight: 46 }}
        />
      </View>

      <Chips<ChannelFilter>
        scroll
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: `Semua (${logs.length})` },
          { value: 'app', label: 'HP / App' },
          { value: 'web', label: 'Web' },
          { value: 'bot', label: 'Bot' },
        ]}
      />

      {!filtered.length ? (
        <Empty icon="receipt-outline" text="Belum ada log aktivitas untuk filter ini." />
      ) : (
        filtered.map((a, idx) => {
          const meta = classifyAuditChannel(a);
          return (
            <Card key={`${a.refId}-${a.time}-${idx}`} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                  <Badge text={a.action || 'AKSI'} tone="soft" />
                  {a.channel ? (
                    <View style={[st.metaPill, { backgroundColor: colors.soft, borderColor: colors.line }]}>
                      <Ionicons name={meta.icon} size={12} color={colors.accent} />
                      <Text style={[st.metaPillText, { color: colors.ink }]}>{a.channel}</Text>
                    </View>
                  ) : null}
                </Row>
                <P muted size={11}>
                  {a.time}
                </P>
              </Row>

              <P size={13}>
                <Text style={{ fontWeight: '800' }}>{a.source}</Text> · Ref: {a.refId}
              </P>
              <P muted size={12}>
                Admin: {a.admin}
              </P>

              {a.ip || a.device ? (
                <View style={[st.deviceBox, { backgroundColor: colors.soft, borderColor: colors.line }]}>
                  {a.ip ? (
                    <Text style={[st.ipText, { color: colors.ink }]} selectable>
                      IP: {a.ip}
                    </Text>
                  ) : null}
                  {a.device ? (
                    <P muted size={11.5} numberOfLines={2}>
                      Perangkat: {a.device}
                    </P>
                  ) : null}
                </View>
              ) : null}

              <P muted size={12}>
                Sebelum: {a.before || '-'}
              </P>
              <P size={12.5} bold>
                Sesudah: {a.after || '-'}
              </P>
              {a.reason ? (
                <P muted size={12}>
                  Alasan: {a.reason}
                </P>
              ) : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  metaPillText: { fontSize: 11, fontWeight: '700' },
  deviceBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
  },
  ipText: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});

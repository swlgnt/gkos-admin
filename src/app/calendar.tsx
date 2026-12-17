import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, C, Card, H2, P, Row, Screen } from '../components/ui';
import { sortedRooms } from '../lib/derive';
import { useApp } from '../lib/store';
import { addDaysIso, diffIsoDays, padRoom, todayWibIso } from '../shared/format';

const BEFORE = 14;
const AFTER = 90;

function pct(days: number) {
  return `${Math.max(0, Math.min(100, (days / (BEFORE + AFTER)) * 100))}%` as const;
}

export default function Calendar() {
  const { account, refresh, loading } = useApp();
  const today = todayWibIso();
  const from = addDaysIso(today, -BEFORE);
  const to = addDaysIso(today, AFTER);
  const rooms = sortedRooms(account);

  // Month ticks inside the window
  const ticks: { iso: string; label: string }[] = [];
  const first = new Date(`${from.slice(0, 7)}-01T00:00:00Z`);
  for (let i = 1; i <= 4; i += 1) {
    const d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1));
    const iso = d.toISOString().slice(0, 10);
    if (iso > to) break;
    ticks.push({ iso, label: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'].at(d.getUTCMonth()) || '' });
  }

  const freeingSoon = rooms.filter((r) => {
    if (r.status === 'Kosong' || !r.end) return false;
    const d = diffIsoDays(today, r.end);
    return d !== null && d >= 0 && d <= 30 && (r.willLeave || Boolean(r.endingSoonNoRenewal));
  });

  return (
    <Screen onRefresh={() => refresh()} refreshing={loading}>
      <P muted size={13}>
        {BEFORE} hari lalu sampai {AFTER} hari ke depan. Hijau = terisi, kuning = dipesan, garis = hari ini.
      </P>
      <Card style={{ paddingHorizontal: 10 }}>
        <View style={cs.row}>
          <View style={cs.label} />
          <View style={cs.track}>
            {ticks.map((t) => (
              <Text key={t.iso} style={[cs.tick, { left: pct(diffIsoDays(from, t.iso) || 0) }]}>
                {t.label}
              </Text>
            ))}
          </View>
        </View>
        {rooms.map((r) => {
          const has = r.status !== 'Kosong' && r.start && r.end;
          const s = has ? Math.max(0, diffIsoDays(from, r.start) || 0) : 0;
          const e = has ? Math.min(BEFORE + AFTER, diffIsoDays(from, r.end) || 0) : 0;
          const visible = has && e > 0 && s < BEFORE + AFTER;
          return (
            <Pressable key={r.number} onPress={() => router.push(`/room/${r.number}`)} style={cs.row}>
              <Text style={cs.label}>{padRoom(r.number)}</Text>
              <View style={cs.track}>
                <View style={[cs.today, { left: pct(BEFORE) }]} />
                {visible ? (
                  <View
                    style={[
                      cs.bar,
                      {
                        left: pct(s),
                        width: pct(Math.max(1, e - s)),
                        backgroundColor: r.status === 'Terisi' ? C.accent : C.amber,
                        opacity: r.willLeave ? 0.55 : 1,
                      },
                    ]}
                  />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </Card>

      <H2>Akan kosong dalam 30 hari</H2>
      {freeingSoon.length === 0 ? (
        <Card>
          <P muted>Tidak ada kamar yang tercatat akan kosong dalam 30 hari.</P>
        </Card>
      ) : (
        freeingSoon.map((r) => (
          <Card key={r.number} onPress={() => router.push(`/room/${r.number}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P bold>
                Kamar {padRoom(r.number)} · {r.name || '-'}
              </P>
              <Badge text={`kosong ${r.end}`} tone="sky" />
            </Row>
            <P muted size={13}>
              {r.willLeave ? 'Penghuni menyatakan akan keluar.' : 'Belum ada kabar perpanjangan.'}
            </P>
          </Card>
        ))
      )}
    </Screen>
  );
}

const cs = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 26 },
  label: { width: 28, fontSize: 12, fontWeight: '700', color: C.ink },
  track: { flex: 1, height: 18, position: 'relative', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  bar: { position: 'absolute', top: 3, height: 12, borderRadius: 6 },
  today: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: C.rose },
  tick: { position: 'absolute', top: 0, fontSize: 11, color: C.muted },
});

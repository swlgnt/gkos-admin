import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Badge, Btn, Card, Chips, Empty, P, Row, Screen } from '../../components/ui';
import { billingOf, graceLabel, needsBilling, sortedRooms, statusTone } from '../../lib/derive';
import { useApp } from '../../lib/store';
import { fmtDate, formatRp, padRoom } from '../../shared/format';

type Filter = 'all' | 'Kosong' | 'Dipesan' | 'Terisi' | 'tagih' | 'paket';

export default function Rooms() {
  const { account, refresh, loading } = useApp();
  const params = useLocalSearchParams<{ f?: string }>();
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    if (params.f === 'tagih' || params.f === 'paket') setFilter(params.f);
  }, [params.f]);

  const rooms = useMemo(
    () =>
      sortedRooms(account).filter((r) => {
        if (filter === 'all') return true;
        if (filter === 'tagih') return needsBilling(r, account);
        if (filter === 'paket') return Number(r.pendingPlanMonths || 0) > 0;
        return r.status === filter;
      }),
    [account, filter]
  );

  return (
    <Screen onRefresh={() => refresh()} refreshing={loading}>
      <Chips<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'tagih', label: 'Perlu ditagih' },
          { value: 'Kosong', label: 'Kosong' },
          { value: 'Dipesan', label: 'Dipesan' },
          { value: 'Terisi', label: 'Terisi' },
          { value: 'paket', label: 'Ubah paket' },
        ]}
      />
      <Btn small tone="quiet" title="Lihat kalender hunian" onPress={() => router.push('/calendar')} />
      {rooms.length === 0 ? <Empty text="Tidak ada kamar untuk filter ini." /> : null}
      {rooms.map((r) => {
        const b = billingOf(r);
        const g = graceLabel(r, account);
        return (
          <Card key={r.number} onPress={() => router.push(`/room/${r.number}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <P bold>
                Kamar {padRoom(r.number)}
                {r.name ? ` · ${r.name}` : ''}
              </P>
              <Badge text={r.status} tone={statusTone(r.status)} />
            </Row>
            <View style={{ gap: 2 }}>
              <P muted size={13}>
                {formatRp(r.price)}/bln
                {r.status !== 'Kosong' ? ` · ${fmtDate(r.start, r.precision)} s.d. ${fmtDate(r.end, r.precision)}` : ''}
              </P>
              {r.status !== 'Kosong' && b.remaining > 0 ? <P size={13}>Sisa tagihan {formatRp(b.remaining)}</P> : null}
            </View>
            {g || r.pendingPlanMonths ? (
              <Row style={{ flexWrap: 'wrap' }}>
                {g ? <Badge text={g.text} tone={g.tone} /> : null}
                {r.pendingPlanMonths ? <Badge text={`Minta paket ${r.pendingPlanMonths} bln`} tone="sky" /> : null}
                {r.willLeave ? <Badge text="Akan keluar" tone="soft" /> : null}
              </Row>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

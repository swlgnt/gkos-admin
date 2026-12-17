import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Badge, Btn, Card, Chips, Empty, P, Row, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { formatRp, padRoom } from '../shared/format';

type Filter = 'open' | 'done' | 'all';

export default function Repairs() {
  const { account, refresh, loading } = useApp();
  const [filter, setFilter] = useState<Filter>('open');
  const list = useMemo(
    () =>
      (account?.repairs || []).filter((r) => (filter === 'open' ? r.status !== 'Selesai' : filter === 'done' ? r.status === 'Selesai' : true)),
    [account, filter]
  );
  const costThisYear = (account?.repairs || [])
    .filter((r) => r.date.startsWith(String(new Date().getFullYear())))
    .reduce((n, r) => n + (Number(r.cost) || 0), 0);

  return (
    <Screen onRefresh={() => refresh()} refreshing={loading}>
      <Btn title="+ Lapor perbaikan" onPress={() => router.push('/repair/baru')} />
      <Chips<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'open', label: 'Belum selesai' },
          { value: 'done', label: 'Selesai' },
          { value: 'all', label: 'Semua' },
        ]}
      />
      <P muted size={13}>
        Biaya perbaikan tahun ini: {formatRp(costThisYear)}
      </P>
      {list.length === 0 ? <Empty text="Belum ada laporan perbaikan di sini." /> : null}
      {list.map((r) => (
        <Card key={r.id} onPress={() => router.push(`/repair/${r.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P bold>{r.title}</P>
            <Badge text={r.status} tone={r.status === 'Selesai' ? 'green' : r.status === 'Dikerjakan' ? 'sky' : 'amber'} />
          </Row>
          <P muted size={13}>
            {r.room ? `Kamar ${padRoom(r.room)}` : 'Area umum'} · {r.date}
            {r.cost ? ` · ${formatRp(r.cost)}` : ''}
          </P>
        </Card>
      ))}
    </Screen>
  );
}

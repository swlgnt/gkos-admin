import React, { useState } from 'react';
import { Badge, Card, Chips, Empty, P, Row, Screen } from '../components/ui';
import { useApp } from '../lib/store';

type Filter = 'Baru' | 'all';
const STATUSES = ['Baru', 'Dibaca', 'Ditindaklanjuti'] as const;

export default function Feedback() {
  const { account, act, refresh, loading } = useApp();
  const [filter, setFilter] = useState<Filter>('Baru');
  const list = (account?.feedbacks || []).filter((f) => filter === 'all' || f.status === 'Baru');

  return (
    <Screen onRefresh={() => refresh()} refreshing={loading}>
      <Chips<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'Baru', label: 'Baru' },
          { value: 'all', label: 'Semua' },
        ]}
      />
      {list.length === 0 ? <Empty text="Tidak ada kritik & saran di sini." /> : null}
      {list.map((f) => (
        <Card key={f.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P bold>{f.category}</P>
            <Badge text={f.status} tone={f.status === 'Baru' ? 'amber' : f.status === 'Ditindaklanjuti' ? 'green' : 'soft'} />
          </Row>
          <P>{f.message}</P>
          <P muted size={12}>
            {f.createdAt} · {f.id}
          </P>
          {f.adminNote ? <P size={13}>Catatan admin: {f.adminNote}</P> : null}
          <Chips
            value={f.status}
            onChange={(st) => {
              if (st !== f.status) act(`Status diubah ke ${st}.`, 'updateFeedbackStatus', f.id, st, f.adminNote || '');
            }}
            options={STATUSES.map((s) => ({ value: s, label: s }))}
          />
        </Card>
      ))}
    </Screen>
  );
}

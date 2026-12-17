import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Badge, Card, Chips, Empty, Field, P, Row, Screen } from '../../components/ui';
import { orderTone } from '../../lib/derive';
import { useApp } from '../../lib/store';
import { formatRp, orderStatusLabel, padRoom } from '../../shared/format';
import { orderMatchesSearch } from '../../shared/orderSearch';

type Filter = 'aktif' | 'verif' | 'transfer' | 'paid' | 'all';

export default function Orders() {
  const { account, refresh, loading } = useApp();
  const params = useLocalSearchParams<{ f?: string }>();
  const [filter, setFilter] = useState<Filter>('aktif');
  const [q, setQ] = useState('');

  useEffect(() => {
    if (params.f === 'verif' || params.f === 'transfer') setFilter(params.f);
  }, [params.f]);

  const list = useMemo(() => {
    const orders = [...(account?.orders || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return orders.filter((o) => {
      if (filter === 'aktif' && !(o.status === 'WAITING_TRANSFER' || o.status === 'WAITING_VERIFICATION')) return false;
      if (filter === 'verif' && o.status !== 'WAITING_VERIFICATION') return false;
      if (filter === 'transfer' && o.status !== 'WAITING_TRANSFER') return false;
      if (filter === 'paid' && o.status !== 'PAID') return false;
      return orderMatchesSearch(o, q, orderStatusLabel(o.status));
    });
  }, [account, filter, q]);

  return (
    <Screen onRefresh={() => refresh()} refreshing={loading}>
      <Chips<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'aktif', label: 'Aktif' },
          { value: 'verif', label: 'Perlu verifikasi' },
          { value: 'transfer', label: 'Menunggu transfer' },
          { value: 'paid', label: 'Lunas' },
          { value: 'all', label: 'Semua' },
        ]}
      />
      <Field
        label="Cari pesanan"
        value={q}
        onChangeText={setQ}
        placeholder="Nama, WA, kamar, invoice..."
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      {q.trim() ? (
        <P muted size={13}>
          {list.length} pesanan cocok
        </P>
      ) : null}
      {list.length === 0 ? <Empty text="Tidak ada pesanan untuk filter ini." /> : null}
      {list.map((o) => (
        <Card key={o.invoiceId} onPress={() => router.push(`/order/${o.invoiceId}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <P bold>
              Kamar {padRoom(o.room)} · {o.name}
            </P>
            <Badge text={orderStatusLabel(o.status)} tone={orderTone(o.status)} />
          </Row>
          <View style={{ gap: 2 }}>
            <P muted size={13}>
              {o.invoiceId} · {o.months} bln · {o.payType}
            </P>
            <P size={13}>
              Bayar {formatRp(o.payAmount)} dari {formatRp(o.totalAmount)}
            </P>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

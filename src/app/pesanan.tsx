import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Badge, Card, Chips, Empty, IconBubble, P, Row, Screen, s } from '../components/ui';
import { orderTone } from '../lib/derive';
import { useApp } from '../lib/store';
import type { TabName } from '../lib/tabPrefs';
import { isFromTenantApp } from '../lib/tenantSource';
import { useAppTheme } from '../lib/theme';
import { formatRp, orderStatusLabel, padRoom } from '../shared/format';
import { orderMatchesSearch } from '../shared/orderSearch';

type Filter = 'aktif' | 'verif' | 'transfer' | 'paid' | 'all';

export default function Pesanan({
  tabScreen,
  tabName,
}: {
  tabScreen?: boolean;
  tabName?: TabName;
} = {}) {
  const { account, refresh } = useApp();
  const { colors } = useAppTheme();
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
    <Screen tabScreen={tabScreen} tabName={tabName} title={tabScreen ? 'Pesanan' : undefined} onRefresh={() => refresh()}>
      <View style={[s.input, { borderColor: colors.line, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 0 }]}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Cari nama, WA, kamar, invoice..."
          placeholderTextColor="#94A39B"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={{ flex: 1, fontSize: 16, color: colors.ink, minHeight: 46 }}
        />
      </View>
      <Chips<Filter>
        scroll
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
      {q.trim() ? (
        <P muted size={13}>
          {list.length} pesanan cocok
        </P>
      ) : null}
      {list.length === 0 ? <Empty icon="receipt-outline" text="Tidak ada pesanan untuk filter ini." /> : null}
      {list.map((o) => {
        const tone = orderTone(o.status);
        const fromTenantApp = isFromTenantApp(o.notes);
        return (
          <Card key={o.invoiceId} onPress={() => router.push(`/order/${o.invoiceId}`)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconBubble name={o.status === 'WAITING_VERIFICATION' ? 'receipt' : o.status === 'PAID' ? 'checkmark-circle' : 'time'} tone={tone} />
            <View style={{ flex: 1, gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <P bold numberOfLines={1} style={{ flex: 1 }}>
                  {o.name}
                </P>
                <Badge text={`Kamar ${padRoom(o.room)}`} tone="soft" />
              </Row>
              <P size={13} muted numberOfLines={1}>
                {o.invoiceId} · {o.months} bln · {o.payType}
              </P>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <P size={14} bold color={colors.accent}>
                  {formatRp(o.payAmount)}
                </P>
                <Row style={{ gap: 6 }}>
                  {fromTenantApp ? <Badge text="APK Penghuni" tone="sky" /> : null}
                  <Badge text={orderStatusLabel(o.status)} tone={tone} />
                </Row>
              </Row>
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

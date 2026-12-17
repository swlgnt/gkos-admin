import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Badge, Btn, C, Card, H1, H2, KeyVal, P, Row, Screen } from '../../components/ui';
import { backendIsOutdated } from '../../lib/api';
import { monthLabel, monthSummary, needsBilling, sortedRooms } from '../../lib/derive';
import { useApp } from '../../lib/store';
import { formatRp } from '../../shared/format';

function Stat({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <P bold size={26}>
        {String(n)}
      </P>
      <P muted size={13}>
        {label}
      </P>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: color, marginTop: 4 }} />
    </View>
  );
}

function Todo({ count, text, tone, onPress }: { count: number; text: string; tone: 'amber' | 'sky' | 'rose' | 'green'; onPress: () => void }) {
  if (!count) return null;
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <P bold>{text}</P>
      <Badge text={String(count)} tone={tone} />
    </Card>
  );
}

export default function Today() {
  const { account, refresh, loading, lastSync, pulse, email } = useApp();
  const orders = account?.orders || [];
  const rooms = sortedRooms(account);
  const sum = monthSummary(account);
  const waitingProof = orders.filter((o) => o.status === 'WAITING_VERIFICATION').length;
  const waitingTransfer = orders.filter((o) => o.status === 'WAITING_TRANSFER').length;
  const billRooms = rooms.filter((r) => needsBilling(r, account)).length;
  const planReq = rooms.filter((r) => Number(r.pendingPlanMonths || 0) > 0).length;
  const fbNew = (account?.feedbacks || []).filter((f) => f.status === 'Baru').length;
  const repairsOpen = (account?.repairs || []).filter((r) => r.status !== 'Selesai').length;
  const allClear = !waitingProof && !waitingTransfer && !billRooms && !planReq && !fbNew && !repairsOpen;

  return (
    <Screen onRefresh={() => refresh()} refreshing={loading}>
      <View style={{ gap: 2 }}>
        <H1>Halo, admin</H1>
        <P muted size={13}>
          {email || ''}
          {lastSync ? ` · diperbarui ${new Date(lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : ''}
        </P>
      </View>

      {pulse && backendIsOutdated(pulse.version) ? (
        <Card style={{ backgroundColor: C.amberSoft, borderColor: C.amber }}>
          <P bold>Backend Apps Script masih versi lama</P>
          <P size={13}>Tempel Code.gs terbaru di editor Apps Script lalu Deploy versi baru.</P>
        </Card>
      ) : null}

      {!account ? (
        <Card>
          <P muted>Memuat data kos...</P>
        </Card>
      ) : (
        <>
          <Card>
            <Row style={{ gap: 12 }}>
              <Stat n={sum.empty} label="Kosong" color={C.line} />
              <Stat n={sum.booked} label="Dipesan" color={C.amber} />
              <Stat n={sum.occupied} label="Terisi" color={C.accent} />
            </Row>
          </Card>

          <H2>Perlu tindakan</H2>
          {allClear ? (
            <Card>
              <P muted>Tidak ada yang perlu ditindaklanjuti sekarang.</P>
            </Card>
          ) : null}
          <Todo count={waitingProof} text="Bukti transfer perlu diverifikasi" tone="amber" onPress={() => router.push('/orders?f=verif')} />
          <Todo count={waitingTransfer} text="Pesanan menunggu transfer" tone="sky" onPress={() => router.push('/orders?f=transfer')} />
          <Todo count={billRooms} text="Kamar perlu ditagih / diingatkan" tone="rose" onPress={() => router.push('/rooms?f=tagih')} />
          <Todo count={planReq} text="Permintaan ubah paket dari penghuni" tone="sky" onPress={() => router.push('/rooms?f=paket')} />
          <Todo count={fbNew} text="Kritik & saran baru" tone="amber" onPress={() => router.push('/feedback')} />
          <Todo count={repairsOpen} text="Perbaikan belum selesai" tone="amber" onPress={() => router.push('/repairs')} />

          <H2>Ringkasan {monthLabel(sum.month)}</H2>
          <Card>
            <KeyVal k="Pemasukan" v={formatRp(sum.income)} />
            <KeyVal k="Pengeluaran" v={formatRp(sum.expense)} />
            <KeyVal k="Selisih" v={formatRp(sum.net)} />
            <View style={{ height: 1, backgroundColor: C.line, marginVertical: 4 }} />
            <KeyVal k={`Tunggakan (${sum.outstandingRooms} kamar)`} v={formatRp(sum.outstanding)} />
            <KeyVal k="Tingkat hunian" v={`${sum.occupancyPct}% (${sum.occupied + sum.booked} dari ${rooms.length || 16} kamar)`} />
          </Card>

          <H2>Aksi cepat</H2>
          <Row style={{ flexWrap: 'wrap' }}>
            <Btn small title="+ Catat keuangan" onPress={() => router.push('/finance-new')} />
            <Btn small tone="quiet" title="+ Lapor perbaikan" onPress={() => router.push('/repair/baru')} />
            <Btn small tone="quiet" title="Kalender hunian" onPress={() => router.push('/calendar')} />
            <Btn small tone="quiet" title="Pengumuman grup" onPress={() => router.push('/announce')} />
          </Row>
        </>
      )}
    </Screen>
  );
}

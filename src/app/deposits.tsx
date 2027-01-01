import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Badge, Btn, C, Card, Chips, Empty, Field, H1, H2, KeyVal, Label, P, Row, Screen, SwitchRow } from '../components/ui';
import { docStateOf } from '../lib/derive';
import { useApp } from '../lib/store';
import { depositMutationLabel, summarizeTenantDeposits, type TenantDepositBalance } from '../shared/depositLedger';
import { fmtDate, formatRp, padRoom, todayWibIso } from '../shared/format';
import type { TenantDepositRecord } from '../shared/types';

type Mode =
  | { kind: 'list' }
  | { kind: 'setor'; room: number }
  | { kind: 'kembali'; b: TenantDepositBalance }
  | { kind: 'pakai'; b: TenantDepositBalance };

function num(v: string): number {
  return Math.max(0, Math.round(Number(String(v).replace(/[^\d]/g, '')) || 0));
}

export default function DepositsScreen() {
  const params = useLocalSearchParams<{ room?: string }>();
  const filterRoom = Number(params.room) || 0;
  const { account, act, refresh } = useApp();
  const rooms = account?.rooms || [];
  const deposits = account?.tenantDeposits || [];
  const summary = useMemo(() => summarizeTenantDeposits(deposits, rooms), [deposits, rooms]);

  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [busy, setBusy] = useState(false);

  const visibleBalances = useMemo(
    () => (filterRoom > 0 ? summary.balances.filter((b) => b.room === filterRoom) : summary.balances),
    [summary.balances, filterRoom]
  );
  const visibleEntries = useMemo(
    () => (filterRoom > 0 ? deposits.filter((d) => d.room === filterRoom) : deposits),
    [deposits, filterRoom]
  );

  const removeEntry = (d: TenantDepositRecord) => {
    Alert.alert(
      'Hapus mutasi deposit?',
      `${depositMutationLabel(d.type)} ${formatRp(d.amount)} · Kamar ${padRoom(d.room)}${d.financeId ? `\nTransaksi Keuangan ${d.financeId} ikut dihapus.` : ''}`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            await act('Mutasi deposit dihapus.', 'deleteTenantDeposit', d.id, 'Dihapus dari aplikasi admin');
            setBusy(false);
          },
        },
      ]
    );
  };

  if (mode.kind === 'setor') {
    return (
      <SetorForm
        initialRoom={mode.room}
        onDone={() => setMode({ kind: 'list' })}
      />
    );
  }
  if (mode.kind === 'kembali') {
    return <KembaliForm b={mode.b} onDone={() => setMode({ kind: 'list' })} />;
  }
  if (mode.kind === 'pakai') {
    return <PakaiForm b={mode.b} onDone={() => setMode({ kind: 'list' })} />;
  }

  return (
    <Screen onRefresh={() => refresh()}>
      <Stack.Screen options={{ title: filterRoom > 0 ? `Deposit Kamar ${padRoom(filterRoom)}` : 'Deposit penghuni' }} />
      <Card>
        <P muted size={12}>Total dana deposit dipegang</P>
        <H1>{formatRp(summary.totalHeldDeposit)}</H1>
        <P muted size={12}>
          {summary.activeTenantCount} kamar memiliki saldo deposit aktif. Saat dipakai ke sewa, tidak dicatat dobel di Keuangan.
        </P>
      </Card>

      <Btn
        icon="add-circle-outline"
        title="Catat setor deposit"
        onPress={() => setMode({ kind: 'setor', room: filterRoom || rooms.find((r) => r.status !== 'Kosong')?.number || 1 })}
      />

      <H2>Saldo per penghuni ({visibleBalances.length})</H2>
      {visibleBalances.length === 0 ? (
        <Empty icon="wallet-outline" text="Belum ada saldo deposit penghuni." />
      ) : (
        visibleBalances.map((b) => (
          <Card key={b.key} style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <P bold>
                  {b.room > 0 ? `Kamar ${padRoom(b.room)} · ` : ''}{b.tenantName}
                </P>
                <P muted size={12}>
                  Setor {formatRp(b.totalSetor)} · Pakai {formatRp(b.totalPakai)}
                </P>
              </View>
              <P bold size={16} color={C.accent}>
                {formatRp(b.balance)}
              </P>
            </Row>
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              <Btn small tone="quiet" title="+ Setor" onPress={() => setMode({ kind: 'setor', room: b.room || 1 })} />
              {b.balance > 0 ? (
                <>
                  <Btn small title="Pakai ke sewa" onPress={() => setMode({ kind: 'pakai', b })} />
                  <Btn small tone="quiet" title="Kembalikan" onPress={() => setMode({ kind: 'kembali', b })} />
                </>
              ) : null}
              {b.room > 0 ? (
                <Btn
                  small
                  tone="quiet"
                  icon="logo-whatsapp"
                  title="WA Bot"
                  busy={busy}
                  onPress={async () => {
                    setBusy(true);
                    await act(`Ringkasan deposit Kamar ${padRoom(b.room)} terkirim.`, 'sendTenantDepositWa', b.room, '');
                    setBusy(false);
                  }}
                />
              ) : null}
            </Row>
          </Card>
        ))
      )}

      <H2>Riwayat mutasi ({visibleEntries.length})</H2>
      {visibleEntries.length === 0 ? (
        <P muted size={13}>Belum ada mutasi deposit.</P>
      ) : (
        visibleEntries.map((d) => (
          <Card key={d.id} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Badge
                text={depositMutationLabel(d.type)}
                tone={d.type === 'SETOR' ? 'green' : d.type === 'PAKAI_SEWA' ? 'sky' : 'amber'}
              />
              <P bold color={d.type === 'SETOR' ? C.accent : C.ink}>
                {d.type === 'SETOR' ? '+' : '−'} {formatRp(d.amount)}
              </P>
            </Row>
            <P bold size={13}>
              Kamar {padRoom(d.room)} · {d.tenantName}
            </P>
            <P muted size={12}>
              {fmtDate(d.date, 'Pasti')} · {d.method}{d.notes ? ` · ${d.notes}` : ''}
            </P>
            <Row style={{ justifyContent: 'flex-end', marginTop: 4 }}>
              <Btn small tone="danger" title="Hapus" disabled={busy} onPress={() => removeEntry(d)} />
            </Row>
          </Card>
        ))
      )}
      {filterRoom > 0 ? (
        <Btn tone="quiet" title="Lihat semua kamar" onPress={() => router.replace('/deposits')} />
      ) : null}
    </Screen>
  );
}

function SetorForm({ initialRoom, onDone }: { initialRoom: number; onDone: () => void }) {
  const { account, act } = useApp();
  const [room, setRoom] = useState(String(initialRoom));
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayWibIso());
  const [method, setMethod] = useState('Transfer');
  const [bankAccount, setBankAccount] = useState(account?.settings?.bankName || 'Bank BRI');
  const [notes, setNotes] = useState('');
  const [recordFinance, setRecordFinance] = useState(true);
  const [sendWa, setSendWa] = useState(true);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const amt = num(amount);
    const roomNo = num(room);
    if (!roomNo || roomNo > 16 || amt <= 0) return;
    setBusy(true);
    const ok = await act(`Setor deposit ${formatRp(amt)} tercatat.`, 'saveTenantDeposit', {
      type: 'SETOR',
      room: roomNo,
      amount: amt,
      date: date.trim(),
      method,
      account: bankAccount.trim() || 'Bank BRI',
      notes: notes.trim(),
      recordFinance,
      sendWa,
    });
    setBusy(false);
    if (ok) onDone();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Catat setor deposit' }} />
      <Field label="Nomor kamar (1-16)" value={room} onChangeText={setRoom} keyboardType="number-pad" maxLength={2} />
      <Field label="Nominal deposit (Rp)" value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="0" />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Label>Metode</Label>
      <Chips
        value={method}
        onChange={(m) => {
          setMethod(m);
          setBankAccount(m === 'Tunai' ? 'Kas Tunai' : account?.settings?.bankName || 'Bank BRI');
        }}
        options={['Transfer', 'Tunai', 'QRIS', 'Lainnya'].map((m) => ({ value: m, label: m }))}
      />
      <Field label="Akun kas / bank" value={bankAccount} onChangeText={setBankAccount} />
      <Field label="Catatan (opsional)" value={notes} onChangeText={setNotes} placeholder="Misal: Titip sewa bulan depan" />
      <Card style={{ gap: 2 }}>
        <SwitchRow label="Catat sebagai Pemasukan di Keuangan" value={recordFinance} onChange={setRecordFinance} />
        <SwitchRow label="Kirim konfirmasi lewat WA Bot" value={sendWa} onChange={setSendWa} />
      </Card>
      <Btn title="Simpan setoran deposit" onPress={save} busy={busy} />
      <Btn tone="quiet" title="Batal" onPress={onDone} />
    </Screen>
  );
}

function PakaiForm({ b, onDone }: { b: TenantDepositBalance; onDone: () => void }) {
  const { account, act } = useApp();
  const r = (account?.rooms || []).find((x) => x.number === b.room);
  // A settled running bill has nothing left to deduct, so the deposit is for the next period.
  const billSettled = Boolean(r && r.status === 'Terisi' && docStateOf(r, account).isPaid);
  const [mode, setMode] = useState<'current_bill' | 'renewal'>(billSettled && !r?.willLeave ? 'renewal' : 'current_bill');
  const [months, setMonths] = useState(String(r?.approvedRenewalMonths || r?.months || 1));
  const [amount, setAmount] = useState(String(b.balance));
  const [date, setDate] = useState(todayWibIso());
  const [notes, setNotes] = useState('');
  const [sendWa, setSendWa] = useState(true);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const amt = num(amount);
    if (amt <= 0 || amt > b.balance) return;
    setBusy(true);
    const ok = await act(`Saldo deposit ${formatRp(amt)} dipakai untuk sewa.`, 'applyTenantDepositToRoom', {
      room: b.room,
      mode,
      months: Math.max(1, num(months) || 1),
      amount: amt,
      date: date.trim(),
      notes: notes.trim(),
      sendWa,
    });
    setBusy(false);
    if (ok) onDone();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Pakai deposit ke sewa' }} />
      <Card>
        <KeyVal k="Kamar" v={`Kamar ${padRoom(b.room)} · ${b.tenantName}`} />
        <KeyVal k="Saldo tersedia" v={formatRp(b.balance)} strong />
      </Card>
      <Label>Tujuan pemakaian</Label>
      <Chips<'current_bill' | 'renewal'>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'current_bill', label: 'Potong tagihan berjalan' },
          { value: 'renewal', label: 'Perpanjang periode baru' },
        ]}
      />
      {mode === 'renewal' ? (
        <Field label="Durasi perpanjangan (bulan)" value={months} onChangeText={setMonths} keyboardType="number-pad" />
      ) : billSettled ? (
        <P size={13}>Tagihan berjalan kamar ini sudah Lunas. Pilih Perpanjang periode baru supaya tanggal sewanya ikut bergeser.</P>
      ) : null}
      <Field label={`Nominal dipakai (maks ${formatRp(b.balance)})`} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Field label="Catatan (opsional)" value={notes} onChangeText={setNotes} />
      <P muted size={12}>Tidak dicatat ulang sebagai pemasukan kas Keuangan karena sudah masuk saat penyewa setor.</P>
      <SwitchRow label="Kirim konfirmasi lewat WA Bot" value={sendWa} onChange={setSendWa} />
      <Btn title="Pakai saldo deposit" onPress={save} busy={busy} />
      <Btn tone="quiet" title="Batal" onPress={onDone} />
    </Screen>
  );
}

function KembaliForm({ b, onDone }: { b: TenantDepositBalance; onDone: () => void }) {
  const { account, act } = useApp();
  const [amount, setAmount] = useState(String(b.balance));
  const [date, setDate] = useState(todayWibIso());
  const [method, setMethod] = useState('Transfer');
  const [bankAccount, setBankAccount] = useState(account?.settings?.bankName || 'Bank BRI');
  const [notes, setNotes] = useState('');
  const [recordFinance, setRecordFinance] = useState(true);
  const [sendWa, setSendWa] = useState(true);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const amt = num(amount);
    if (amt <= 0 || amt > b.balance) return;
    setBusy(true);
    const ok = await act(`Pengembalian deposit ${formatRp(amt)} dicatat.`, 'saveTenantDeposit', {
      type: 'KEMBALI',
      room: b.room,
      amount: amt,
      date: date.trim(),
      method,
      account: bankAccount.trim() || 'Bank BRI',
      notes: notes.trim(),
      recordFinance,
      sendWa,
    });
    setBusy(false);
    if (ok) onDone();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Kembalikan deposit' }} />
      <Card>
        <KeyVal k="Kamar" v={`Kamar ${padRoom(b.room)} · ${b.tenantName}`} />
        <KeyVal k="Saldo tersedia" v={formatRp(b.balance)} strong />
      </Card>
      <Field label={`Nominal dikembalikan (maks ${formatRp(b.balance)})`} value={amount} onChangeText={setAmount} keyboardType="number-pad" />
      <Field label="Tanggal (YYYY-MM-DD)" value={date} onChangeText={setDate} />
      <Label>Metode</Label>
      <Chips
        value={method}
        onChange={(m) => {
          setMethod(m);
          setBankAccount(m === 'Tunai' ? 'Kas Tunai' : account?.settings?.bankName || 'Bank BRI');
        }}
        options={['Transfer', 'Tunai', 'QRIS', 'Lainnya'].map((m) => ({ value: m, label: m }))}
      />
      <Field label="Akun kas / bank" value={bankAccount} onChangeText={setBankAccount} />
      <Field label="Catatan (opsional)" value={notes} onChangeText={setNotes} />
      <Card style={{ gap: 2 }}>
        <SwitchRow label="Catat sebagai Pengeluaran di Keuangan" value={recordFinance} onChange={setRecordFinance} />
        <SwitchRow label="Kirim konfirmasi lewat WA Bot" value={sendWa} onChange={setSendWa} />
      </Card>
      <Btn title="Simpan pengembalian" onPress={save} busy={busy} />
      <Btn tone="quiet" title="Batal" onPress={onDone} />
    </Screen>
  );
}

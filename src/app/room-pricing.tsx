import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Badge, Btn, Card, Chips, Field, H2, Label, P, Row, Screen, SwitchRow } from '../components/ui';
import { sortedRooms } from '../lib/derive';
import { useApp } from '../lib/store';
import { useAppTheme } from '../lib/theme';
import { formatRp, padRoom, todayWibIso } from '../shared/format';
import type { RoomSaleRule, SaleDiscountTiming, SaleDiscountType } from '../shared/types';

type TabMode = 'price' | 'sale';

const BANNER_PRESETS = [
  { label: 'Zamrud', bg: '#059669', text: '#FFFFFF' },
  { label: 'Merah Sale', bg: '#E11D48', text: '#FFFFFF' },
  { label: 'Oranye Cerah', bg: '#EA580C', text: '#FFFFFF' },
  { label: 'Samudra', bg: '#0284C7', text: '#FFFFFF' },
  { label: 'Ungu', bg: '#7C3AED', text: '#FFFFFF' },
  { label: 'Emas Gelap', bg: '#1F2937', text: '#FDE047' },
];

const DURATIONS = [1, 3, 6, 12];

function digitsOnly(v: string): number {
  return Math.max(0, Math.round(Number(String(v).replace(/[^\d]/g, '')) || 0));
}

function wibDateTimeNow(addDays = 0): string {
  const iso = todayWibIso();
  const base = new Date(`${iso}T00:00:00+07:00`);
  base.setUTCDate(base.getUTCDate() + addDays);
  const wib = new Date(base.getTime() + 7 * 3600_000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}T${addDays > 0 ? '23:59' : '00:00'}`;
}

function createEmptyDraft(initialRooms: number[] = []): RoomSaleRule {
  return {
    id: '',
    enabled: true,
    label: 'FLASH SALE',
    bgColor: '#E11D48',
    textColor: '#FFFFFF',
    discountType: 'fixed',
    discountValue: 50000,
    rooms: initialRooms,
    startAt: wibDateTimeNow(0),
    endAt: wibDateTimeNow(7),
    applicableMonths: [1, 3, 6, 12],
    discountMonthsCount: 1,
    discountTiming: 'first',
    requireFullPayment: false,
  };
}

export default function RoomPricingScreen() {
  const params = useLocalSearchParams<{ tab?: string; room?: string }>();
  const { account, act, toast } = useApp();
  const { colors } = useAppTheme();

  const initialTab: TabMode = params.tab === 'sale' ? 'sale' : 'price';
  const preselectRoom = Number(params.room || 0);
  const initialRooms = preselectRoom >= 1 && preselectRoom <= 16 ? [preselectRoom] : [];

  const [mode, setMode] = useState<TabMode>(initialTab);
  const rooms = sortedRooms(account);

  useEffect(() => {
    if (params.tab === 'sale' || params.tab === 'price') {
      setMode(params.tab);
    }
  }, [params.tab]);

  // ---------- Harga Kamar (Bulk & Satuan) ----------
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [bulkNominal, setBulkNominal] = useState('');
  const [onlyEmpty, setOnlyEmpty] = useState(true);
  const [syncPromo, setSyncPromo] = useState(true);
  const [busyPrice, setBusyPrice] = useState(false);

  useEffect(() => {
    if (!rooms.length) return;
    setPriceInputs((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const init: Record<string, string> = {};
      for (const r of rooms) init[String(r.number)] = String(r.price || 0);
      return init;
    });
  }, [rooms]);

  const applyBulkPrice = (target: 'all' | 'ac' | 'nonac') => {
    const val = digitsOnly(bulkNominal);
    if (val < 50000) {
      toast('Masukkan tarif minimal Rp50.000 terlebih dahulu.', true);
      return;
    }
    const next = { ...priceInputs };
    let count = 0;
    for (const r of rooms) {
      const isAc = r.number >= 1 && r.number <= 7;
      const isNonAc = r.number >= 9 && r.number <= 16;
      const match =
        target === 'all' ||
        (target === 'ac' && isAc) ||
        (target === 'nonac' && isNonAc);
      if (match) {
        next[String(r.number)] = String(val);
        count += 1;
      }
    }
    setPriceInputs(next);
    toast(`Tarif ${formatRp(val)} diterapkan ke ${count} kamar. Tekan Simpan untuk menyimpan ke server.`);
  };

  const savePrices = async () => {
    const map: Record<string, number> = {};
    for (const r of rooms) {
      const val = digitsOnly(priceInputs[String(r.number)] ?? String(r.price));
      if (val < 50000) {
        toast(`Tarif Kamar ${padRoom(r.number)} minimal Rp50.000.`, true);
        return;
      }
      map[String(r.number)] = val;
    }
    setBusyPrice(true);
    await act('Harga kamar berhasil diperbarui.', 'saveRoomPrices', {
      prices: map,
      onlyEmpty,
      syncPromo,
    });
    setBusyPrice(false);
  };

  // ---------- Diskon / Sale Kamar (Bulk & Satuan) ----------
  const savedSales = useMemo(() => account?.settings?.roomSales || [], [account]);
  const [draft, setDraft] = useState<RoomSaleRule>(() => createEmptyDraft(initialRooms));
  const [busySale, setBusySale] = useState(false);

  const patchDraft = (p: Partial<RoomSaleRule>) => setDraft((d) => ({ ...d, ...p }));

  const toggleRoom = (n: number) => {
    const exists = draft.rooms.includes(n);
    patchDraft({
      rooms: exists
        ? draft.rooms.filter((x) => x !== n)
        : [...draft.rooms, n].sort((a, b) => a - b),
    });
  };

  const selectBulkRooms = (kind: 'all' | 'ac' | 'nonac' | 'empty' | 'clear') => {
    if (kind === 'clear') {
      patchDraft({ rooms: [] });
      return;
    }
    const picked = rooms
      .filter((r) => {
        if (kind === 'all') return true;
        if (kind === 'ac') return r.number >= 1 && r.number <= 7;
        if (kind === 'nonac') return r.number >= 9 && r.number <= 16;
        return r.status === 'Kosong';
      })
      .map((r) => r.number)
      .sort((a, b) => a - b);
    patchDraft({ rooms: picked });
  };

  const toggleMonth = (m: number) => {
    const has = draft.applicableMonths.includes(m);
    const next = has
      ? draft.applicableMonths.filter((x) => x !== m)
      : [...draft.applicableMonths, m].sort((a, b) => a - b);
    patchDraft({ applicableMonths: next });
  };

  const saveSale = async () => {
    if (!draft.rooms.length) {
      toast('Pilih minimal 1 nomor kamar target.', true);
      return;
    }
    if (!draft.applicableMonths.length) {
      toast('Pilih minimal 1 paket durasi sewa.', true);
      return;
    }
    if (draft.discountValue <= 0) {
      toast('Nilai diskon harus lebih dari 0.', true);
      return;
    }
    if (draft.discountType === 'percent' && draft.discountValue > 90) {
      toast('Diskon persen maksimal 90%.', true);
      return;
    }
    const rule: RoomSaleRule = {
      ...draft,
      id: draft.id || `SALE-${Date.now().toString().slice(-7)}`,
      label: (draft.label || 'PROMO').trim().slice(0, 32),
      discountMonthsCount: draft.discountTiming === 'next_month' ? 1 : Math.max(1, draft.discountMonthsCount || 1),
    };
    const nextList = [...savedSales];
    const idx = nextList.findIndex((x) => x.id === rule.id);
    if (idx >= 0) nextList[idx] = rule;
    else nextList.unshift(rule);

    setBusySale(true);
    const ok = await act(`Aturan diskon "${rule.label}" tersimpan.`, 'saveRoomSales', nextList);
    setBusySale(false);
    if (ok) {
      setDraft(createEmptyDraft());
    }
  };

  const toggleSaleEnabled = async (id: string) => {
    setBusySale(true);
    const nextList = savedSales.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x));
    await act('Status diskon diperbarui.', 'saveRoomSales', nextList);
    setBusySale(false);
  };

  const deleteSale = (rule: RoomSaleRule) => {
    Alert.alert('Hapus aturan diskon?', `Hapus promo "${rule.label}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          setBusySale(true);
          const nextList = savedSales.filter((x) => x.id !== rule.id);
          await act('Aturan diskon dihapus.', 'saveRoomSales', nextList);
          if (draft.id === rule.id) setDraft(createEmptyDraft());
          setBusySale(false);
        },
      },
    ]);
  };

  const sampleNormal = rooms.find((r) => draft.rooms.includes(r.number))?.price || 700000;
  const sampleOff =
    draft.discountType === 'percent'
      ? Math.round((sampleNormal * Math.min(90, Math.max(0, draft.discountValue))) / 100)
      : Math.min(sampleNormal, Math.max(0, draft.discountValue));
  const sampleAfter = Math.max(50000, sampleNormal - sampleOff);

  return (
    <Screen>
      <Chips<TabMode>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'price', label: 'Harga kamar (Bulk / Satuan)' },
          { value: 'sale', label: `Diskon & Sale (${savedSales.filter((x) => x.enabled).length})` },
        ]}
      />

      {mode === 'price' ? (
        <>
          <H2>Atur massal (Bulk)</H2>
          <Card style={{ gap: 10 }}>
            <Field
              label="Nominal harga baru per bulan (Rp)"
              value={bulkNominal}
              onChangeText={setBulkNominal}
              keyboardType="number-pad"
              placeholder="Contoh: 750000"
            />
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              <Btn small tone="quiet" title="Semua kamar" onPress={() => applyBulkPrice('all')} />
              <Btn small tone="quiet" title="AC (01-07)" onPress={() => applyBulkPrice('ac')} />
              <Btn small tone="quiet" title="Non-AC (09-16)" onPress={() => applyBulkPrice('nonac')} />
            </Row>
            <SwitchRow label="Hanya ubah kamar Kosong (penghuni aktif tetap)" value={onlyEmpty} onChange={setOnlyEmpty} />
            <SwitchRow label="Sinkronkan teks Promo Paket di Beranda" value={syncPromo} onChange={setSyncPromo} />
          </Card>

          <H2>Satuan per kamar ({rooms.length})</H2>
          <Card style={{ gap: 10 }}>
            {rooms.map((r, i) => {
              const key = String(r.number);
              const curVal = priceInputs[key] ?? String(r.price);
              return (
                <View key={r.number} style={[rp.roomRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <Row style={{ gap: 6 }}>
                      <P bold>Kamar {padRoom(r.number)}</P>
                      <Badge text={r.status} tone={r.status === 'Terisi' ? 'green' : r.status === 'Dipesan' ? 'amber' : 'soft'} />
                    </Row>
                    <P muted size={12}>
                      {r.number <= 7 ? 'AC' : 'Non-AC'} · saat ini {formatRp(r.price)}/bln
                    </P>
                  </View>
                  <TextInput
                    value={curVal}
                    onChangeText={(txt) => setPriceInputs((prev) => ({ ...prev, [key]: txt.replace(/[^\d]/g, '') }))}
                    keyboardType="number-pad"
                    style={[rp.priceInput, { borderColor: colors.line, backgroundColor: colors.soft, color: colors.ink }]}
                  />
                </View>
              );
            })}
          </Card>

          <Btn icon="save-outline" title="Simpan semua perubahan harga" onPress={savePrices} busy={busyPrice} />
        </>
      ) : (
        <>
          <H2>Daftar promo diskon tersimpan ({savedSales.length})</H2>
          {savedSales.length === 0 ? (
            <Card>
              <P muted>Belum ada aturan diskon/sale. Buat aturan baru di bawah ini untuk 1 kamar atau banyak kamar sekaligus.</P>
            </Card>
          ) : (
            savedSales.map((rule) => {
              const discText = rule.discountType === 'percent' ? `${rule.discountValue}%` : formatRp(rule.discountValue);
              const roomText =
                rule.rooms.length >= 16
                  ? 'Semua 16 kamar'
                  : `Kamar ${rule.rooms.map((n) => padRoom(n)).join(', ')}`;
              return (
                <Card key={rule.id} style={{ gap: 8 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={[rp.bannerChip, { backgroundColor: rule.bgColor || colors.accent }]}>
                      <Text style={{ color: rule.textColor || '#FFF', fontWeight: '800', fontSize: 12 }}>
                        {rule.label || 'PROMO'}
                      </Text>
                    </View>
                    <Badge text={rule.enabled ? 'Aktif' : 'Nonaktif'} tone={rule.enabled ? 'green' : 'soft'} />
                  </Row>
                  <P bold>
                    Potongan {discText}/bln · {roomText}
                  </P>
                  <P muted size={12}>
                    Jadwal: {rule.startAt?.replace('T', ' ')} s.d. {rule.endAt?.replace('T', ' ')}
                    {rule.requireFullPayment ? ' · Wajib Lunas' : ''}
                  </P>
                  <Row style={{ gap: 8 }}>
                    <Btn
                      small
                      tone="quiet"
                      style={{ flex: 1 }}
                      title={rule.enabled ? 'Matikan' : 'Aktifkan'}
                      onPress={() => toggleSaleEnabled(rule.id)}
                      disabled={busySale}
                    />
                    <Btn
                      small
                      tone="quiet"
                      style={{ flex: 1 }}
                      title="Ubah"
                      onPress={() => setDraft({ ...rule })}
                    />
                    <Btn
                      small
                      tone="danger"
                      style={{ flex: 1 }}
                      title="Hapus"
                      onPress={() => deleteSale(rule)}
                    />
                  </Row>
                </Card>
              );
            })
          )}

          <H2>{draft.id ? 'Ubah aturan diskon / sale' : 'Buat diskon / sale baru'}</H2>
          <Card style={{ gap: 12 }}>
            <View style={[rp.previewBox, { backgroundColor: draft.bgColor }]}>
              <Text style={{ color: draft.textColor, fontWeight: '800', fontSize: 13 }}>
                {draft.label || 'FLASH SALE'}
              </Text>
              <Text style={{ color: draft.textColor, fontSize: 12, opacity: 0.9 }}>
                Contoh: {formatRp(sampleNormal)} menjadi {formatRp(sampleAfter)}/bln ({draft.rooms.length} kamar dipilih)
              </Text>
            </View>

            <Label>Target kamar (pilih banyak atau satuan)</Label>
            <Row style={{ flexWrap: 'wrap', gap: 6 }}>
              <Btn small tone="quiet" title="Semua (16)" onPress={() => selectBulkRooms('all')} />
              <Btn small tone="quiet" title="AC (1-7)" onPress={() => selectBulkRooms('ac')} />
              <Btn small tone="quiet" title="Non-AC (9-16)" onPress={() => selectBulkRooms('nonac')} />
              <Btn small tone="quiet" title="Kosong saja" onPress={() => selectBulkRooms('empty')} />
              <Btn small tone="quiet" title="Reset" onPress={() => selectBulkRooms('clear')} />
            </Row>
            <View style={rp.grid}>
              {Array.from({ length: 16 }, (_, idx) => idx + 1).map((n) => {
                const picked = draft.rooms.includes(n);
                return (
                  <Pressable
                    key={n}
                    onPress={() => toggleRoom(n)}
                    style={[
                      rp.gridCell,
                      {
                        backgroundColor: picked ? colors.accent : colors.soft,
                        borderColor: picked ? colors.accentLip : colors.line,
                      },
                    ]}
                  >
                    <Text style={{ color: picked ? '#FFF' : colors.ink, fontWeight: '800', fontSize: 13 }}>
                      {padRoom(n)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Field
              label="Teks banner diskon"
              value={draft.label}
              onChangeText={(label) => patchDraft({ label })}
              placeholder="Contoh: FLASH SALE"
            />

            <Label>Warna banner</Label>
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              {BANNER_PRESETS.map((bp) => {
                const on = draft.bgColor === bp.bg;
                return (
                  <Pressable
                    key={bp.label}
                    onPress={() => patchDraft({ bgColor: bp.bg, textColor: bp.text })}
                    style={[
                      rp.colorPill,
                      {
                        backgroundColor: bp.bg,
                        borderColor: on ? colors.ink : 'transparent',
                        borderWidth: on ? 2.5 : 1,
                      },
                    ]}
                  >
                    <Text style={{ color: bp.text, fontSize: 12, fontWeight: '800' }}>{bp.label}</Text>
                    {on ? <Ionicons name="checkmark" size={14} color={bp.text} /> : null}
                  </Pressable>
                );
              })}
            </Row>

            <Label>Jenis & nominal potongan</Label>
            <Chips<SaleDiscountType>
              value={draft.discountType}
              onChange={(discountType) => patchDraft({ discountType })}
              options={[
                { value: 'fixed', label: 'Potongan Rp / bln' },
                { value: 'percent', label: 'Persen (%)' },
              ]}
            />
            <Field
              label={draft.discountType === 'percent' ? 'Persentase diskon (%)' : 'Nominal potongan per bulan (Rp)'}
              value={String(draft.discountValue || '')}
              onChangeText={(v) => patchDraft({ discountValue: digitsOnly(v) })}
              keyboardType="number-pad"
            />

            <Label>Berlaku untuk paket durasi</Label>
            <Row style={{ flexWrap: 'wrap', gap: 8 }}>
              {DURATIONS.map((m) => {
                const on = draft.applicableMonths.includes(m);
                return (
                  <Pressable
                    key={m}
                    onPress={() => toggleMonth(m)}
                    style={[
                      rp.durPill,
                      {
                        backgroundColor: on ? colors.accent : colors.soft,
                        borderColor: on ? colors.accent : colors.line,
                      },
                    ]}
                  >
                    <Text style={{ color: on ? '#FFF' : colors.ink, fontWeight: '700', fontSize: 13 }}>{m} bln</Text>
                  </Pressable>
                );
              })}
            </Row>

            <Label>Waktu pemotongan harga</Label>
            <Chips<SaleDiscountTiming>
              value={draft.discountTiming || 'first'}
              onChange={(discountTiming) =>
                patchDraft({
                  discountTiming,
                  discountMonthsCount: discountTiming === 'next_month' ? 1 : draft.discountMonthsCount || 1,
                })
              }
              options={[
                { value: 'first', label: 'Bulan pertama sewa' },
                { value: 'next_month', label: 'Bulan berikutnya' },
              ]}
            />
            {draft.discountTiming !== 'next_month' ? (
              <Field
                label="Diskon berlaku berapa bulan? (isi 12 untuk sepanjang paket)"
                value={String(draft.discountMonthsCount || 1)}
                onChangeText={(v) => patchDraft({ discountMonthsCount: Math.max(1, digitsOnly(v)) })}
                keyboardType="number-pad"
              />
            ) : null}

            <Field label="Mulai tampil (WIB, YYYY-MM-DDTHH:mm)" value={draft.startAt} onChangeText={(startAt) => patchDraft({ startAt })} />
            <Field label="Berakhir (WIB, YYYY-MM-DDTHH:mm)" value={draft.endAt} onChangeText={(endAt) => patchDraft({ endAt })} />
            <Row style={{ flexWrap: 'wrap', gap: 6 }}>
              {[3, 7, 14, 30].map((d) => (
                <Btn key={d} small tone="quiet" title={`+${d} hari`} onPress={() => patchDraft({ startAt: wibDateTimeNow(0), endAt: wibDateTimeNow(d) })} />
              ))}
            </Row>

            <SwitchRow label="Wajib bayar lunas (tidak boleh DP)" value={draft.requireFullPayment} onChange={(requireFullPayment) => patchDraft({ requireFullPayment })} />
            <SwitchRow label="Aktifkan aturan ini" value={draft.enabled} onChange={(enabled) => patchDraft({ enabled })} />

            <Btn icon="pricetag-outline" title={draft.id ? 'Simpan perubahan diskon' : 'Simpan aturan diskon'} onPress={saveSale} busy={busySale} />
            {draft.id ? <Btn tone="quiet" title="Batal ubah (buat baru)" onPress={() => setDraft(createEmptyDraft())} /> : null}
          </Card>
        </>
      )}
    </Screen>
  );
}

const rp = StyleSheet.create({
  roomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  priceInput: {
    width: 112,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
  },
  bannerChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  previewBox: { borderRadius: 14, padding: 12, gap: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridCell: {
    width: '22%',
    flexGrow: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  durPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});

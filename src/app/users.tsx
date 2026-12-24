import React, { useMemo, useState } from 'react';
import { Badge, Btn, Card, Chips, Empty, H1, KeyVal, P, Row, Screen } from '../components/ui';
import { useApp } from '../lib/store';
import { fmtDate, fmtLogin, padRoom } from '../shared/format';
import { isPlaceholderTenantEmail } from '../shared/tenantSync';

type FilterKind = 'all' | 'penyewa' | 'admin' | 'inactive';

export default function UsersScreen() {
  const { account, call, refresh, toast } = useApp();
  const users = account?.users || [];
  const [filter, setFilter] = useState<FilterKind>('all');
  const [syncing, setSyncing] = useState(false);

  const counts = useMemo(() => {
    const penyewa = users.filter((u) => u.role === 'penyewa').length;
    const admin = users.filter((u) => u.role === 'admin').length;
    const inactive = users.filter((u) => u.status === 'Nonaktif').length;
    return { all: users.length, penyewa, admin, inactive };
  }, [users]);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (filter === 'penyewa') return u.role === 'penyewa';
      if (filter === 'admin') return u.role === 'admin';
      if (filter === 'inactive') return u.status === 'Nonaktif';
      return true;
    });
  }, [users, filter]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await call<{ ok: boolean; totalRooms: number; created: number; updated: number; skipped: number }>(
        'syncRoomTenantsToUsers'
      );
      toast(
        `Sinkron selesai (${res.totalRooms} kamar): ${res.created} baru, ${res.updated} diperbarui, ${res.skipped} cocok.`
      );
      await refresh(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyinkronkan akun penghuni.', true);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Screen onRefresh={() => refresh()}>
      <H1>Pengguna & penghuni</H1>
      <P muted size={13}>
        Penghuni kamar (email maupun WA-only) otomatis tersinkron ke sini agar bisa login ke portal Kamar saya. Setelah keluar kos, akun tetap aktif maksimal 1 bulan lalu otomatis nonaktif.
      </P>

      <Btn
        icon="sync-outline"
        title="Sinkronkan dari Data Kamar"
        busy={syncing}
        onPress={handleSync}
      />

      <Chips<FilterKind>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: `Semua (${counts.all})` },
          { value: 'penyewa', label: `Penghuni (${counts.penyewa})` },
          { value: 'admin', label: `Admin (${counts.admin})` },
          { value: 'inactive', label: `Nonaktif (${counts.inactive})` },
        ]}
      />

      {filtered.length === 0 ? (
        <Empty text="Belum ada pengguna pada filter ini." />
      ) : (
        filtered.map((u) => {
          const waOnly = Boolean(u.waOnly || isPlaceholderTenantEmail(u.email));
          const displayName = u.name || (waOnly ? u.phone || 'Penghuni WA' : u.email);
          return (
            <Card key={u.email} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <P bold style={{ flex: 1 }}>
                  {displayName}
                </P>
                <Row style={{ gap: 6 }}>
                  <Badge text={u.role === 'admin' ? 'Admin' : 'Penyewa'} tone={u.role === 'admin' ? 'green' : 'sky'} />
                  {u.status === 'Nonaktif' ? <Badge text="Nonaktif" tone="rose" /> : null}
                </Row>
              </Row>

              {waOnly ? (
                <Row>
                  <Badge text="Login WA saja" tone="amber" />
                </Row>
              ) : (
                <P muted size={12}>
                  {u.email}
                </P>
              )}

              <KeyVal k="WhatsApp" v={u.phone || '-'} />
              {u.rooms && u.rooms.length > 0 ? (
                <KeyVal k="Kamar" v={u.rooms.map((n) => `Kamar ${padRoom(n)}`).join(', ')} />
              ) : null}
              <KeyVal k="Login terakhir" v={fmtLogin(u.lastLogin)} />

              {u.postCheckout ? (
                <Badge
                  tone={u.postCheckout.expired ? 'rose' : 'amber'}
                  text={
                    u.postCheckout.expired
                      ? `Masa akses pasca keluar habis (${fmtDate(u.postCheckout.accessUntil, 'Pasti')})`
                      : `Pasca keluar K${padRoom(u.postCheckout.roomNumber)} · sisa ${u.postCheckout.daysLeft} hari`
                  }
                />
              ) : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

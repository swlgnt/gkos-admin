import { calcBilling, computeRoomDocState, formatMgmRewardText } from './billing';
import {
  addDaysIso,
  BRAND_FULL,
  BRAND_SHORT,
  DEFAULT_PORTAL_VERCEL,
  DEFAULT_RULES_PDF,
  DEFAULT_WHATSAPP,
  diffIsoDays,
  fmtDate,
  formatRp,
  getBankAccountsList,
  getPortalLinksText,
  normalizeWaPhone,
  padRoom,
  todayWibIso,
} from './format';
import type {
  AdminSettings,
  FinanceRecord,
  MgmConfig,
  OrderRecord,
  PaymentConfig,
  PromoConfig,
  RoomRecord,
  UserRecord,
} from './types';

export function buildBankListWaText(cfg?: Partial<PaymentConfig> | null): string {
  const list = getBankAccountsList(cfg);
  return list
    .map(
      (b) =>
        `• *${b.bankName}*${b.bankCode ? ` (Kode ${b.bankCode})` : ''}\n  No. Rek: *${b.accountNumber}*\n  a.n. ${b.accountHolder}`
    )
    .join('\n');
}

export function buildAntiFraudWaNote(cfg?: Partial<PaymentConfig> | null): string {
  const list = getBankAccountsList(cfg);
  const names = list.map((b) => `${b.bankName} a.n. ${b.accountHolder}`).join(' / ');
  return `⚠️ *Perhatian:* Pembayaran resmi ${BRAND_FULL} (${BRAND_SHORT}) hanya melalui rekening ${names}. Transfer ke luar rekening resmi tersebut dipastikan penipuan dan berada di luar tanggung jawab pengelola.`;
}

export function buildAdminTenantWaMessage(
  r: RoomRecord,
  tenantName: string,
  mode: 'invoice' | 'receipt' | 'renewal' | 'auto',
  settings?: AdminSettings | null,
  customNote = '',
  renewalMonthsOverride?: number,
  includeDocLink = true
): string {
  const lead = Number(settings?.renewalLeadDays || 10);
  const grace = Number(settings?.paymentGraceDays || 7);
  const ds = computeRoomDocState(r, lead, grace);
  const effMode: 'invoice' | 'receipt' | 'renewal' =
    mode === 'auto'
      ? ds.isPaid
        ? 'renewal'
        : 'invoice'
      : mode === 'invoice' && ds.isPaid
      ? 'renewal'
      : mode;

  const sapa = tenantName ? `Halo Kak ${tenantName}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const adminWa = `https://wa.me/${normalizeWaPhone(settings?.whatsapp || DEFAULT_WHATSAPP)}`;
  const banks = buildBankListWaText(settings);
  const fraud = buildAntiFraudWaNote(settings);
  const noteBlock = customNote.trim() ? `\n\nCatatan pengelola: ${customNote.trim()}` : '';
  const pdfBlock = includeDocLink
    ? '\n\n📄 *Buka / Simpan PDF Dokumen Resmi (aktif 24 jam):*\n[Tautan cetak PDF resmi 24 jam disisipkan otomatis oleh Bot]'
    : '';

  if (effMode === 'receipt' || (effMode === 'renewal' && r.willLeave)) {
    return (
      `${sapa} 😊\n\n` +
      `Pembayaran sewa kamar Kakak di *${BRAND_FULL} (${BRAND_SHORT})* sudah kami terima dan berstatus *LUNAS*:\n` +
      `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
      `• Periode sewa: ${fmtDate(r.start, r.precision)} s/d ${fmtDate(r.end, r.precision)} (${r.months} bulan)\n` +
      (ds.billing.customDiscount > 0
        ? `• Diskon khusus: -${formatRp(ds.billing.customDiscount)}${ds.billing.customDiscountNote ? ` (${ds.billing.customDiscountNote})` : ''}\n`
        : '') +
      `• Total dibayar: *${formatRp(ds.billing.paid)}* (LUNAS)` +
      noteBlock +
      pdfBlock +
      `\n\nKuitansi resmi juga dapat diakses kapan saja di menu *Kamar saya* (${portal}). Semoga betah dan nyaman tinggal di ${BRAND_SHORT} ya Kak.\n\nTerimakasih 🙏 😊`
    );
  }

  if (effMode === 'renewal') {
    const renM = renewalMonthsOverride || ds.renewalMonths;
    const rb = ds.renewalBilling;
    return (
      `${sapa} 😊\n\n` +
      `Mengingatkan jadwal *perpanjangan sewa periode berikutnya* di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
      `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
      `• Periode berikutnya: *${fmtDate(ds.renewalStart, 'Pasti')} s/d ${fmtDate(ds.renewalEnd, 'Pasti')}* (${renM} bulan)\n` +
      `• Total tagihan: *${formatRp(rb.netTotal)}*\n` +
      (ds.maxPayDate ? `• Batas bayar maks (+${grace} hr): *${fmtDate(ds.maxPayDate, 'Pasti')}*` : '') +
      pdfBlock +
      `\n\nRekening resmi transfer:\n${banks}${noteBlock}\n\n${fraud}\n\n` +
      `Setelah transfer, mohon kirim bukti transfer ke *WA Admin* (${adminWa}) atau unggah lewat menu *Kamar saya* di ${portal} ya Kak. Jika ada perubahan paket sewa atau rencana keluar, silakan kabari kami terlebih dahulu.\n\nTerimakasih 🙏 😊`
    );
  }

  return (
    `${sapa} 😊\n\n` +
    `Mengingatkan rincian *Tagihan / Pelunasan Sewa* Anda di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
    `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
    `• Periode: ${fmtDate(r.start, r.precision)} s/d ${fmtDate(r.end, r.precision)} (${r.months} bulan)\n` +
    `• Total sewa: ${formatRp(ds.billing.netTotal)}\n` +
    `• Sudah dibayar: ${formatRp(ds.billing.paid)}\n` +
    `• *Sisa tagihan: ${formatRp(ds.billing.remaining)}*\n` +
    (ds.maxPayDate ? `• Batas bayar maks (+${grace} hr): *${fmtDate(ds.maxPayDate, 'Pasti')}*` : '') +
    pdfBlock +
    `\n\nRekening resmi transfer:\n${banks}${noteBlock}\n\n${fraud}\n\n` +
    `Setelah transfer, mohon kirim bukti transfer ke *WA Admin* (${adminWa}) atau unggah lewat menu *Kamar saya* di ${portal} ya Kak.\n\nTerimakasih 🙏 😊`
  );
}

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** "tanggal 16" bila masih di bulan acuan, "tanggal 2 Januari" bila sudah lewat ke bulan lain. */
function tanggalLabel(iso: string, refIso: string): string {
  const d = Number(iso.slice(8, 10));
  if (iso.slice(0, 7) === refIso.slice(0, 7)) return `tanggal ${d}`;
  return `tanggal ${d} ${MONTHS_ID.at(Number(iso.slice(5, 7)) - 1) || ''}`.trim();
}

/** Rp tanpa spasi, contoh Rp20.000 (sesuai gaya pesan pengelola). */
function rpTight(n: number): string {
  return `Rp${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export interface PaymentPlanTerms {
  /** Denda keterlambatan per hari (Rp). */
  lateFeePerDay?: number;
  /** Tarif harian bila pindah sebelum melunasi sewa bulanan (Rp). */
  dailyRate?: number;
}

/**
 * Balasan setelah penghuni konfirmasi akan membayar: menanyakan tanggal rencana bayar dan
 * mengingatkan tata tertib (jatuh tempo, toleransi, denda, tarif harian) sesuai kondisi kamar.
 * Tanggal acuan = awal periode yang sedang ditagih (awal sewa bila belum lunas, awal periode
 * berikutnya bila periode berjalan sudah lunas).
 */
export function buildPaymentPlanReminderMessage(
  r: RoomRecord,
  settings?: AdminSettings | null,
  terms: PaymentPlanTerms = {}
): string {
  const lead = Number(settings?.renewalLeadDays || 10);
  const grace = Number(settings?.paymentGraceDays || 7);
  const lateFee = Number(terms.lateFeePerDay ?? 20000);
  const daily = Number(terms.dailyRate ?? 50000);
  const ds = computeRoomDocState(r, lead, grace);
  const anchor = (ds.isPaid ? ds.renewalStart : r.start) || r.start || todayWibIso();
  const day = Number(anchor.slice(8, 10));
  const graceEnd = addDaysIso(anchor, grace);
  const feeStart = addDaysIso(anchor, grace + 1);
  return (
    'Baik Kak, terima kasih sudah konfirmasi sebelumnya. Kira-kira rencana pembayarannya di tanggal berapa nggih?\n\n' +
    'Sebagai pengingat ringan sesuai tata tertib kos kita:\n' +
    `• Masa sewa: Tetap terhitung mulai ${tanggalLabel(anchor, anchor)} bulan ini (jatuh tempo bulan depan tetap tanggal ${day}, tidak mundur mengikuti tanggal bayar).\n` +
    `• Batas toleransi keterlambatan: Maksimal ${grace} hari setelah jatuh tempo (${tanggalLabel(graceEnd, anchor)}).\n` +
    `• Denda keterlambatan: Mulai ${tanggalLabel(feeStart, anchor)}, dikenakan denda ${rpTight(lateFee)}/hari (di luar biaya sewa bulanan).\n` +
    `• Batal perpanjang / pindah sebelum lunas: Jika sebelum melunasi sewa bulanan ternyata memutuskan pindah, masa tinggal sejak ${tanggalLabel(anchor, anchor)} hingga hari check-out akan dihitung sebagai biaya sewa harian sebesar ${rpTight(daily)}/hari (menggantikan tagihan bulanan).\n\n` +
    'Terima kasih atas perhatian dan kerja samanya ya, Kak 🙏'
  );
}

export function buildOrderWaReminderMessage(o: OrderRecord, settings?: AdminSettings | null): string {
  const sapa = o.name ? `Halo Kak ${o.name}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const adminWa = `https://wa.me/${normalizeWaPhone(settings?.whatsapp || DEFAULT_WHATSAPP)}`;
  const banks = buildBankListWaText(settings);
  if (o.status === 'WAITING_VERIFICATION') {
    return (
      `${sapa} 😊\n\n` +
      `Bukti transfer pesanan *Kamar ${padRoom(o.room)}* (${o.invoiceId}) sebesar *${formatRp(o.payAmount)}* sudah kami terima dan sedang kami cek mutasi rekeningnya.\n\n` +
      `Status terbaru dapat dipantau di ${portal}.\n\nTerimakasih 🙏 😊`
    );
  }
  return (
    `${sapa} 😊\n\n` +
    `Mengingatkan pesanan *Kamar ${padRoom(o.room)}* di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
    `• Kode Invoice: *${o.invoiceId}*\n` +
    `• Skema: ${o.payType} (${o.months} bulan)\n` +
    `• Nominal transfer: *${formatRp(o.payAmount)}*\n\n` +
    `Rekening resmi:\n${banks}\n\n` +
    `Mohon unggah bukti transfer di ${portal} atau kirim ke *WA Admin* (${adminWa}) sebelum batas waktu hold berakhir ya Kak.\n\nTerimakasih 🙏 😊`
  );
}

export interface GroupTemplateContext {
  settings?: AdminSettings | null;
  promo?: Partial<PromoConfig> | null;
  mgm?: Partial<MgmConfig> | null;
  rooms?: RoomRecord[];
  orders?: OrderRecord[];
  finances?: FinanceRecord[];
  users?: UserRecord[];
}

export interface GroupShortcutTemplate {
  id: string;
  label: string;
  zone: 'admin' | 'tenant';
  build: (ctx: GroupTemplateContext) => string;
}

const CLOSING = '\n\nTerimakasih 🙏 😊';

export const GROUP_SHORTCUT_TEMPLATES: GroupShortcutTemplate[] = [
  // ===== 9 GRUP PENGHUNI TEMPLATES (100% Parity with JavaScript.html) =====
  {
    id: 'gangguan',
    label: 'Info Gangguan / Perbaikan',
    zone: 'tenant',
    build: () =>
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*INFO GANGGUAN / PERBAIKAN FASILITAS*\n` +
      `Mohon maaf atas ketidaknyamanannya, saat ini sedang ada perbaikan/pengecekan:\n` +
      `• Fasilitas: *[Wi-Fi / Air / Listrik / AC]*\n` +
      `• Perkiraan waktu: *[Hari, tanggal & jam]*\n` +
      `• Keterangan: *[Teknisi sedang dalam penanganan]*\n\n` +
      `Jika ada kendala di kamar masing-masing, silakan kabari pengelola lewat chat pribadi ya Kak.` +
      CLOSING,
  },
  {
    id: 'kebersihan',
    label: 'Kebersihan & Area Bersama',
    zone: 'tenant',
    build: () =>
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*PENGINGAT KEBERSIHAN & KENYAMANAN BERSAMA*\n` +
      `Agar lingkungan kost selalu bersih, rapi, dan nyaman untuk semua:\n` +
      `• Mohon membuang sampah pada tempatnya dan menutup kantong sampah dengan rapat.\n` +
      `• Setelah memakai area bersama/dapur/jemuran, mohon dirapikan kembali.\n` +
      `• Mari sama-sama menjaga ketenangan terutama saat malam hari.\n\n` +
      `Atas kerja samanya kami ucapkan banyak terima kasih.` +
      CLOSING,
  },
  {
    id: 'keamanan',
    label: 'Keamanan & Kunci Gerbang',
    zone: 'tenant',
    build: () =>
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*PENGINGAT KEAMANAN & KUNCI GERBANG*\n` +
      `Demi keamanan bersama seluruh penghuni:\n` +
      `• Pastikan *gerbang selalu dikunci kembali* setiap kali keluar atau masuk kost.\n` +
      `• Parkir kendaraan dengan rapi dan pastikan sudah *dikunci stang / kunci ganda*.\n` +
      `• Jangan lupa mengunci pintu kamar saat meninggalkan kamar meski hanya sebentar.` +
      CLOSING,
  },
  {
    id: 'tatatertib',
    label: 'Tata Tertib Penghuni (16 Poin)',
    zone: 'tenant',
    build: ({ settings }) =>
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*PENGINGAT TATA TERTIB PENGHUNI GRIYA KOST PUTRI*\n` +
      `• *Pembayaran:* Tepat waktu sesuai kesepakatan tanggal keluar-masuk Griya Kost Putri, atau paling lambat *${settings?.paymentGraceDays || 7} hari* setelah mulai menempati kamar.\n` +
      `• *Gerbang:* Selalu tutup & kunci gerbang saat keluar/masuk (*pukul 21.00 WIB wajib dikunci*; jika gerbang barat tidak bisa dibuka, silakan lewat gerbang timur).\n` +
      `• *1 Kamar 1 Orang & Tamu:* Khusus 1 penghuni putri per kamar; *dilarang menerima tamu lawan jenis ke dalam kamar kost* (langsung ada konsekuensi tegas). Tamu/teman putri menginap wajib izin (*maks. 2 malam*).\n` +
      `• *Kebersihan & Sampah:* Jaga kebersihan kamar & dapur, jangan buang pembalut/tisu/sisa makanan ke toilet, buang sampah makanan tertutup ke lantai bawah. Pengambilan sampah setiap *Selasa pagi & Jumat pagi*.\n` +
      `• *Larangan & Kunci:* Dilarang merokok di kamar, dilarang narkoba/miras/senjata api/melanggar hukum, dilarang menduplikasi/meminjamkan kunci.\n\n` +
      `📄 *Dokumen Lengkap Tata Tertib (16 Poin PDF):*\n${settings?.rulesPdfUrl || DEFAULT_RULES_PDF}\n\n` +
      `🌐 Portal penghuni: ${getPortalLinksText(settings?.portalVercelUrl)}` +
      CLOSING,
  },
  {
    id: 'rekening',
    label: 'Pembayaran & Rekening Resmi',
    zone: 'tenant',
    build: ({ settings }) =>
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*INFO PEMBAYARAN & REKENING RESMI*\n` +
      `Bagi Kakak yang memasuki masa perpanjangan sewa atau pelunasan, rincian tagihan & kuitansi pribadi dapat dicek melalui menu *Kamar saya* di ${getPortalLinksText(settings?.portalVercelUrl)} (atau ketik */tagihan* lewat chat pribadi ke bot ini).\n\n` +
      `${buildBankListWaText(settings)}\n\n` +
      `${buildAntiFraudWaNote(settings)}` +
      CLOSING,
  },
  {
    id: 'sambutan',
    label: 'Sambutan Penghuni Baru',
    zone: 'tenant',
    build: ({ settings }) =>
      `Halo semuanya 👋\n\n` +
      `Selamat datang untuk *Kak [Nama Penghuni]* yang mulai menempati *Kamar [XX]* di *${BRAND_FULL} (${BRAND_SHORT})*! 🎉\n\n` +
      `• Semoga betah, nyaman, dan lancar kegiatannya di sini ya Kak.\n` +
      `• Di grup ini Kakak bisa ketik */rekening* atau */tatatertib* kapan saja, serta cek tagihan pribadi lewat ${getPortalLinksText(settings?.portalVercelUrl)}.\n` +
      `• Jika butuh bantuan terkait kamar atau fasilitas, silakan hubungi pengelola ya.` +
      CLOSING,
  },
  {
    id: 'promo',
    label: 'Info Promo Paket Sewa',
    zone: 'tenant',
    build: ({ settings, promo }) => {
      const p = promo || settings || {};
      const pTitle = p.promoTitle || 'Diskon paket sewa jangka panjang';
      const c1t = p.promoCol1Title || 'Kamar AC (No. 1-7)';
      const c1b =
        p.promoCol1Body ||
        '• 3 bulan: Rp2.000.000 (hemat Rp100.000)\n• 6 bulan: Rp3.900.000 (hemat Rp300.000)\n• 12 bulan: Rp7.500.000 (hemat Rp900.000)';
      const c2t = p.promoCol2Title || 'Kamar Non-AC (No. 9-16)';
      const c2b =
        p.promoCol2Body ||
        '• 3 bulan: Rp1.300.000 (hemat Rp50.000)\n• 6 bulan: Rp2.500.000 (hemat Rp200.000)\n• 12 bulan: Rp4.800.000 (hemat Rp600.000)';
      return (
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
        `*INFO PROMO: ${pTitle.toUpperCase()}*\n\n` +
        `*${c1t}*\n${c1b}\n\n` +
        `*${c2t}*\n${c2b}\n\n` +
        `Untuk simulasi biaya atau perpanjangan langsung, silakan buka ${getPortalLinksText(settings?.portalVercelUrl)} atau chat pengelola ya Kak.` +
        CLOSING
      );
    },
  },
  {
    id: 'mgm',
    label: 'Promo Member Get Member (Ajak Teman)',
    zone: 'tenant',
    build: ({ settings, mgm }) => {
      const rewardTxt = formatMgmRewardText({
        rewardType: settings?.mgmRewardType || mgm?.rewardType || 'fixed',
        rewardValue: settings?.mgmRewardValue || mgm?.rewardValue || 50000,
      });
      return (
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
        `🎁 *PROGRAM MEMBER GET MEMBER (AJAK TEMAN KOST)*\n` +
        `Punya teman atau kerabat putri yang sedang cari kost nyaman & dekat kampus di Tulungagung?\n\n` +
        `• Ajak teman Kakak mendaftar kamar di *${BRAND_FULL} (${BRAND_SHORT})* lewat ${getPortalLinksText(settings?.portalVercelUrl)}.\n` +
        `• Saat mengisi form pemesanan, minta teman memasukkan *nomor WA aktif Kakak* di kolom *Member Get Member*.\n` +
        `• Setelah pendaftaran & pembayaran teman terverifikasi pengelola, Kakak langsung berhak mendapatkan *potongan sewa ${rewardTxt}*!\n\n` +
        `Yuk ajak teman biar makin seru & hemat bareng di ${BRAND_SHORT}! 😊` +
        CLOSING
      );
    },
  },
  {
    id: 'libur',
    label: 'Info Libur / Pulang Kampung',
    zone: 'tenant',
    build: () =>
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*INFO LIBUR / PULANG KAMPUNG*\n` +
      `Selamat menikmati waktu libur / hari raya untuk Kakak yang pulang kampung atau bepergian. Sebelum meninggalkan kamar, mohon cek kembali:\n` +
      `• Matikan *AC, lampu, kipas*, dan cabut colokan listrik yang tidak terpakai.\n` +
      `• Pastikan keran air tertutup rapat dan jendela/pintu kamar terkunci.\n` +
      `• Bila berkenan, silakan kabari pengelola tanggal keberangkatan & perkiraan kembali.\n\n` +
      `Semoga perjalanan lancar dan selalu sehat ya Kak.` +
      CLOSING,
  },

  // ===== 6 GRUP ADMIN TEMPLATES WITH LIVE DATA (100% Parity with JavaScript.html) =====
  {
    id: 'rekap_kamar',
    label: 'Rekap Kamar Hari Ini',
    zone: 'admin',
    build: ({ rooms = [] }) => {
      const kosong = rooms.filter((r) => r.status === 'Kosong');
      const dipesan = rooms.filter((r) => r.status === 'Dipesan');
      const terisi = rooms.filter((r) => r.status === 'Terisi');
      const fmtNo = (arr: RoomRecord[]) => (arr.length ? arr.map((r) => padRoom(r.number)).join(', ') : '-');
      return (
        `🏠 *REKAP KAMAR ${BRAND_SHORT.toUpperCase()} HARI INI*\n\n` +
        `• Kosong: *${kosong.length}* (${fmtNo(kosong)})\n` +
        `• Dipesan: *${dipesan.length}* (${fmtNo(dipesan)})\n` +
        `• Terisi: *${terisi.length}* (${fmtNo(terisi)})\n\n` +
        `Mohon koordinasi bila ada calon penyewa survei atau kamar kosong yang perlu dibersihkan.` +
        CLOSING
      );
    },
  },
  {
    id: 'rekap_pesanan',
    label: 'Rekap Pesanan Aktif',
    zone: 'admin',
    build: ({ orders = [] }) => {
      const act = orders.filter((o) => o.status === 'WAITING_TRANSFER' || o.status === 'WAITING_VERIFICATION');
      if (!act.length) {
        return `📋 *REKAP PESANAN AKTIF ${BRAND_SHORT.toUpperCase()}*\n\nSaat ini tidak ada pesanan yang menunggu transfer maupun verifikasi bukti.` + CLOSING;
      }
      const lines = [`📋 *REKAP PESANAN AKTIF ${BRAND_SHORT.toUpperCase()} (${act.length} pesanan)*\n`];
      act.slice(0, 10).forEach((o) => {
        const st = o.status === 'WAITING_VERIFICATION' ? 'Perlu Verifikasi Bukti' : 'Menunggu Transfer';
        lines.push(
          `• *Kamar ${padRoom(o.room)}* (${st})\n  ${o.name || o.email} · ${formatRp(o.payAmount)} (${o.payType})\n  Invoice: *${o.invoiceId}*`
        );
      });
      lines.push('\nSilakan konfirmasi lewat tab *Pesanan* atau ketik */konfirmasi <INVOICE>* di grup ini.');
      return lines.join('\n') + CLOSING;
    },
  },
  {
    id: 'rekap_tempo',
    label: 'Jatuh Tempo & Sisa DP',
    zone: 'admin',
    build: ({ rooms = [], users = [] }) => {
      const today = todayWibIso();
      const uMap = new Map(users.map((u) => [u.email, u]));
      const dueList: string[] = [];
      const dpList: string[] = [];
      rooms.forEach((r) => {
        if (r.status === 'Kosong') return;
        const b = calcBilling(r.number, r.price, r.months, r.deposit, r.status, r.customDiscount, r.customDiscountNote);
        const nm = r.name || uMap.get(r.email)?.name || r.email || 'Penghuni';
        const dLeft = r.due ? diffIsoDays(today, r.due) : null;
        if (r.due && dLeft !== null && dLeft <= 7) {
          const tag = dLeft < 0 ? `Telat ${Math.abs(dLeft)} hari` : dLeft === 0 ? 'HARI INI' : `H-${dLeft}`;
          dueList.push(`• *Kamar ${padRoom(r.number)}* (${nm}) · Jatuh tempo ${fmtDate(r.due, 'Pasti')} (*${tag}*)`);
        }
        if (b.remaining > 0) {
          dpList.push(`• *Kamar ${padRoom(r.number)}* (${nm}) · Sisa *${formatRp(b.remaining)}*`);
        }
      });
      return (
        `⏰ *REKAP JATUH TEMPO (H-7) & SISA DP*\n\n` +
        `*Jatuh Tempo Terdekat:*\n${dueList.length ? dueList.join('\n') : '• Tidak ada kamar jatuh tempo dalam 7 hari ke depan.'}\n\n` +
        `*Piutang / Sisa DP Berjalan:*\n${dpList.length ? dpList.join('\n') : '• Semua kamar aktif sudah lunas.'}` +
        CLOSING
      );
    },
  },
  {
    id: 'rekap_keuangan',
    label: 'Rekap Keuangan & Kas',
    zone: 'admin',
    build: ({ rooms = [], finances = [] }) => {
      const totInc = finances.filter((t) => t.type === 'Pemasukan').reduce((s, t) => s + Number(t.amount || 0), 0);
      const exp = finances.filter((t) => t.type === 'Pengeluaran').reduce((s, t) => s + Number(t.amount || 0), 0);
      const piutang = rooms
        .filter((r) => r.status !== 'Kosong')
        .reduce(
          (s, r) => s + calcBilling(r.number, r.price, r.months, r.deposit, r.status, r.customDiscount, r.customDiscountNote).remaining,
          0
        );
      return (
        `📊 *REKAP KEUANGAN & KAS ${BRAND_SHORT.toUpperCase()}*\n\n` +
        `• Total Pemasukan: *${formatRp(totInc)}*\n` +
        `• Total Pengeluaran: *${formatRp(exp)}*\n` +
        `• Saldo / Laba Bersih: *${formatRp(totInc - exp)}*\n` +
        `• Sisa DP / Piutang Aktif: *${formatRp(piutang)}*\n\n` +
        `Detail Buku Besar lengkap tersedia di tab *Keuangan* panel Admin ${BRAND_SHORT}.` +
        CLOSING
      );
    },
  },
  {
    id: 'servis',
    label: 'Jadwal Servis / Perawatan',
    zone: 'admin',
    build: () =>
      `🛠️ *KOORDINASI SERVIS / PERAWATAN KOST*\n\n` +
      `• Lokasi / Kamar: *[Kamar XX / Area Bersama]*\n` +
      `• Keperluan: *[Cuci AC / Perbaikan kran / Cek Wi-Fi / Bersih kamar kosong]*\n` +
      `• Jadwal & Teknisi: *[Hari, jam & nama teknisi]*\n` +
      `• Estimasi biaya: *[Rp ...]*\n\n` +
      `Mohon bantu pantau saat pengerjaan dan catat biayanya lewat */keluar* atau tab Keuangan ya.` +
      CLOSING,
  },
  {
    id: 'checklist',
    label: 'Checklist Check-in / Checkout',
    zone: 'admin',
    build: () =>
      `🔑 *KOORDINASI CHECK-IN / CHECKOUT PENGHUNI*\n\n` +
      `• Jenis: *[Check-in Baru / Checkout Keluar]*\n` +
      `• Kamar & Penghuni: *Kamar [XX] · Kak [Nama]*\n` +
      `• Jadwal: *[Hari, tanggal & jam]*\n` +
      `• Checklist: Serah terima kunci kamar & gerbang, cek kondisi AC/kasur/lemari/kran, foto meteran/kondisi, serta update data kamar & Grup WA Penghuni.` +
      CLOSING,
  },
];

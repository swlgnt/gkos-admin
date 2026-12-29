import type {
  AppearanceConfig,
  BankAccount,
  DatePrecision,
  FlashPromoConfig,
  MudikTermsConfig,
  OrderStatus,
  PaymentConfig,
  PromoConfig,
  QrisConfig,
  WaCustomCommand,
} from './types';

export const BRAND_FULL = 'Griya Kost Putri';
export const BRAND_SHORT = 'G Kost';
export const DEFAULT_PORTAL_VERCEL = 'https://griyakos.vercel.app';
export const DEFAULT_PORTAL_SID = 'https://s.id/g-kos';
export const DEFAULT_RULES_PDF = 'https://griyakos.vercel.app/tatatertib';
export const DEFAULT_WHATSAPP = '0812-4974-1958';
export const LOCATION_COORDS = {
  lat: -8.0837645,
  lng: 111.9273868,
  label: 'Griya Kost Putri (G Kost), Jl. Teratai, Tanjungsari, Boyolangu, Tulungagung',
};

export const DEFAULT_PROMO: PromoConfig = {
  promoEnabled: true,
  promoLayout: '2-col',
  promoTheme: 'emerald',
  promoFontSize: 'sm',
  promoAlign: 'left',
  promoBgColor: '#ecfdf5',
  promoTextColor: '#064e3b',
  promoBorderColor: '#a7f3d0',
  promoTitle: 'Diskon paket sewa jangka panjang',
  promoSubtitle: 'Lebih hemat untuk pembayaran langsung 3, 6, atau 12 bulan.',
  promoCol1Title: 'Kamar AC (No. 1-7)',
  promoCol1Body:
    '• 3 bulan: Rp2.000.000 (normal Rp2.100.000 · hemat Rp100.000)\n• 6 bulan: Rp3.900.000 (normal Rp4.200.000 · hemat Rp300.000)\n• 12 bulan: Rp7.500.000 (normal Rp8.400.000 · hemat Rp900.000)',
  promoCol2Title: 'Kamar Non-AC (No. 9-16, selain No. 8)',
  promoCol2Body:
    '• 3 bulan: Rp1.300.000 (normal Rp1.350.000 · hemat Rp50.000)\n• 6 bulan: Rp2.500.000 (normal Rp2.700.000 · hemat Rp200.000)\n• 12 bulan: Rp4.800.000 (normal Rp5.400.000 · hemat Rp600.000)',
};

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  uiPalette: 'emerald',
  uiLayout: 'cove',
  uiCardStyle: 'default',
  uiRadius: 'soft',
  uiFontStyle: 'editorial',
};

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  paymentProvider: 'manual_transfer',
  bankName: 'Bank BRI',
  bankCode: '002',
  bankAccountNumber: '',
  bankAccountHolder: '',
  bankAccounts: [],
  bankInfo: '',
  bookingAllowDp: true,
  bookingMinDp: 200000,
  bookingHoldMinutes: 1440,
  tenantSelfPayEnabled: true,
  dokuEnabled: false,
  dokuEnv: 'sandbox',
  paymentGraceDays: 7,
  lateFeeContinuePerDay: 25000,
  lateFeeLeavePerDay: 50000,
};

export interface PhotoItem {
  src: string;
  alt: string;
  caption: string;
}

export const PHOTOS: PhotoItem[] = [
  { src: '/assets/photos/photo-01.jpg', alt: 'Tampak depan gedung Griya Kost Putri dua lantai', caption: 'Tampak depan gedung Griya Kost Putri' },
  { src: '/assets/photos/photo-02.jpg', alt: 'Area parkir motor luas dan teduh', caption: 'Area parkir motor luas dan teduh' },
  { src: '/assets/photos/photo-03.jpg', alt: 'Interior kamar AC Lantai 1 lengkap kasur dan lemari', caption: 'Kamar Lantai 1 · AC lengkap perabot' },
  { src: '/assets/photos/photo-04.jpg', alt: 'Kamar Lantai 2 Non-AC nyaman dan terang', caption: 'Kamar Lantai 2 · Non-AC bersih & terang' },
  { src: '/assets/photos/photo-05.jpg', alt: 'Kamar mandi dalam bersih di setiap kamar', caption: 'Kamar mandi dalam di setiap kamar' },
  { src: '/assets/photos/photo-06.jpg', alt: 'Dapur bersama lengkap kompor dan tempat cuci piring', caption: 'Dapur bersama rapi dan bersih' },
  { src: '/assets/photos/photo-07.jpg', alt: 'Mesin cuci dan area jemuran bersama', caption: 'Fasilitas mesin cuci & jemuran' },
  { src: '/assets/photos/photo-08.jpg', alt: 'Lorong kamar lantai 1 yang terang dan bersih', caption: 'Lorong Lantai 1 yang rapi' },
  { src: '/assets/photos/photo-09.jpg', alt: 'Balkon santai lantai 2 dengan sirkulasi udara sejuk', caption: 'Balkon & sirkulasi udara Lantai 2' },
  { src: '/assets/photos/photo-10.jpg', alt: 'Area rooftop untuk menjemur pakaian', caption: 'Rooftop jemuran lantai atas' },
  { src: '/assets/photos/photo-11.jpg', alt: 'Pagar gerbang aman dengan akses khusus penghuni', caption: 'Lingkungan aman khusus putri' },
];

export function getHouseRules(cfg?: {
  paymentGraceDays?: number;
  lateFeeContinuePerDay?: number;
  lateFeeLeavePerDay?: number;
}): { title: string; body: string }[] {
  const grace = Math.max(1, Math.min(30, Number(cfg?.paymentGraceDays ?? 7) || 7));
  const cont = Math.max(0, Math.round(Number(cfg?.lateFeeContinuePerDay ?? 25000)));
  const leave = Math.max(0, Math.round(Number(cfg?.lateFeeLeavePerDay ?? 50000)));
  return [
    {
      title: 'Pembayaran Tepat Waktu & Denda Keterlambatan',
      body: `Pembayaran sewa dilakukan tepat waktu sesuai kesepakatan tanggal keluar-masuk Griya Kost Putri, atau paling lambat ${grace} hari setelah habis masa sewa (masa tenggang khusus lanjut sewa). Jika lanjut sewa, keterlambatan mulai hari ke-${grace + 1} dikenakan denda ${formatRp(cont)}/hari dan hari pertama bulan berjalan tetap melanjutkan tanggal habis bulan sebelumnya (tidak mengikuti tanggal bayar). Jika berencana berhenti/keluar, biaya harian overstay ${formatRp(leave)}/hari dihitung mulai hari ke-1 masa tenggang hingga tanggal keluar.`,
    },
    {
      title: 'Khusus 1 Orang per Kamar',
      body: 'Setiap kamar khusus dihuni 1 orang tetap. Menginapkan tamu (khusus putri/keluarga perempuan) wajib izin pengelola terlebih dahulu.',
    },
    {
      title: 'Aturan Bertamu & Lawan Jenis',
      body: 'Tamu lawan jenis hanya diperbolehkan di area ruang tamu/teras depan (dilarang masuk ke area kamar) dan maksimal hingga pukul 21.00 WIB.',
    },
    {
      title: 'Ketertiban, Kebersihan & Keamanan',
      body: 'Menjaga kebersihan kamar serta fasilitas bersama (dapur, mesin cuci, jemuran), mengunci gerbang saat keluar/masuk, dan menjaga ketenangan lingkungan.',
    },
    {
      title: 'Konfirmasi Perpanjangan / Keluar',
      body: 'Mohon konfirmasi rencana perpanjangan paket atau rencana keluar minimal H-7 sebelum masa sewa berakhir agar kamar dapat didata dengan baik.',
    },
  ];
}

const moneyFmt = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dayFmt = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const monthFmt = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFmt = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});

export function formatRp(n: number | string | null | undefined): string {
  return moneyFmt.format(Math.round(Number(n) || 0));
}

export const HOUSE_RULES: { title: string; body: string }[] = getHouseRules();

/** Symbol "±" (Sekitar) applies only while a room is still booked (Dipesan); occupied or empty rooms always use exact dates (Pasti). */
export function resolveDatePrecision(status?: string | null): DatePrecision {
  return status === 'Dipesan' ? 'Sekitar' : 'Pasti';
}

export function fmtDate(s?: string | null, precision?: DatePrecision | string): string {
  if (!s) return '-';
  const monthOnly = s.length === 7;
  const date = new Date((monthOnly ? `${s}-01` : s.slice(0, 10)) + 'T12:00:00Z');
  if (Number.isNaN(date.getTime())) return s;
  return (precision === 'Sekitar' ? '± ' : '') + (monthOnly ? monthFmt : dayFmt).format(date);
}

export function fmtLogin(iso?: string | null): string {
  if (!iso) return 'Belum pernah masuk';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${dateTimeFmt.format(d)} WIB`;
}

export function formatWibDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : `${dateTimeFmt.format(d)} WIB`;
}

export function resolveQrisLinkTtlHours(raw?: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return 2;
  return Math.max(1, Math.min(72, n));
}

export function todayWibIso(): string {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  return now.toISOString().slice(0, 10);
}

export function nowWibDatetimeLocal(): string {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  return now.toISOString().slice(0, 16);
}

export function fmtWibShort(dtStr?: string | null): string {
  const s = String(dtStr || '').trim();
  if (!s) return '-';
  const parts = s.split('T');
  const isoDate = parts[0] || '';
  const hm = (parts[1] || '00:00').slice(0, 5);
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return s;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${hm} WIB`;
}

export function addDaysIso(isoDate: string, days: number): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.slice(0, 10))) return '';
  const ms = Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`) + days * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function addMonthsIso(isoDate: string, months: number): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.slice(0, 10))) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);
  return new Date(Date.UTC(targetYear, targetMonth, clampedDay)).toISOString().slice(0, 10);
}

export function diffIsoDays(fromIso: string, toIso: string): number | null {
  const a = String(fromIso || '').slice(0, 10);
  const b = String(toIso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(b)) return null;
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function normalizeWaPhone(raw?: string | null): string {
  let d = String(raw || '').replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return d;
}

export function waUrl(message: string, adminPhone = DEFAULT_WHATSAPP): string {
  const target = normalizeWaPhone(adminPhone) || '6281249741958';
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function waToNumberUrl(phone: string, message: string): string {
  const target = normalizeWaPhone(phone);
  if (!target) return waUrl(message);
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function getPortalLinksText(portalVercelUrl = DEFAULT_PORTAL_VERCEL): string {
  const v = String(portalVercelUrl || DEFAULT_PORTAL_VERCEL).replace(/\/+$/, '');
  return `${v} atau ${DEFAULT_PORTAL_SID}`;
}

export function roomTypeDesc(roomNumber: number): string {
  if (roomNumber <= 7) return 'Lantai 1 · AC · Kamar mandi dalam';
  if (roomNumber === 8) return 'Lantai 2 · Non-AC · Ruangan lebih luas';
  return 'Lantai 2 · Non-AC · Kamar mandi dalam';
}

export function roomShortDesc(roomNumber: number): string {
  if (roomNumber <= 7) return 'Lantai 1 · AC';
  if (roomNumber === 8) return 'Lantai 2 · Non-AC · Lebih luas';
  return 'Lantai 2 · Non-AC';
}

export function orderPurposeLabel(purpose: string): string {
  switch (String(purpose || '').toUpperCase()) {
    case 'BOOKING_BARU':
      return 'Pesan kamar baru';
    case 'PELUNASAN':
      return 'Pelunasan tagihan';
    case 'PERPANJANGAN':
      return 'Perpanjangan sewa';
    case 'DEPOSIT_SEWA':
      return 'Setor deposit sewa';
    default:
      return String(purpose || '-');
  }
}

export function orderStatusLabel(status: OrderStatus | string): string {
  switch (status) {
    case 'WAITING_TRANSFER':
      return 'Menunggu transfer';
    case 'WAITING_VERIFICATION':
      return 'Perlu verifikasi bukti';
    case 'PAID':
      return 'Lunas / Dikonfirmasi';
    case 'EXPIRED':
      return 'Kedaluwarsa';
    case 'CANCELLED':
      return 'Dibatalkan';
    default:
      return String(status || '-');
  }
}

export function formatHoldLabel(mins: number): string {
  const m = Math.max(15, Number(mins) || 1440);
  if (m % 60 === 0) return `${m / 60} jam`;
  return `${m} menit`;
}

export function formatBankInfo(accounts: unknown[]): string {
  return accounts.flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const account = item as Partial<BankAccount>;
    const [name, code, number, holder] = [account.bankName, account.bankCode, account.accountNumber, account.accountHolder]
      .map(value => String(value ?? '').replace(/\s+/g, ' ').trim());
    if (!name || !number || !holder) return [];
    return [`• ${name}${code ? ` (Kode ${code})` : ''}: ${number} a.n. ${holder}`];
  }).join('\n');
}

export function getBankAccountsList(cfg?: Partial<PaymentConfig> | null): BankAccount[] {
  if (cfg && Array.isArray(cfg.bankAccounts) && cfg.bankAccounts.length) {
    return cfg.bankAccounts;
  }
  return [
    {
      bankName: cfg?.bankName || DEFAULT_PAYMENT_CONFIG.bankName,
      bankCode: cfg?.bankCode || DEFAULT_PAYMENT_CONFIG.bankCode,
      accountNumber: cfg?.bankAccountNumber || DEFAULT_PAYMENT_CONFIG.bankAccountNumber,
      accountHolder: cfg?.bankAccountHolder || DEFAULT_PAYMENT_CONFIG.bankAccountHolder,
    },
  ];
}

export const DEFAULT_FLASH_PROMO: FlashPromoConfig = {
  enabled: false,
  mode: 'both',
  imageUrl: '',
  badge: 'PROMO SPESIAL',
  title: 'Promo Sewa Kamar Griya Kost Putri',
  body: 'Nikmati potongan harga sewa khusus bulan ini. Cek kamar kosong sekarang sebelum kehabisan!',
  ctaLabel: 'Lihat Kamar Tersedia',
  ctaHref: '#directory',
  bgColor: '#0d4a38',
  textColor: '#ffffff',
  startAt: '',
  endAt: '',
  frequency: 'session',
  autoCloseSec: 0,
};

export const DEFAULT_QRIS_CONFIG: QrisConfig = {
  enabled: false,
  staticPayload: '',
  merchantName: 'Griya Kost Putri (G Kost)',
  note: 'Scan menggunakan DANA, m-Banking, GoPay, OVO, atau ShopeePay. Nominal otomatis terisi sesuai tagihan, lalu unggah screenshot bukti bayar.',
  includeInPdf: true,
  includeInWa: true,
  linkTtlHours: 2,
};

export const DEFAULT_MUDIK_TERMS: MudikTermsConfig = {
  enabled: true,
  title: 'Syarat & Ketentuan Mudik / Liburan',
  content: [
    '1. Pemberitahuan kepada Pengelola: Penghuni yang akan mudik, pulang kampung, atau bepergian dalam jangka waktu lama wajib memberitahu pengelola tanggal keberangkatan dan perkiraan tanggal kembali.',
    '2. Pemeriksaan Keamanan Kamar: Sebelum meninggalkan kamar, pastikan AC, lampu, kipas angin, dan seluruh perangkat elektronik telah dimatikan serta colokan listrik dicabut. Pastikan keran air tertutup rapat, jendela tertutup, dan pintu kamar terkunci dengan baik.',
    '3. Barang Berharga & Kebersihan: Bawa atau amankan barang berharga pribadi (laptop, perhiasan, dokumen penting, uang tunai). Kosongkan sampah makanan dari kamar agar tidak menimbulkan bau atau mengundang hama.',
    '4. Ketentuan Sepeda Motor: Penghuni diupayakan untuk tidak meninggalkan sepeda motor di area kos selama mudik atau liburan panjang. Apabila terpaksa harus meninggalkan sepeda motor di kos, penghuni wajib melapor kepada pengelola terlebih dahulu dan akan diberikan pinjaman pengaman tambahan berupa kunci rem cakram yang wajib dipasang bersama kunci stang/ganda serta dikembalikan kepada pengelola saat penghuni kembali ke kos.',
    '5. Kewajiban Sewa & Keamanan Gerbang: Masa sewa dan kewajiban pembayaran tetap berjalan sesuai jadwal/jatuh tempo selama kamar masih ditempati. Pastikan gerbang selalu dikunci kembali saat keluar menuju perjalanan.',
  ].join('\n\n'),
};

export const DEFAULT_WA_BUILTIN_COMMANDS: WaCustomCommand[] = [
  // Umum (semua zona)
  {
    id: 'builtin-bantuan',
    command: '/bantuan',
    description: 'Tampilkan daftar perintah Bot WA otomatis sesuai zona pengirim',
    zone: 'all',
    reply: '{{pembuka}}\n\n📋 *Menu Perintah Bot WA {{nama_kos}}*\n\n{{daftar_perintah}}\n\n🌐 Portal penghuni: {{link_portal}}\n\n{{penutup}}',
    showInHelp: false,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-rekening',
    command: '/rekening',
    description: 'Nomor rekening resmi pembayaran',
    zone: 'all',
    reply: '{{pembuka}}\n\n🏦 *Rekening Resmi {{nama_kos}}*\n\n{{rekening}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-tatatertib',
    command: '/tatatertib',
    description: 'Ringkasan tata tertib & tautan PDF lengkap',
    zone: 'all',
    reply:
      '{{pembuka}}\n\n📜 *Tata Tertib {{nama_kos}}*\n\n' +
      '1. *Pembayaran Tepat Waktu:* Sesuai kesepakatan tanggal masuk atau maksimal {{batas_bayar_hari}} (masa tenggang khusus lanjut sewa). Lanjut sewa lewat hari ke-{{hari_mulai_denda}} dikenakan denda {{tarif_denda_lanjut}}/hari dan awal bulan berjalan tetap melanjutkan tanggal habis bulan sebelumnya (tidak mengikuti tanggal bayar). Jika berhenti/keluar, biaya overstay {{tarif_denda_berhenti}}/hari dihitung mulai hari ke-1 tenggang sampai keluar.\n' +
      '2. *Gerbang & Keamanan:* Selalu kunci gerbang saat keluar/masuk (*pukul 21.00 WIB wajib dikunci*).\n' +
      '3. *1 Kamar 1 Penghuni:* Khusus putri; menginapkan tamu wajib izin pengelola.\n' +
      '4. *Tamu Lawan Jenis:* Hanya di ruang tamu/teras depan maksimal pukul 21.00 WIB.\n' +
      '5. *Kebersihan & Ketenangan:* Jaga kebersihan kamar & fasilitas bersama.\n\n' +
      '📄 PDF Tata Tertib Lengkap:\n{{tatatertib_pdf}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'cmd-mudik',
    command: '/mudik',
    description: 'Syarat & ketentuan meninggalkan kos saat mudik/liburan',
    zone: 'all',
    reply: '{{pembuka}}\n\n*{{judul_mudik}}*\n\n{{syarat_mudik}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-denda',
    command: '/denda',
    description: 'Info aturan denda & cek denda keterlambatan (/denda [no])',
    zone: 'all',
    reply:
      '{{pembuka}}\n\n⏰ *Info Denda Keterlambatan {{nama_kos}}*\n' +
      '• Masa tenggang gratis (khusus lanjut sewa): *{{batas_bayar_hari}}* setelah tanggal habis masa sewa.\n' +
      '• Lanjut sewa (mulai hari ke-{{hari_mulai_denda}}): denda *{{tarif_denda_lanjut}}/hari*; awal sewa bulan berjalan tetap melanjutkan tanggal habis bulan sebelumnya (tidak mengikuti tanggal bayar).\n' +
      '• Rencana berhenti / keluar (mulai hari ke-1 tenggang): biaya harian overstay *{{tarif_denda_berhenti}}/hari* dihitung sejak hari pertama tenggang sampai tanggal keluar.\n\n' +
      '{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-mgm',
    command: '/mgm',
    description: 'Info program Member Get Member & bonus ajak teman',
    zone: 'all',
    reply:
      '{{pembuka}}\n\n🎁 *Program Member Get Member (Ajak Teman)*\n' +
      'Ajak teman putri mendaftar kamar di *{{nama_kos}}* lewat {{link_portal}} dan minta masukkan nomor WA aktif Kakak di kolom *Member Get Member*.\n' +
      'Reward saat ini: *{{mgm_reward}}* (bisa pilih potongan sewa bulan depan atau token listrik PLN).\n\n' +
      '{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-qris',
    command: '/qris',
    description: 'Info pembayaran via QRIS DANA (nominal otomatis)',
    zone: 'all',
    reply:
      '{{pembuka}}\n\n📲 *Pembayaran QRIS DANA {{nama_kos}}*\n' +
      '• Merchant: *{{qris_merchant}}*\n' +
      '• Bisa discan dari DANA, BCA, BRI, Mandiri, GoPay, OVO, dan ShopeePay dengan nominal otomatis sesuai tagihan.\n' +
      '• {{data_live}}\n\n' +
      '🌐 Portal penghuni: {{link_portal}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-promo',
    command: '/promo',
    description: 'Info diskon paket 3/6/12 bulan & promo sale aktif',
    zone: 'all',
    reply:
      '{{pembuka}}\n\n🎉 *Info Promo {{nama_kos}}*\n\n' +
      '{{promo_paket}}\n\n' +
      '🔥 *Promo Sale Khusus Aktif:*\n{{promo_sale_aktif}}\n\n' +
      '🌐 Cek kamar kosong: {{link_portal}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  // Penghuni (terdaftar)
  {
    id: 'builtin-infokamar',
    command: '/infokamar',
    description: 'Cek lama menempati & sisa hari sewa',
    zone: 'tenant',
    reply:
      '{{pembuka}}\n\n🏠 *Kamar {{nomor_kamar}}* ({{status_kamar}}) · {{nama}}\n' +
      '• No. HP: {{no_hp}}\n' +
      '• Email: {{email}}\n' +
      '• Masuk: {{tgl_masuk}} ({{lama_tinggal}})\n' +
      '• Selesai: {{tgl_selesai}} ({{sisa_hari}})\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-invoice',
    command: '/invoice',
    description: 'Ringkasan & tautan cetak Invoice PDF',
    zone: 'tenant',
    reply:
      '{{pembuka}}\n\n🧾 *Ringkasan Invoice / Tagihan · Kamar {{nomor_kamar}}*\n' +
      '• Penghuni: {{nama}}\n' +
      '• Periode: {{tgl_masuk}} s/d {{tgl_selesai}}\n' +
      '• Total: *{{total_tagihan}}*\n' +
      '• Dibayar: {{sudah_dibayar}}\n' +
      '• Sisa: *{{sisa_tagihan}}*\n\n' +
      '📄 Tautan Dokumen PDF:\n{{link_pdf}}\n\n' +
      '🌐 Portal: {{link_portal}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-kuitansi',
    command: '/kuitansi',
    description: 'Ringkasan & tautan cetak Kuitansi PDF',
    zone: 'tenant',
    reply:
      '{{pembuka}}\n\n🧾 *Kuitansi Pembayaran · Kamar {{nomor_kamar}}*\n' +
      '• Penghuni: {{nama}}\n' +
      '• Periode: {{tgl_masuk}} s/d {{tgl_selesai}}\n' +
      '• Total: *{{total_tagihan}}*\n' +
      '• Dibayar: {{sudah_dibayar}}\n' +
      '• Sisa: *{{sisa_tagihan}}*\n\n' +
      '📄 Tautan Dokumen PDF:\n{{link_pdf}}\n\n' +
      '🌐 Portal: {{link_portal}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-tagihan',
    command: '/tagihan',
    description: 'Cek status kamar, tagihan & sisa bayar',
    zone: 'tenant',
    reply:
      '{{pembuka}}\n\n🧾 *Ringkasan Tagihan · Kamar {{nomor_kamar}}*\n' +
      '• Penghuni: {{nama}}\n' +
      '• Periode: {{tgl_masuk}} s/d {{tgl_selesai}}\n' +
      '• Total: *{{total_tagihan}}*\n' +
      '• Dibayar: {{sudah_dibayar}}\n' +
      '• Sisa: *{{sisa_tagihan}}*\n\n' +
      '📄 Tautan Dokumen PDF:\n{{link_pdf}}\n\n' +
      '🌐 Portal: {{link_portal}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  // Admin (data live)
  {
    id: 'builtin-kamar',
    command: '/kamar',
    description: 'Ringkasan seluruh kamar (Admin) / tagihan pribadi (Penghuni)',
    zone: 'admin',
    reply: '{{pembuka}}\n\n{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-kosong',
    command: '/kosong',
    description: 'Daftar kamar kosong & tarif',
    zone: 'admin',
    reply: '{{pembuka}}\n\n{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-pesanan',
    command: '/pesanan',
    description: 'Daftar pesanan aktif & bukti transfer',
    zone: 'admin',
    reply: '{{pembuka}}\n\n{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-jatuhtempo',
    command: '/jatuhtempo',
    description: 'Daftar kamar belum lunas / jatuh tempo',
    zone: 'admin',
    reply: '{{pembuka}}\n\n{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-keuangan',
    command: '/keuangan',
    description: 'Rekap kas, pemasukan & pengeluaran',
    zone: 'admin',
    reply: '{{pembuka}}\n\n{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-konfirmasi',
    command: '/konfirmasi',
    description: 'Konfirmasi pembayaran (/konfirmasi <INVOICE>)',
    zone: 'admin',
    reply: '{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-batal',
    command: '/batal',
    description: 'Batalkan hold pesanan (/batal <INVOICE>)',
    zone: 'admin',
    reply: '{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-masuk',
    command: '/masuk',
    description: 'Catat pemasukan (/masuk <nominal> <kategori> [catatan])',
    zone: 'admin',
    reply: '{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-keluar',
    command: '/keluar',
    description: 'Catat pengeluaran (/keluar <nominal> <kategori> [catatan])',
    zone: 'admin',
    reply: '{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
  {
    id: 'builtin-pengguna',
    command: '/pengguna',
    description: 'Rekap akun penghuni, WA-only & akses pasca keluar',
    zone: 'admin',
    reply: '{{pembuka}}\n\n{{data_live}}\n\n{{penutup}}',
    showInHelp: true,
    enabled: true,
    builtIn: true,
  },
];

export const DEFAULT_WA_CUSTOM_COMMANDS: WaCustomCommand[] = DEFAULT_WA_BUILTIN_COMMANDS;

/**
 * Merges saved admin overrides & custom commands with all built-in WA bot commands
 * so every existing command is always visible and editable from Settings.
 */
export function mergeWaCommandsWithBuiltins(saved?: WaCustomCommand[] | null): WaCustomCommand[] {
  const safeSaved = Array.isArray(saved) ? saved : [];
  const byCmd = new Map<string, WaCustomCommand>();
  for (const item of safeSaved) {
    if (!item || typeof item !== 'object') continue;
    const raw = String(item.command || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!raw) continue;
    const cmd = raw.startsWith('/') ? raw : `/${raw}`;
    byCmd.set(cmd, { ...item, command: cmd });
  }

  const out: WaCustomCommand[] = DEFAULT_WA_BUILTIN_COMMANDS.map((def) => {
    const ov = byCmd.get(def.command);
    if (!ov) return { ...def };
    byCmd.delete(def.command);
    return {
      ...def,
      ...ov,
      id: def.id,
      command: def.command,
      zone: def.zone,
      builtIn: true,
      reply: ov.reply?.trim() ? ov.reply : def.reply,
    };
  });

  for (const extra of byCmd.values()) {
    out.push({ ...extra, builtIn: false });
  }
  return out;
}

/**
 * Converts a Google Drive share link to a direct display image URL
 * suitable for <img> tags across desktop and mobile browsers.
 */
export function extractDriveImageUrl(rawUrl?: string | null): string {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const mFile = s.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (mFile?.[1]) return `https://lh3.googleusercontent.com/d/${mFile[1]}`;
  const mOpen = s.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([A-Za-z0-9_-]+)/i);
  if (mOpen?.[1]) return `https://lh3.googleusercontent.com/d/${mOpen[1]}`;
  return s;
}

export function padRoom(n: number | string): string {
  return String(Number(n) || 0).padStart(2, '0');
}

export function getExternalMapUrl(): string {
  const { lat, lng, label } = LOCATION_COORDS;
  if (typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent)) {
    return `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(label)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

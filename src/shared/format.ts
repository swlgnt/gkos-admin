import type { AppearanceConfig, BankAccount, DatePrecision, OrderStatus, PaymentConfig, PromoConfig } from './types';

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

export const HOUSE_RULES: { title: string; body: string }[] = [
  {
    title: 'Pembayaran Tepat Waktu',
    body: 'Pembayaran sewa dilakukan tepat waktu sesuai kesepakatan tanggal keluar-masuk Griya Kost Putri, atau paling lambat 7 hari setelah mulai menempati kamar.',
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
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return dt.toISOString().slice(0, 10);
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

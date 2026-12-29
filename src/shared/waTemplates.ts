import {
  calcBilling,
  calcLateFee,
  computeRoomDocState,
  DEFAULT_LATE_FEE_CONTINUE,
  DEFAULT_LATE_FEE_LEAVE,
  formatMgmRewardText,
} from './billing';
import {
  addDaysIso,
  addMonthsIso,
  BRAND_FULL,
  BRAND_SHORT,
  DEFAULT_MUDIK_TERMS,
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
  resolveDatePrecision,
  resolveQrisLinkTtlHours,
  todayWibIso,
} from './format';
import { doesRoomBelongToUser, evaluatePostCheckoutWindow, isPlaceholderTenantEmail } from './tenantSync';
import type {
  AdminSettings,
  FinanceRecord,
  LateFeeSummary,
  MgmClaim,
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
  const qrisNote = cfg?.qris?.enabled && cfg?.qris?.staticPayload ? ` atau QRIS resmi ${cfg.qris.merchantName || BRAND_SHORT}` : '';
  return `⚠️ *Perhatian:* Pembayaran resmi ${BRAND_FULL} (${BRAND_SHORT}) hanya melalui rekening ${names}${qrisNote}. Transfer ke luar tujuan resmi tersebut dipastikan penipuan dan berada di luar tanggung jawab pengelola.`;
}

export const WA_BOT_HINT_LINE = '_(Bot WA ini hanya membalas pesan sesuai perintah. Ketik */bantuan* lalu kirim.)_';

/**
 * Ensures every outgoing WA Bot message ends with the standard admin response link
 * and bot command hint at the very bottom, strictly without duplicating either line.
 */
export function appendWaBotFooter(message: string, adminWhatsapp?: string): string {
  const body = String(message || '').trimEnd();
  if (!body) return body;
  const adminPhoneNorm = normalizeWaPhone(adminWhatsapp || DEFAULT_WHATSAPP) || '6281249741958';
  const adminLink = `https://wa.me/${adminPhoneNorm}`;
  const lower = body.toLowerCase();

  const hasAdminLink = lower.includes(`wa.me/${adminPhoneNorm}`);
  const hasBotHint = lower.includes('bot wa ini hanya membalas pesan sesuai perintah');

  const lines: string[] = [];
  if (!hasAdminLink) {
    lines.push(`Respon pesan ke Admin: ${adminLink}`);
  }
  if (!hasBotHint) {
    lines.push(WA_BOT_HINT_LINE);
  }
  if (!lines.length) return body;
  return `${body}\n\n${lines.join('\n')}`;
}

export function buildAdminTenantWaMessage(
  r: RoomRecord,
  tenantName: string,
  mode: 'invoice' | 'receipt' | 'renewal' | 'auto',
  settings?: AdminSettings | null,
  customNote = '',
  renewalMonthsOverride?: number,
  includeDocLink = true,
  includeQris = false,
  lateFee?: LateFeeSummary | null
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
  const banks = buildBankListWaText(settings);
  const fraud = buildAntiFraudWaNote(settings);
  const noteBlock = customNote.trim() ? `\n\nCatatan pengelola: ${customNote.trim()}` : '';
  const lateAmt = effMode !== 'receipt' ? Math.max(0, Math.round(Number(lateFee?.amount) || 0)) : 0;
  const overstayOnly = Boolean(effMode !== 'receipt' && lateFee?.isOverstayOnly && lateAmt > 0);
  const ttlHours = resolveQrisLinkTtlHours(settings?.qris?.linkTtlHours);
  const pStartScope = effMode === 'renewal' ? ds.renewalStart : r.start;
  const pEndScope = effMode === 'renewal' ? ds.renewalEnd : r.end;
  const scopeLabel = overstayOnly
    ? 'Biaya Overstay / Denda'
    : effMode === 'renewal'
      ? 'Perpanjangan Sewa'
      : ds.billing.paid > 0
        ? 'Pelunasan Sewa'
        : 'Tagihan Sewa';
  const scopeAmt = overstayOnly
    ? lateAmt
    : (effMode === 'renewal' ? ds.renewalBilling.netTotal : ds.billing.remaining) + lateAmt;
  const pdfBlock = includeDocLink
    ? `\n\n📄 *Buka / Simpan PDF Dokumen Resmi (berlaku ${effMode === 'receipt' ? Math.max(24, ttlHours) : ttlHours} jam):*\n[Tautan cetak PDF resmi disisipkan otomatis oleh Bot]`
    : '';
  const qrisBlock =
    includeQris && effMode !== 'receipt' && settings?.qris?.enabled && settings?.qris?.staticPayload
      ? `\n\n📲 *QRIS DANA (${settings.qris.merchantName || BRAND_SHORT}):* Khusus untuk *${scopeLabel} Kamar ${padRoom(r.number)}* (Periode ${fmtDate(pStartScope)} s/d ${fmtDate(pEndScope)} · Nominal *${formatRp(scopeAmt)}*). Tautan berlaku *${ttlHours} jam* dan tidak berlaku untuk tagihan/bulan lain.`
      : '';

  let body = '';
  if (overstayOnly) {
    body =
      `${sapa} 😊\n\n` +
      `Mengingatkan rincian *Biaya Overstay / Denda Keterlambatan* di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
      `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
      `• Tgl habis masa sewa: ${fmtDate(r.end, 'Pasti')}\n` +
      `• ${lateFee?.label || 'Biaya Overstay'}: *${formatRp(lateAmt)}*\n` +
      `• *Total yang harus dibayar: ${formatRp(lateAmt)}*` +
      pdfBlock +
      qrisBlock +
      `\n\nRekening resmi transfer:\n${banks}${noteBlock}\n\n${fraud}\n\n` +
      `Setelah transfer, mohon kirim bukti bayar ke WA Admin di bawah atau unggah lewat menu *Kamar saya* di ${portal} ya Kak.\n\nTerimakasih 🙏 😊`;
  } else if (effMode === 'receipt' || (effMode === 'renewal' && r.willLeave)) {
    body =
      `${sapa} 😊\n\n` +
      `Pembayaran sewa kamar Kakak di *${BRAND_FULL} (${BRAND_SHORT})* sudah kami terima dan berstatus *LUNAS*:\n` +
      `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
      `• Periode sewa: ${fmtDate(r.start, resolveDatePrecision(r.status))} s/d ${fmtDate(r.end, resolveDatePrecision(r.status))} (${r.months} bulan)\n` +
      (ds.billing.customDiscount > 0
        ? `• Diskon khusus: -${formatRp(ds.billing.customDiscount)}${ds.billing.customDiscountNote ? ` (${ds.billing.customDiscountNote})` : ''}\n`
        : '') +
      `• Total dibayar: *${formatRp(ds.billing.paid)}* (LUNAS)` +
      noteBlock +
      pdfBlock +
      `\n\nKuitansi resmi juga dapat diakses kapan saja di menu *Kamar saya* (${portal}). Semoga betah dan nyaman tinggal di ${BRAND_SHORT} ya Kak.\n\nTerimakasih 🙏 😊`;
  } else if (effMode === 'renewal') {
    const renM = renewalMonthsOverride || ds.renewalMonths;
    const rb = ds.renewalBilling;
    const totalWithLate = rb.netTotal + lateAmt;
    body =
      `${sapa} 😊\n\n` +
      `Mengingatkan jadwal *perpanjangan sewa periode berikutnya* di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
      `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
      `• Periode berikutnya: *${fmtDate(ds.renewalStart, 'Pasti')} s/d ${fmtDate(ds.renewalEnd, 'Pasti')}* (${renM} bulan)\n` +
      `• Total tagihan sewa: *${formatRp(rb.netTotal)}*\n` +
      (lateAmt > 0 ? `• ${lateFee?.label || 'Denda keterlambatan'}: *+${formatRp(lateAmt)}*\n• *Total yang harus dibayar: ${formatRp(totalWithLate)}*\n` : '') +
      (ds.maxPayDate ? `• Batas bayar maks (+${grace} hr): *${fmtDate(ds.maxPayDate, 'Pasti')}*` : '') +
      pdfBlock +
      qrisBlock +
      `\n\nRekening resmi transfer:\n${banks}${noteBlock}\n\n${fraud}\n\n` +
      `Setelah transfer, mohon kirim bukti bayar ke WA Admin di bawah atau unggah lewat menu *Kamar saya* di ${portal} ya Kak. Jika ada perubahan paket sewa atau rencana keluar, silakan kabari kami terlebih dahulu.\n\nTerimakasih 🙏 😊`;
  } else {
    const totalWithLate = ds.billing.remaining + lateAmt;
    body =
      `${sapa} 😊\n\n` +
      `Mengingatkan rincian *Tagihan / Pelunasan Sewa* Anda di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
      `• Kamar: *Kamar ${padRoom(r.number)}*\n` +
      `• Periode: ${fmtDate(r.start, resolveDatePrecision(r.status))} s/d ${fmtDate(r.end, resolveDatePrecision(r.status))} (${r.months} bulan)\n` +
      `• Total sewa: ${formatRp(ds.billing.netTotal)}\n` +
      `• Sudah dibayar: ${formatRp(ds.billing.paid)}\n` +
      (lateAmt > 0 ? `• ${lateFee?.label || 'Denda keterlambatan'}: *+${formatRp(lateAmt)}*\n` : '') +
      `• *${lateAmt > 0 ? 'Total sisa + denda' : 'Sisa tagihan'}: ${formatRp(totalWithLate)}*\n` +
      (ds.maxPayDate ? `• Batas bayar maks (+${grace} hr): *${fmtDate(ds.maxPayDate, 'Pasti')}*` : '') +
      pdfBlock +
      qrisBlock +
      `\n\nRekening resmi transfer:\n${banks}${noteBlock}\n\n${fraud}\n\n` +
      `Setelah transfer, mohon kirim bukti bayar ke WA Admin di bawah atau unggah lewat menu *Kamar saya* di ${portal} ya Kak.\n\nTerimakasih 🙏 😊`;
  }

  return appendWaBotFooter(body, settings?.whatsapp);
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
  const lateFee = Number(terms.lateFeePerDay ?? 25000);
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

export function buildMgmRewardWaMessage(claim: MgmClaim, settings?: AdminSettings | null): string {
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const name = claim.referrerName ? `Kak ${claim.referrerName}` : 'Kak';
  const rewardTxt = formatRp(claim.rewardAmount || 0);
  if (claim.rewardChoice === 'electricity_token' && claim.tokenCode) {
    return appendWaBotFooter(
      `Halo ${name} 😊\n\n` +
        `🎁 *BONUS MEMBER GET MEMBER · TOKEN LISTRIK PLN*\n` +
        `Terima kasih sudah merekomendasikan teman untuk tinggal di *${BRAND_FULL} (${BRAND_SHORT})* (Kamar ${padRoom(claim.newRoom)}).\n\n` +
        `Berikut token listrik PLN senilai *${rewardTxt}* untuk Kamar *${padRoom(claim.referrerRoom)}*:\n` +
        (claim.meterNumber ? `• No. Meter / ID Pel: *${claim.meterNumber}*\n` : '') +
        `• Kode Token Listrik: *${claim.tokenCode}*\n\n` +
        `Kode token ini juga tersimpan di menu *Kamar saya* (${portal}). Semoga bermanfaat ya Kak.\n\nTerimakasih 🙏 😊`,
      settings?.whatsapp
    );
  }
  return appendWaBotFooter(
    `Halo ${name} 😊\n\n` +
      `🎁 *BONUS MEMBER GET MEMBER · POTONGAN SEWA BULAN DEPAN*\n` +
      `Terima kasih sudah merekomendasikan teman untuk tinggal di *${BRAND_FULL} (${BRAND_SHORT})* (Kamar ${padRoom(claim.newRoom)}).\n\n` +
      `Potongan sewa sebesar *${rewardTxt}* untuk Kamar *${padRoom(claim.referrerRoom)}* sudah aktif dan akan *otomatis mengurangi tagihan perpanjangan bulan depan*.\n\n` +
      `Status bonus dapat dipantau di menu *Kamar saya* (${portal}).\n\nTerimakasih 🙏 😊`,
    settings?.whatsapp
  );
}

export function buildOrderWaReminderMessage(
  o: OrderRecord,
  settings?: AdminSettings | null,
  includeQris = false
): string {
  const sapa = o.name ? `Halo Kak ${o.name}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const banks = buildBankListWaText(settings);
  if (o.status === 'WAITING_VERIFICATION') {
    return appendWaBotFooter(
      `${sapa} 😊\n\n` +
        `Bukti transfer pesanan *Kamar ${padRoom(o.room)}* (${o.invoiceId}) sebesar *${formatRp(o.payAmount)}* sudah kami terima dan sedang kami cek mutasi rekeningnya.\n\n` +
        `Status terbaru dapat dipantau di ${portal}.\n\nTerimakasih 🙏 😊`,
      settings?.whatsapp
    );
  }
  const qrisBlock =
    includeQris && settings?.qris?.enabled && settings?.qris?.staticPayload
      ? `\n\n📲 *QRIS DANA (${settings.qris.merchantName || BRAND_SHORT}):* Gambar QRIS dengan nominal otomatis dilampirkan bersama pesan ini.`
      : '';
  return appendWaBotFooter(
    `${sapa} 😊\n\n` +
      `Mengingatkan pesanan *Kamar ${padRoom(o.room)}* di *${BRAND_FULL} (${BRAND_SHORT})*:\n` +
      `• Kode Invoice: *${o.invoiceId}*\n` +
      `• Skema: ${o.payType} (${o.months} bulan)\n` +
      `• Nominal transfer: *${formatRp(o.payAmount)}*` +
      qrisBlock +
      `\n\nRekening resmi:\n${banks}\n\n` +
      `Mohon unggah bukti bayar di ${portal} atau kirim ke WA Admin di bawah sebelum batas waktu hold berakhir ya Kak.\n\nTerimakasih 🙏 😊`,
    settings?.whatsapp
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
  mgmClaims?: MgmClaim[];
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
    build: ({ settings }) => {
      const grace = Math.max(1, Math.min(30, Number(settings?.paymentGraceDays ?? 7) || 7));
      const cont = Math.max(0, Math.round(Number(settings?.lateFeeContinuePerDay ?? 25000)));
      const leave = Math.max(0, Math.round(Number(settings?.lateFeeLeavePerDay ?? 50000)));
      return (
      `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
      `*PENGINGAT TATA TERTIB PENGHUNI GRIYA KOST PUTRI*\n` +
      `• *Pembayaran & Denda:* Tepat waktu sesuai kesepakatan tanggal keluar-masuk Griya Kost Putri, atau paling lambat *${grace} hari* setelah mulai menempati kamar. Mulai hari ke-${grace + 1} dikenakan denda *${formatRp(cont)}/hari* (lanjut sewa) atau *${formatRp(leave)}/hari* (rencana berhenti).\n` +
      `• *Gerbang:* Selalu tutup & kunci gerbang saat keluar/masuk (*pukul 21.00 WIB wajib dikunci*; jika gerbang barat tidak bisa dibuka, silakan lewat gerbang timur).\n` +
      `• *1 Kamar 1 Orang & Tamu:* Khusus 1 penghuni putri per kamar; *dilarang menerima tamu lawan jenis ke dalam kamar kost* (langsung ada konsekuensi tegas). Tamu/teman putri menginap wajib izin (*maks. 2 malam*).\n` +
      `• *Kebersihan & Sampah:* Jaga kebersihan kamar & dapur, jangan buang pembalut/tisu/sisa makanan ke toilet, buang sampah makanan tertutup ke lantai bawah. Pengambilan sampah setiap *Selasa pagi & Jumat pagi*.\n` +
      `• *Larangan & Kunci:* Dilarang merokok di kamar, dilarang narkoba/miras/senjata api/melanggar hukum, dilarang menduplikasi/meminjamkan kunci.\n\n` +
      `📄 *Dokumen Lengkap Tata Tertib (16 Poin PDF):*\n${settings?.rulesPdfUrl || DEFAULT_RULES_PDF}\n\n` +
      `🌐 Portal penghuni: ${getPortalLinksText(settings?.portalVercelUrl)}` +
      CLOSING
      ); }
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
        `• Setelah pendaftaran & pembayaran teman terverifikasi pengelola, Kakak bisa memilih reward senilai *${rewardTxt}*: *potongan sewa bulan depan* atau *token listrik PLN* langsung di menu *Kamar saya*!\n\n` +
        `Yuk ajak teman biar makin seru & hemat bareng di ${BRAND_SHORT}! 😊` +
        CLOSING
      );
    },
  },
  {
    id: 'libur',
    label: 'Info Libur / Pulang Kampung',
    zone: 'tenant',
    build: ({ settings }) =>
      appendWaBotFooter(
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
          `*${(settings?.mudikTerms?.title || DEFAULT_MUDIK_TERMS.title).toUpperCase()}*\n\n` +
          `${settings?.mudikTerms?.content || DEFAULT_MUDIK_TERMS.content}\n\n` +
          `Semoga perjalanan lancar dan selalu sehat ya Kak.` +
          CLOSING,
        settings?.whatsapp
      ),
  },
  {
    id: 'mudik_ketentuan',
    label: 'Syarat & Ketentuan Mudik + Keamanan Motor',
    zone: 'tenant',
    build: ({ settings }) =>
      appendWaBotFooter(
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
          `📋 *${(settings?.mudikTerms?.title || DEFAULT_MUDIK_TERMS.title).toUpperCase()}*\n` +
          `Bagi Kakak yang berencana mudik atau libur panjang, mohon perhatikan ketentuan berikut:\n\n` +
          `${settings?.mudikTerms?.content || DEFAULT_MUDIK_TERMS.content}\n\n` +
          `Jika terpaksa menitipkan motor di kos, segera kabari pengelola agar kami siapkan pinjaman kunci rem cakram ya Kak.` +
          CLOSING,
        settings?.whatsapp
      ),
  },
  {
    id: 'info_qris',
    label: 'Info Pembayaran QRIS DANA (Nominal Otomatis)',
    zone: 'tenant',
    build: ({ settings }) => {
      const mName = settings?.qris?.merchantName || `${BRAND_FULL} (${BRAND_SHORT})`;
      const statusTxt = settings?.qris?.enabled
        ? `QRIS resmi atas nama *${mName}* sudah aktif di portal & invoice PDF dengan *nominal otomatis* sesuai tagihan kamar Kakak.`
        : `Metode pembayaran QRIS resmi atas nama *${mName}* sedang kami siapkan dan akan segera aktif di portal pembayaran.`;
      return appendWaBotFooter(
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
          `📲 *INFO PEMBAYARAN VIA QRIS*\n` +
          `${statusTxt}\n\n` +
          `• Bisa discan dari DANA, BCA, BRI, Mandiri, GoPay, OVO, dan ShopeePay.\n` +
          `• Setelah membayar, tetap unggah bukti bayar di ${getPortalLinksText(settings?.portalVercelUrl)} agar status cepat diperbarui.` +
          CLOSING,
        settings?.whatsapp
      );
    },
  },
  {
    id: 'flash_promo',
    label: 'Pengumuman Promo Flash Sale',
    zone: 'tenant',
    build: ({ settings }) => {
      const fp = settings?.flashPromo;
      const title = fp?.title || 'Promo Spesial Sewa Kamar';
      const body = fp?.body || 'Cek potongan harga sewa terbaru langsung di beranda website kami.';
      return appendWaBotFooter(
        `Halo semuanya 👋\n\n` +
          `🔥 *${title.toUpperCase()}*\n\n` +
          `${body}\n\n` +
          `Info kamar kosong & pemesanan: ${getPortalLinksText(settings?.portalVercelUrl)}` +
          CLOSING,
        settings?.whatsapp
      );
    },
  },
  {
    id: 'info_denda',
    label: 'Info Aturan Denda Keterlambatan & Overstay',
    zone: 'tenant',
    build: ({ settings }) => {
      const grace = Number(settings?.paymentGraceDays ?? 7);
      const contRate = Number(settings?.lateFeeContinuePerDay ?? DEFAULT_LATE_FEE_CONTINUE);
      const leaveRate = Number(settings?.lateFeeLeavePerDay ?? DEFAULT_LATE_FEE_LEAVE);
      return appendWaBotFooter(
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
          `⏰ *PENGINGAT ATURAN DENDA KETERLAMBATAN & OVERSTAY*\n` +
          `Sesuai tata tertib kost kita:\n` +
          `• *Masa tenggang gratis:* ${grace} hari setelah tanggal habis masa sewa.\n` +
          `• *Mulai hari ke-${grace + 1} (tetap lanjut sewa):* denda keterlambatan *${formatRp(contRate)}/hari*.\n` +
          `• *Mulai hari ke-${grace + 1} (rencana berhenti / keluar):* biaya harian overstay *${formatRp(leaveRate)}/hari*.\n\n` +
          `Mohon konfirmasi lebih awal jika ada kendala jadwal pembayaran atau rencana keluar ya Kak.` +
          CLOSING,
        settings?.whatsapp
      );
    },
  },
  {
    id: 'info_login_wa',
    label: 'Panduan Login Portal Penghuni (WA OTP & Email)',
    zone: 'tenant',
    build: ({ settings }) =>
      appendWaBotFooter(
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
          `🔐 *PANDUAN LOGIN PORTAL KAMAR SAYA*\n` +
          `Sekarang semua penghuni aktif maupun yang sudah memesan kamar dapat masuk ke portal tanpa harus punya email!\n\n` +
          `1. Buka ${getPortalLinksText(settings?.portalVercelUrl)}\n` +
          `2. Tekan tombol *Masuk* lalu masukkan *Nomor WhatsApp aktif* (yang terdaftar di data kamar) atau Email.\n` +
          `3. Masukkan 6 digit *kode OTP* yang dikirim otomatis lewat Bot WA ini.\n\n` +
          `Di menu *Kamar saya*, Kakak bisa cek jatuh tempo, cetak Invoice/Kuitansi PDF, ajukan ubah paket, hingga klaim bonus Member Get Member.` +
          CLOSING,
        settings?.whatsapp
      ),
  },
  {
    id: 'info_akses_keluar',
    label: 'Info Akses Portal 1 Bulan Pasca Keluar Kos',
    zone: 'tenant',
    build: ({ settings }) =>
      appendWaBotFooter(
        `Halo Kak penghuni *${BRAND_FULL} (${BRAND_SHORT})* 👋\n\n` +
          `ℹ️ *INFO AKSES PORTAL PASCA KELUAR KOS*\n` +
          `Bagi Kakak yang nantinya sudah check-out / keluar dari ${BRAND_SHORT}:\n` +
          `• Akun portal *Kamar saya* tetap dapat diakses maksimal *1 bulan* setelah tanggal keluar.\n` +
          `• Gunakan kesempatan tersebut untuk mengunduh atau mencetak *riwayat kuitansi pembayaran* jika diperlukan.\n` +
          `• Setelah 1 bulan, akun akan otomatis dinonaktifkan demi keamanan data.` +
          CLOSING,
        settings?.whatsapp
      ),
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
  {
    id: 'rekap_denda',
    label: 'Rekap Kamar Kena Denda / Overstay (Live)',
    zone: 'admin',
    build: ({ rooms = [], settings }) => {
      const graceDays = Number(settings?.paymentGraceDays ?? 7);
      const continuePerDay = Number(settings?.lateFeeContinuePerDay ?? DEFAULT_LATE_FEE_CONTINUE);
      const leavePerDay = Number(settings?.lateFeeLeavePerDay ?? DEFAULT_LATE_FEE_LEAVE);
      const items = rooms
        .filter((r) => r.status !== 'Kosong')
        .map((r) => ({ r, lf: calcLateFee(r, { graceDays, continuePerDay, leavePerDay }) }))
        .filter((x) => x.lf.amount > 0);
      if (!items.length) {
        return `✅ *REKAP DENDA / OVERSTAY ${BRAND_SHORT.toUpperCase()}*\n\nSaat ini tidak ada kamar yang melewati hari ke-${graceDays + 1} / terkena denda.` + CLOSING;
      }
      const total = items.reduce((s, x) => s + x.lf.amount, 0);
      const lines = items.map(
        ({ r, lf }) =>
          `• *Kamar ${padRoom(r.number)}* (${r.name || '-'}) · ${r.willLeave ? 'Berhenti' : 'Lanjut'} · ${lf.chargeableDays} hr denda: *${formatRp(lf.amount)}*`
      );
      return (
        `⏰ *REKAP KAMAR KENA DENDA / OVERSTAY (${items.length} kamar)*\n\n` +
        `${lines.join('\n')}\n\n` +
        `*Total Estimasi Denda: ${formatRp(total)}*` +
        CLOSING
      );
    },
  },
  {
    id: 'rekap_mgm',
    label: 'Rekap Klaim MGM Menunggu (Live)',
    zone: 'admin',
    build: ({ mgmClaims = [] }) => {
      const pending = mgmClaims.filter((c) => c.status === 'PENDING');
      if (!pending.length) {
        return `🎁 *REKAP KLAIM MGM ${BRAND_SHORT.toUpperCase()}*\n\nSaat ini tidak ada klaim Member Get Member yang menunggu proses.` + CLOSING;
      }
      const total = pending.reduce((s, c) => s + Number(c.rewardAmount || 0), 0);
      const lines = pending.map(
        (c) =>
          `• *Kamar ${padRoom(c.referrerRoom)}* (${c.referrerName || '-'}) · Ajak K${padRoom(c.newRoom)} · *${formatRp(c.rewardAmount)}*${c.rewardChoice ? ` (${c.rewardChoice === 'electricity_token' ? 'Token Listrik' : 'Potongan Sewa'})` : ''}`
      );
      return (
        `🎁 *REKAP KLAIM MGM MENUNGGU (${pending.length} klaim)*\n\n` +
        `${lines.join('\n')}\n\n` +
        `*Total Nilai Reward: ${formatRp(total)}*\n` +
        `Proses melalui menu *Member Get Member* di panel Admin.` +
        CLOSING
      );
    },
  },
  {
    id: 'rekap_akun_keluar',
    label: 'Rekap Akun Penghuni & Pasca Keluar (Live)',
    zone: 'admin',
    build: ({ rooms = [], users = [] }) => {
      const activeUsers = users.filter((u) => u.status === 'Aktif');
      const waOnly = activeUsers.filter((u) => u.waOnly || isPlaceholderTenantEmail(u.email));
      const unsynced = rooms.filter(
        (r) =>
          r.status !== 'Kosong' &&
          !users.some((u) => u.role !== 'admin' && doesRoomBelongToUser(r, u.email, u.phone))
      );
      const postOut = users
        .map((u) => ({ u, pc: u.postCheckout || evaluatePostCheckoutWindow(u.notes) }))
        .filter((x) => x.u.role !== 'admin' && x.pc && !x.pc.expired);
      return (
        `👥 *REKAP AKUN PENGHUNI ${BRAND_SHORT.toUpperCase()}*\n\n` +
        `• Akun aktif: *${activeUsers.length}* (Login WA saja: *${waOnly.length}*)\n` +
        `• Kamar aktif/dipesan belum tersinkron: *${unsynced.length}*${unsynced.length ? ` (${unsynced.map((r) => `K${padRoom(r.number)}`).join(', ')})` : ''}\n` +
        `• Mantan penghuni (akses 1 bln): *${postOut.length}*` +
        (postOut.length
          ? `\n\n*Daftar Akses Pasca Keluar:*\n${postOut.map(({ u, pc }) => `• ${u.name || u.phone || u.email} (K${padRoom(pc!.roomNumber)}): sisa *${pc!.daysLeft} hr*`).join('\n')}`
          : '') +
        CLOSING
      );
    },
  },
];

// ===== PERSONAL ROOM WA BUILDERS FOR LATEST FEATURES =====

export function buildLateFeeWaMessage(
  r: RoomRecord,
  tenantName: string,
  settings?: AdminSettings | null,
  lateFeeOverride?: LateFeeSummary | null
): string {
  const graceDays = Number(settings?.paymentGraceDays ?? 7);
  const continuePerDay = Number(settings?.lateFeeContinuePerDay ?? DEFAULT_LATE_FEE_CONTINUE);
  const leavePerDay = Number(settings?.lateFeeLeavePerDay ?? DEFAULT_LATE_FEE_LEAVE);
  const lf = lateFeeOverride || calcLateFee(r, { graceDays, continuePerDay, leavePerDay });
  const ds = computeRoomDocState(r, Number(settings?.renewalLeadDays || 10), graceDays);
  const basePay = ds.isPaid ? ds.renewalBilling.netTotal : ds.billing.remaining;
  const totalPay = (lf.isOverstayOnly ? 0 : basePay) + lf.amount;
  const sapa = tenantName ? `Halo Kak ${tenantName}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const banks = buildBankListWaText(settings);
  const fraud = buildAntiFraudWaNote(settings);
  const body =
    `${sapa} 😊\n\n` +
    `Mengingatkan rincian *${lf.isOverstayOnly ? 'Biaya Overstay / Keluar' : 'Denda Keterlambatan Sewa'}* untuk *Kamar ${padRoom(r.number)}* (${BRAND_FULL}):\n` +
    `• Habis masa sewa: ${fmtDate(r.end, 'Pasti')}\n` +
    `• Lewat jatuh tempo: *${lf.daysLateTotal} hari* (bebas ${graceDays} hr, kena denda *${lf.chargeableDays} hr*)\n` +
    `• Tarif denda (${r.willLeave ? 'berhenti' : 'lanjut sewa'}): ${formatRp(lf.dailyRate)}/hari\n` +
    `• Nominal denda: *${formatRp(lf.amount)}*\n` +
    (!lf.isOverstayOnly && basePay > 0 ? `• Tagihan sewa pokok: ${formatRp(basePay)}\n` : '') +
    `• *Total yang harus dibayar: ${formatRp(totalPay)}*\n\n` +
    `Rekening resmi transfer:\n${banks}\n\n${fraud}\n\n` +
    `Setelah transfer, mohon kirim bukti bayar ke WA Admin di bawah atau unggah lewat menu *Kamar saya* di ${portal} ya Kak.` +
    CLOSING;
  return appendWaBotFooter(body, settings?.whatsapp);
}

export function buildRoomTransferWaMessage(
  r: RoomRecord,
  tenantName: string,
  settings?: AdminSettings | null,
  fromRoomNo?: number
): string {
  const sapa = tenantName ? `Halo Kak ${tenantName}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const b = calcBilling(r.number, r.price, r.months, r.deposit, r.status, r.customDiscount || 0, r.customDiscountNote || '');
  const body =
    `${sapa} 👋\n\n` +
    `Data kamar Kakak di *${BRAND_FULL} (${BRAND_SHORT})* telah diperbarui:\n` +
    `• Perpindahan: *${fromRoomNo ? `Kamar ${padRoom(fromRoomNo)} → ` : ''}Kamar ${padRoom(r.number)}*\n` +
    `• Status: *${r.status}*\n` +
    `• Tarif sewa: *${formatRp(r.price)}/bln*\n` +
    `• Periode: ${fmtDate(r.start, resolveDatePrecision(r.status))} s/d ${fmtDate(r.end, resolveDatePrecision(r.status))}\n` +
    `• Sudah dibayar: ${formatRp(b.paid)}\n` +
    (b.remaining > 0 ? `• Sisa tagihan: *${formatRp(b.remaining)}*\n` : '• Status pembayaran: *Lunas*\n') +
    `\nPortal penghuni: ${portal}` +
    CLOSING;
  return appendWaBotFooter(body, settings?.whatsapp);
}

export function buildPostCheckoutAccessWaMessage(
  r: RoomRecord,
  tenantName: string,
  settings?: AdminSettings | null,
  exitDateRaw?: string
): string {
  const exitDate = String(exitDateRaw || todayWibIso()).slice(0, 10);
  const accessUntil = addMonthsIso(exitDate, 1);
  const sapa = tenantName ? `Halo Kak ${tenantName}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const body =
    `${sapa} 😊\n\n` +
    `Terima kasih telah tinggal di *${BRAND_FULL} (${BRAND_SHORT})* (*Kamar ${padRoom(r.number)}*).\n\n` +
    `Sebagai informasi:\n` +
    `• Tanggal keluar: *${fmtDate(exitDate, 'Pasti')}*\n` +
    `• Akun portal *Kamar saya* tetap aktif maksimal *1 bulan* hingga *${fmtDate(accessUntil, 'Pasti')}* agar Kakak masih bisa melihat & mencetak riwayat kuitansi pembayaran.\n` +
    `• Setelah tanggal tersebut, akun akan otomatis dinonaktifkan.\n\n` +
    `Portal: ${portal}\nSemoga sukses dan lancar selalu di tempat baru ya Kak!` +
    CLOSING;
  return appendWaBotFooter(body, settings?.whatsapp);
}

export function buildTenantLoginGuideWaMessage(
  r: RoomRecord,
  tenantName: string,
  settings?: AdminSettings | null
): string {
  const sapa = tenantName ? `Halo Kak ${tenantName}` : 'Halo Kak';
  const portal = getPortalLinksText(settings?.portalVercelUrl || DEFAULT_PORTAL_VERCEL);
  const identHint = r.phone ? `nomor WA *${r.phone}*` : r.email ? `email *${r.email}*` : 'nomor WA / email terdaftar';
  const body =
    `${sapa} 😊\n\n` +
    `Akun penghuni Kakak untuk *Kamar ${padRoom(r.number)}* di *${BRAND_FULL} (${BRAND_SHORT})* sudah aktif di portal:\n\n` +
    `1. Buka ${portal}\n` +
    `2. Tekan *Masuk* lalu ketik ${identHint}\n` +
    `3. Masukkan 6 digit *kode OTP* yang dikirim otomatis lewat WhatsApp ini.\n\n` +
    `Melalui menu *Kamar saya*, Kakak bisa memantau masa sewa, cetak Invoice/Kuitansi PDF, bayar/perpanjang, dan klaim bonus Member Get Member.` +
    CLOSING;
  return appendWaBotFooter(body, settings?.whatsapp);
}

import {
  type BillingSummary,
  calcBilling,
  calcLateFee,
  computeRoomDocState,
  DEFAULT_LATE_FEE_CONTINUE,
  DEFAULT_LATE_FEE_LEAVE,
  formatMgmRewardText,
} from './billing';
import {
  BRAND_FULL,
  BRAND_SHORT,
  DEFAULT_MUDIK_TERMS,
  DEFAULT_PORTAL_VERCEL,
  DEFAULT_PROMO,
  DEFAULT_RULES_PDF,
  DEFAULT_WHATSAPP,
  diffIsoDays,
  fmtDate,
  formatRp,
  getPortalLinksText,
  normalizeWaPhone,
  nowWibDatetimeLocal,
  padRoom,
  todayWibIso,
} from './format';
import type { AdminSettings, LateFeeSummary, RoomRecord, RoomSaleRule } from './types';

export interface WaNumericVarMeta {
  key: string;
  label: string;
  example: string;
}

export const WA_NUMERIC_VARIABLES: WaNumericVarMeta[] = [
  { key: 'tarif', label: 'Tarif kamar / bln', example: '700000' },
  { key: 'durasi', label: 'Durasi sewa (bln)', example: '1' },
  { key: 'lama_tinggal', label: 'Lama tinggal (hari)', example: '30' },
  { key: 'sisa_hari', label: 'Sisa hari sewa', example: '5' },
  { key: 'total_tagihan', label: 'Total tagihan bersih', example: '700000' },
  { key: 'diskon_paket', label: 'Diskon paket 3/6/12 bln', example: '100000' },
  { key: 'diskon_khusus', label: 'Diskon khusus kamar', example: '50000' },
  { key: 'mgm_diskon_berikutnya', label: 'Bonus MGM bulan depan', example: '50000' },
  { key: 'sudah_dibayar', label: 'Sudah dibayar / DP', example: '200000' },
  { key: 'sisa_tagihan', label: 'Sisa tagihan pokok', example: '500000' },
  { key: 'batas_bayar_hari', label: 'Masa tenggang (hari)', example: '7' },
  { key: 'hari_telat', label: 'Total hari lewat jatuh tempo', example: '9' },
  { key: 'hari_kena_denda', label: 'Hari kena denda (hr ke-8+)', example: '2' },
  { key: 'tarif_denda_lanjut', label: 'Tarif denda lanjut / hr', example: '25000' },
  { key: 'tarif_denda_berhenti', label: 'Tarif denda berhenti / hr', example: '50000' },
  { key: 'tarif_denda_aktif', label: 'Tarif denda aktif / hr', example: '25000' },
  { key: 'denda_nominal', label: 'Nominal denda berjalan', example: '50000' },
  { key: 'total_plus_denda', label: 'Total sisa + denda', example: '550000' },
  { key: 'mgm_reward_nominal', label: 'Nilai reward MGM (Rp)', example: '50000' },
];

type MathToken =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; value: string }
  | { kind: 'op'; value: '+' | '-' | '*' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

function tokenizeWaMath(rawExpr: string): { ok: boolean; tokens: MathToken[]; error?: string } {
  // Allow optional {{var}} wrappers inside expressions, e.g. {{tarif}} * 3
  const expr = String(rawExpr || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, '$1');
  const tokens: MathToken[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-') {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '*' || ch === '×') {
      tokens.push({ kind: 'op', value: '*' });
      i += 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < expr.length && /[0-9]/.test(expr[i + 1]))) {
      let j = i;
      while (j < expr.length && /[0-9.,]/.test(expr[j])) j += 1;
      const numStr = expr.slice(i, j).replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(/,/g, '.');
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        return { ok: false, tokens: [], error: `Angka tidak valid: ${expr.slice(i, j)}` };
      }
      tokens.push({ kind: 'num', value: val });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[a-zA-Z0-9_]/.test(expr[j])) j += 1;
      tokens.push({ kind: 'ident', value: expr.slice(i, j).toLowerCase() });
      i = j;
      continue;
    }
    return { ok: false, tokens: [], error: `Karakter tidak didukung: "${ch}"` };
  }

  return { ok: true, tokens };
}

/**
 * Safe recursive-descent arithmetic evaluator (zero eval / Function).
 * Supports +, -, * (and ×), parentheses (...), unary +/-, max0(expr), literals, and named variables.
 */
export function evaluateWaMathExpr(
  expr: string,
  vars: Record<string, number> = {}
): { ok: boolean; value: number; error?: string } {
  const lex = tokenizeWaMath(expr);
  if (!lex.ok) return { ok: false, value: 0, error: lex.error };
  const tokens = lex.tokens;
  if (!tokens.length) return { ok: false, value: 0, error: 'Rumus kosong.' };

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t && t.kind === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (t && t.kind === 'op' && t.value === '*') {
        consume();
        const right = parseUnary();
        left *= right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    const t = peek();
    if (t && t.kind === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const val = parseUnary();
      return t.value === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const t = consume();
    if (!t) throw new Error('Rumus tidak lengkap.');
    if (t.kind === 'num') return t.value;
    if (t.kind === 'lparen') {
      const val = parseExpr();
      const close = consume();
      if (!close || close.kind !== 'rparen') {
        throw new Error('Kurung tutup ")" belum ada.');
      }
      return val;
    }
    if (t.kind === 'ident') {
      const next = peek();
      if (t.value === 'max0' && next && next.kind === 'lparen') {
        consume();
        const val = parseExpr();
        const close = consume();
        if (!close || close.kind !== 'rparen') {
          throw new Error('Kurung tutup ")" pada max0 belum ada.');
        }
        return Math.max(0, val);
      }
      const v = vars[t.value];
      return Number.isFinite(v) ? v : 0;
    }
    throw new Error('Token rumus tidak valid.');
  };

  try {
    const result = parseExpr();
    if (pos < tokens.length) {
      return { ok: false, value: 0, error: 'Ada operator atau angka berlebih pada rumus.' };
    }
    if (!Number.isFinite(result)) {
      return { ok: false, value: 0, error: 'Hasil rumus tidak valid.' };
    }
    return { ok: true, value: result };
  } catch (err) {
    return { ok: false, value: 0, error: err instanceof Error ? err.message : 'Rumus tidak valid.' };
  }
}

const numIdFmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

/**
 * Finds and expands {{hitung_rp: ...}} and {{hitung: ...}} tags, including nested {{var}} tokens.
 * Rule 1A: hitung_rp always clamps negative results to Rp 0; hitung preserves negative values unless wrapped in max0(...).
 */
export function expandWaMathTags(text: string, vars: Record<string, number> = {}): string {
  const input = String(text || '');
  let out = '';
  let i = 0;

  while (i < input.length) {
    const openIdx = input.indexOf('{{', i);
    if (openIdx === -1) {
      out += input.slice(i);
      break;
    }
    out += input.slice(i, openIdx);

    // Match tag header: {{hitung_rp: ...}} or {{hitung: ...}}
    const headSlice = input.slice(openIdx);
    const headMatch = /^\{\{\s*(hitung_rp|hitung)\s*:/i.exec(headSlice);
    if (!headMatch) {
      out += '{{';
      i = openIdx + 2;
      continue;
    }

    const mode = headMatch[1].toLowerCase();
    const exprStart = openIdx + headMatch[0].length;
    let depth = 1;
    let j = exprStart;
    while (j < input.length && depth > 0) {
      if (input[j] === '{' && input[j + 1] === '{') {
        depth += 1;
        j += 2;
      } else if (input[j] === '}' && input[j + 1] === '}') {
        depth -= 1;
        j += depth === 0 ? 0 : 2;
      } else {
        j += 1;
      }
    }

    if (depth !== 0) {
      out += headSlice;
      break;
    }

    const expr = input.slice(exprStart, j).trim();
    const evalRes = evaluateWaMathExpr(expr, vars);
    if (!evalRes.ok) {
      out += mode === 'hitung_rp' ? formatRp(0) : '0';
    } else if (mode === 'hitung_rp') {
      out += formatRp(Math.max(0, Math.round(evalRes.value)));
    } else {
      out += numIdFmt.format(Math.round(evalRes.value));
    }
    i = j + 2;
  }

  return out;
}

export interface WaTemplateRenderContext {
  room?: RoomRecord;
  rooms?: RoomRecord[];
  actorPhone?: string;
  actorName?: string;
  actorEmail?: string;
  docUrl?: string;
  billing?: Partial<BillingSummary> & { netTotal: number; paid: number; remaining: number };
  lateFee?: LateFeeSummary | null;
  liveData?: string;
  commandList?: string;
  todayOverride?: string;
  extraVars?: Record<string, string | undefined>;
  extraNums?: Record<string, number | undefined>;
}

function readSettingsValue(
  settings: Partial<AdminSettings> | Record<string, string> | null | undefined,
  key: string
): unknown {
  if (!settings) return undefined;
  return (settings as Record<string, unknown>)[key];
}

function readBool(val: unknown, fallback = false): boolean {
  if (val === true || val === 'true' || val === 'on' || val === '1' || val === 1) return true;
  if (val === false || val === 'false' || val === 'off' || val === '0' || val === 0) return false;
  return fallback;
}

function parseRoomSalesFromSettings(
  settings: Partial<AdminSettings> | Record<string, string> | null | undefined
): RoomSaleRule[] {
  const direct = readSettingsValue(settings, 'roomSales');
  if (Array.isArray(direct)) return direct as RoomSaleRule[];
  const rawJson = readSettingsValue(settings, 'roomSalesJson');
  if (typeof rawJson === 'string' && rawJson.trim()) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) return parsed as RoomSaleRule[];
    } catch {
      return [];
    }
  }
  return [];
}

function buildActiveSalesSummaryText(sales: RoomSaleRule[], rooms: RoomRecord[] = []): string {
  const nowWib = nowWibDatetimeLocal();
  const activeRules = sales.filter((s) => {
    if (!s || !s.enabled) return false;
    if (s.startAt && nowWib < s.startAt) return false;
    if (s.endAt && nowWib > s.endAt) return false;
    return Number(s.discountValue || 0) > 0;
  });
  if (!activeRules.length) {
    return 'Belum ada promo sale khusus aktif saat ini.';
  }
  const lines = activeRules.map((s) => {
    const discTxt =
      s.discountType === 'percent' ? `${Math.round(Number(s.discountValue))}%` : formatRp(Number(s.discountValue));
    const roomList = Array.isArray(s.rooms) && s.rooms.length
      ? s.rooms.map((n) => `K${padRoom(n)}`).join(', ')
      : rooms.length
        ? `${rooms.filter((r) => r.status === 'Kosong').length} kamar kosong`
        : 'Kamar pilihan';
    return `• *${s.label || 'Promo Sale'}*: diskon ${discTxt} (${roomList})`;
  });
  return lines.join('\n');
}

export function buildWaTemplateContext(
  settings?: Partial<AdminSettings> | Record<string, string> | null,
  ctx: WaTemplateRenderContext = {}
): { textVars: Record<string, string>; numVars: Record<string, number> } {
  const whatsappRaw = String(readSettingsValue(settings, 'whatsapp') || DEFAULT_WHATSAPP);
  const waAdmin = `https://wa.me/${normalizeWaPhone(whatsappRaw) || '6281249741958'}`;
  const portalUrl = String(readSettingsValue(settings, 'portalVercelUrl') || DEFAULT_PORTAL_VERCEL);
  const portal = getPortalLinksText(portalUrl);
  const rulesPdf = String(readSettingsValue(settings, 'rulesPdfUrl') || DEFAULT_RULES_PDF);
  const bankInfo =
    String(readSettingsValue(settings, 'bankInfo') || '').trim() ||
    `${String(readSettingsValue(settings, 'bankName') || 'Bank BRI')}: ${String(readSettingsValue(settings, 'bankAccountNumber') || '-')} a.n. ${String(readSettingsValue(settings, 'bankAccountHolder') || '-')}`;

  const mudikObj = readSettingsValue(settings, 'mudikTerms') as { title?: string; content?: string } | undefined;
  const mudikTitle =
    String(mudikObj?.title || readSettingsValue(settings, 'mudikTermsTitle') || DEFAULT_MUDIK_TERMS.title).trim() ||
    DEFAULT_MUDIK_TERMS.title;
  const mudikContent =
    String(mudikObj?.content || readSettingsValue(settings, 'mudikTermsContent') || DEFAULT_MUDIK_TERMS.content).trim() ||
    DEFAULT_MUDIK_TERMS.content;

  const qrisObj = readSettingsValue(settings, 'qris') as { merchantName?: string; enabled?: boolean } | undefined;
  const qrisMerchant =
    String(qrisObj?.merchantName || readSettingsValue(settings, 'qrisMerchantName') || BRAND_SHORT).trim() ||
    BRAND_SHORT;

  const graceDays = Math.max(0, Math.min(30, Number(readSettingsValue(settings, 'paymentGraceDays') ?? 7)));
  const leadDays = Math.max(1, Math.min(30, Number(readSettingsValue(settings, 'renewalLeadDays') ?? 10)));
  const continueRate = Math.max(
    0,
    Math.round(Number(readSettingsValue(settings, 'lateFeeContinuePerDay') ?? DEFAULT_LATE_FEE_CONTINUE))
  );
  const leaveRate = Math.max(
    0,
    Math.round(Number(readSettingsValue(settings, 'lateFeeLeavePerDay') ?? DEFAULT_LATE_FEE_LEAVE))
  );

  const mgmType = String(readSettingsValue(settings, 'mgmRewardType') || 'fixed').toLowerCase() === 'percent' ? 'percent' : 'fixed';
  const mgmVal = Math.max(0, Number(readSettingsValue(settings, 'mgmRewardValue') ?? 50000));
  const mgmRewardTxt = formatMgmRewardText({ rewardType: mgmType, rewardValue: mgmVal });

  const promoTitle = String(readSettingsValue(settings, 'promoTitle') || DEFAULT_PROMO.promoTitle);
  const promoCol1Title = String(readSettingsValue(settings, 'promoCol1Title') || DEFAULT_PROMO.promoCol1Title);
  const promoCol1Body = String(readSettingsValue(settings, 'promoCol1Body') || DEFAULT_PROMO.promoCol1Body);
  const promoCol2Title = String(readSettingsValue(settings, 'promoCol2Title') || DEFAULT_PROMO.promoCol2Title);
  const promoCol2Body = String(readSettingsValue(settings, 'promoCol2Body') || DEFAULT_PROMO.promoCol2Body);
  const promoPaket = `*${promoTitle}*\n\n*${promoCol1Title}*\n${promoCol1Body}\n\n*${promoCol2Title}*\n${promoCol2Body}`;
  const promoSaleAktif = buildActiveSalesSummaryText(parseRoomSalesFromSettings(settings), ctx.rooms);

  const r = ctx.room;
  const today = String(ctx.todayOverride || todayWibIso()).slice(0, 10);
  const displayName = String(r?.name || ctx.actorName || '').trim();
  const pembuka = displayName ? `Halo Kak ${displayName} 👋` : 'Halo Kak 👋';
  const penutup = 'Terimakasih 🙏 😊';

  const occDays = r?.start ? diffIsoDays(r.start, today) : null;
  const remDays = r?.end ? diffIsoDays(today, r.end) : null;
  const occDaysNum = occDays !== null ? Math.max(0, occDays) : 0;
  const remDaysNum = remDays !== null ? remDays : 0;
  const lamaTinggal = occDays !== null ? `${occDaysNum} hari` : '-';
  const sisaHari =
    remDays !== null
      ? remDays >= 0
        ? `sisa ${remDays} hari`
        : `lewat ${Math.abs(remDays)} hari`
      : '-';

  const billingCalc = r
    ? calcBilling(r.number, r.price, r.months, r.deposit, r.status, r.customDiscount || 0, r.customDiscountNote || '')
    : null;
  const netTotal = ctx.billing ? Number(ctx.billing.netTotal) || 0 : billingCalc?.netTotal || 0;
  const paid = ctx.billing ? Number(ctx.billing.paid) || 0 : billingCalc?.paid || 0;
  const remaining = ctx.billing ? Number(ctx.billing.remaining) || 0 : billingCalc?.remaining || 0;
  const discountPkg = ctx.billing?.discount !== undefined ? Number(ctx.billing.discount) || 0 : billingCalc?.discount || 0;
  const discountCustom =
    ctx.billing?.customDiscount !== undefined
      ? Number(ctx.billing.customDiscount) || 0
      : billingCalc?.customDiscount || 0;
  const mgmNextDisc = r ? Math.max(0, Math.round(Number(r.nextRenewalDiscount) || 0)) : 0;

  const ds = r ? computeRoomDocState(r, leadDays, graceDays, today) : null;
  const lateFee =
    ctx.lateFee ||
    (r
      ? calcLateFee(r, { graceDays, continuePerDay: continueRate, leavePerDay: leaveRate }, today)
      : null);
  const lateDaysTotal = lateFee?.daysLateTotal || 0;
  const lateChargeDays = lateFee?.chargeableDays || 0;
  const lateActiveRate = lateFee?.dailyRate || continueRate;
  const lateAmount = lateFee?.amount || 0;
  const basePayForTotal = lateFee?.isOverstayOnly ? 0 : remaining;
  const totalPlusDenda = basePayForTotal + lateAmount;

  const qrisEnabled = qrisObj?.enabled !== undefined ? Boolean(qrisObj.enabled) : readBool(readSettingsValue(settings, 'qrisEnabled'), false);
  const mgmRewardNumeric = mgmType === 'percent' && r ? Math.round((r.price * mgmVal) / 100) : Math.round(mgmVal);

  const textVars: Record<string, string> = {
    pembuka,
    penutup,
    nama_kos: `${BRAND_FULL} (${BRAND_SHORT})`,
    wa_admin: waAdmin,
    link_portal: portal,
    rekening: bankInfo,
    tatatertib_pdf: rulesPdf,
    judul_mudik: mudikTitle,
    syarat_mudik: mudikContent,
    qris_merchant: qrisEnabled ? qrisMerchant : `${qrisMerchant} (segera aktif)`,
    mgm_reward: mgmRewardTxt,
    batas_bayar_hari: `${graceDays} hari`,
    tarif_denda_lanjut: formatRp(continueRate),
    tarif_denda_berhenti: formatRp(leaveRate),
    promo_paket: promoPaket,
    promo_sale_aktif: promoSaleAktif,
    nama: displayName || 'Kak',
    nomor_kamar: r ? padRoom(r.number) : '-',
    status_kamar: r?.status || '-',
    no_hp: r?.phone || ctx.actorPhone || '-',
    email: r?.email || ctx.actorEmail || '-',
    tarif: r ? formatRp(r.price) : '-',
    tgl_masuk: r?.start ? fmtDate(r.start) : '-',
    tgl_selesai: r?.end ? fmtDate(r.end) : '-',
    tgl_batas_bayar: ds?.maxPayDate ? fmtDate(ds.maxPayDate, 'Pasti') : '-',
    rencana_keluar: r ? (r.willLeave ? 'Akan keluar (tidak perpanjang)' : 'Lanjut sewa') : '-',
    durasi: r ? `${r.months} bulan` : '-',
    lama_tinggal: lamaTinggal,
    sisa_hari: sisaHari,
    total_tagihan: ctx.billing || r ? formatRp(netTotal) : '-',
    diskon_paket: ctx.billing || r ? formatRp(discountPkg) : '-',
    diskon_khusus: ctx.billing || r ? formatRp(discountCustom) : '-',
    mgm_diskon_berikutnya: r ? formatRp(mgmNextDisc) : '-',
    sudah_dibayar: ctx.billing || r ? formatRp(paid) : '-',
    sisa_tagihan: ctx.billing || r ? formatRp(remaining) : '-',
    hari_telat: `${lateDaysTotal} hari`,
    hari_kena_denda: `${lateChargeDays} hari`,
    tarif_denda_aktif: formatRp(lateActiveRate),
    denda_nominal: formatRp(lateAmount),
    total_plus_denda: formatRp(totalPlusDenda),
    link_pdf: ctx.docUrl || '-',
    daftar_perintah: ctx.commandList || ctx.liveData || '',
    data_live: ctx.liveData || '',
    hari_mulai_denda: String(graceDays + 1),
  };

  const numVars: Record<string, number> = {
    tarif: r ? Math.round(Number(r.price) || 0) : 0,
    durasi: r ? Math.max(1, Math.round(Number(r.months) || 1)) : 1,
    lama_tinggal: occDaysNum,
    sisa_hari: remDaysNum,
    total_tagihan: Math.round(netTotal),
    diskon_paket: Math.round(discountPkg),
    diskon_khusus: Math.round(discountCustom),
    mgm_diskon_berikutnya: mgmNextDisc,
    sudah_dibayar: Math.round(paid),
    sisa_tagihan: Math.round(remaining),
    batas_bayar_hari: graceDays,
    hari_telat: lateDaysTotal,
    hari_kena_denda: lateChargeDays,
    tarif_denda_lanjut: continueRate,
    tarif_denda_berhenti: leaveRate,
    tarif_denda_aktif: lateActiveRate,
    denda_nominal: lateAmount,
    total_plus_denda: totalPlusDenda,
    mgm_reward_nominal: mgmRewardNumeric,
  };

  if (ctx.extraVars) {
    for (const [k, v] of Object.entries(ctx.extraVars)) {
      if (v !== undefined) textVars[k.toLowerCase()] = String(v);
    }
  }
  if (ctx.extraNums) {
    for (const [k, v] of Object.entries(ctx.extraNums)) {
      if (typeof v === 'number' && Number.isFinite(v)) numVars[k.toLowerCase()] = v;
    }
  }

  return { textVars, numVars };
}

export function renderWaTemplate(
  template: string,
  settings?: Partial<AdminSettings> | Record<string, string> | null,
  ctx: WaTemplateRenderContext = {}
): string {
  const { textVars, numVars } = buildWaTemplateContext(settings, ctx);
  const withMath = expandWaMathTags(String(template || ''), numVars);
  const withVars = withMath.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    const val = textVars[String(key).toLowerCase()];
    return val !== undefined ? val : match;
  });
  return withVars.replace(/\n{3,}/g, '\n\n').trim();
}

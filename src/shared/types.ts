export type RoomStatus = 'Kosong' | 'Dipesan' | 'Terisi';
export type DatePrecision = 'Pasti' | 'Sekitar';
export type UserRole = 'admin' | 'penyewa';
export type UserStatus = 'Aktif' | 'Nonaktif';

export type OrderStatus =
  | 'WAITING_TRANSFER'
  | 'WAITING_VERIFICATION'
  | 'PAID'
  | 'EXPIRED'
  | 'CANCELLED';

export type OrderPurpose = 'BOOKING_BARU' | 'PELUNASAN' | 'PERPANJANGAN' | 'DEPOSIT_SEWA';

export type DepositMutationType = 'SETOR' | 'PAKAI_SEWA' | 'KEMBALI';

export interface TenantDepositRecord {
  id: string;
  date: string;
  room: number;
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string;
  type: DepositMutationType;
  amount: number;
  method: string;
  account: string;
  notes: string;
  financeId?: string;
  orderInvoiceId?: string;
  recordedBy?: string;
  createdAt?: string;
}

export type FinanceType =
  | 'Pemasukan'
  | 'Pengeluaran'
  | 'Pindah Buku'
  | 'Prive'
  | 'Aset'
  | 'Modal';

export type SaleDiscountType = 'percent' | 'fixed';
export type SaleDiscountTiming = 'first' | 'next_month';

export interface RoomSaleRule {
  id: string;
  enabled: boolean;
  label: string;
  bgColor: string;
  textColor: string;
  discountType: SaleDiscountType;
  discountValue: number;
  rooms: number[];
  startAt: string;
  endAt: string;
  applicableMonths: number[];
  discountMonthsCount: number;
  discountTiming?: SaleDiscountTiming;
  requireFullPayment: boolean;
}

export interface ActiveRoomSale {
  id: string;
  label: string;
  bgColor: string;
  textColor: string;
  discountType: SaleDiscountType;
  discountValue: number;
  discountPerMonth: number;
  normalPrice: number;
  salePrice: number;
  startAt: string;
  endAt: string;
  applicableMonths: number[];
  discountMonthsCount: number;
  discountTiming?: SaleDiscountTiming;
  requireFullPayment: boolean;
}

export interface EndingSoonNoRenewal {
  availableFrom: string;
  daysToEnd: number;
}

export interface PublicRoom {
  number: number;
  price: number;
  status: RoomStatus;
  precision: DatePrecision;
  start: string;
  months: number;
  end: string;
  holdStatus?: OrderStatus;
  holdUntil?: string;
  endingSoonNoRenewal?: EndingSoonNoRenewal | null;
  sale?: ActiveRoomSale | null;
}

export interface RoomRecord extends PublicRoom {
  deposit: number;
  email: string;
  name: string;
  phone: string;
  cycle: number;
  due: string;
  version: number;
  willLeave?: boolean;
  pendingPlanMonths?: number;
  approvedRenewalMonths?: number;
  customDiscount?: number;
  customDiscountNote?: string;
  nextRenewalDiscount?: number;
  nextRenewalDiscountNote?: string;
  depositBalance?: number;
  lateFeeConfig?: LateFeeInput | null;
}

export interface BankAccount {
  bankName: string;
  bankCode?: string;
  accountNumber: string;
  accountHolder: string;
}

export interface FlashPromoConfig {
  enabled: boolean;
  mode: 'image' | 'text' | 'both';
  imageUrl: string;
  badge: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  bgColor: string;
  textColor: string;
  startAt: string;
  endAt: string;
  frequency: 'session' | 'daily' | 'always';
  autoCloseSec: number;
}

export interface QrisConfig {
  enabled: boolean;
  staticPayload: string;
  merchantName: string;
  note: string;
  includeInPdf: boolean;
  includeInWa: boolean;
  linkTtlHours?: number;
}

export interface MudikTermsConfig {
  enabled: boolean;
  title: string;
  content: string;
}

export interface WaCustomCommand {
  id: string;
  command: string;
  description: string;
  zone: 'all' | 'tenant' | 'admin';
  reply: string;
  showInHelp: boolean;
  enabled: boolean;
  builtIn?: boolean;
}

export interface PaymentConfig {
  paymentProvider: 'manual_transfer' | 'doku' | string;
  bankName: string;
  bankCode: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  bankAccounts?: BankAccount[];
  bankInfo: string;
  bookingAllowDp: boolean;
  bookingMinDp: number;
  bookingHoldMinutes: number;
  tenantSelfPayEnabled: boolean;
  dokuEnabled: boolean;
  dokuEnv: 'sandbox' | 'production' | string;
  paymentGraceDays?: number;
  lateFeeContinuePerDay?: number;
  lateFeeLeavePerDay?: number;
  qris?: QrisConfig;
}

export interface PromoConfig {
  promoEnabled: boolean;
  promoLayout: '1-col' | '2-col';
  promoTheme: 'emerald' | 'amber' | 'sky' | 'slate' | 'custom';
  promoFontSize: 'sm' | 'base' | 'lg';
  promoAlign: 'left' | 'center';
  promoBgColor: string;
  promoTextColor: string;
  promoBorderColor: string;
  promoTitle: string;
  promoSubtitle: string;
  promoCol1Title: string;
  promoCol1Body: string;
  promoCol2Title: string;
  promoCol2Body: string;
}

export interface AppearanceConfig {
  uiPalette: 'emerald' | 'ocean' | 'terracotta' | 'sage' | 'rosewood' | 'charcoal';
  uiLayout: 'cove' | 'split' | 'compact' | 'traveloka' | 'tiket' | 'trip' | 'mamikos';
  uiCardStyle: 'default' | 'glass' | 'frost' | 'gradient' | 'elevated' | 'outlined';
  uiRadius: 'soft' | 'round' | 'sharp';
  uiFontStyle: 'editorial' | 'modern' | 'classic';
}

export type MgmDisplayPlacement = 'both' | 'home' | 'tenant';

export interface MgmConfig {
  enabled: boolean;
  rewardType: 'fixed' | 'percent';
  rewardValue: number;
  headline: string;
  description: string;
  displayPlacement?: MgmDisplayPlacement;
}

export type MgmRewardChoice = 'rent_discount' | 'electricity_token';

export interface MgmClaim {
  id: string;
  createdAt: string;
  orderInvoiceId: string;
  newRoom: number;
  newTenantName: string;
  referrerRoom: number;
  referrerName: string;
  referrerPhone: string;
  rewardAmount: number;
  status: 'PENDING' | 'APPLIED' | 'CANCELLED';
  appliedAt?: string;
  appliedBy?: string;
  rewardChoice?: MgmRewardChoice | '';
  chosenAt?: string;
  meterNumber?: string;
  tokenCode?: string;
  tokenSentAt?: string;
  consumedInRenewal?: boolean;
  consumedTrxId?: string;
  adminNote?: string;
}

export interface OrderRecord {
  invoiceId: string;
  createdAt: string;
  expiresAt: string;
  room: number;
  purpose: OrderPurpose;
  email: string;
  name: string;
  phone: string;
  startDate: string;
  months: number;
  payType: string;
  totalAmount: number;
  payAmount: number;
  provider: string;
  status: OrderStatus;
  proofUrl?: string;
  paidAt?: string;
  notes?: string;
}

export type LateFeeMode = 'auto' | 'manual' | 'none';
export type LateFeeRateKind = 'continue' | 'leave' | 'custom';

export interface LateFeeInput {
  mode: LateFeeMode;
  rateKind?: LateFeeRateKind;
  days?: number;
  dailyRate?: number;
  customAmount?: number;
  note?: string;
}

export interface LateFeeSummary {
  mode: LateFeeMode;
  rateKind: LateFeeRateKind;
  daysLateTotal: number;
  chargeableDays: number;
  dailyRate: number;
  amount: number;
  label: string;
  note: string;
  isOverstayOnly: boolean;
  anchorDate: string;
}

export interface PostCheckoutNotice {
  exitedAt: string;
  accessUntil: string;
  daysLeft: number;
  roomNumber: number;
  expired: boolean;
}

export interface UserRecord {
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  phone: string;
  notes?: string;
  isPrimary?: boolean;
  lastLogin?: string;
  rooms?: number[];
  waOnly?: boolean;
  postCheckout?: PostCheckoutNotice | null;
}

export interface FinanceRecord {
  id: string;
  date: string;
  type: FinanceType;
  category: string;
  room: number | string;
  party: string;
  amount: number;
  method: string;
  notes: string;
  recordedBy?: string;
  account?: string;
  toAccount?: string;
  syncRoomPayment?: boolean;
  markRoomOccupied?: boolean;
  forceSyncFullAmount?: boolean;
  roomPaymentMode?: 'renewal' | 'current_bill';
  renewalMonths?: number;
}

export interface AuditLogRecord {
  time: string;
  action: string;
  source: string;
  refId: string;
  admin: string;
  before: string;
  after: string;
  reason: string;
  channel?: string;
  ip?: string;
  device?: string;
}

export interface HistoryRecord {
  id: string;
  date: string;
  room: number;
  email: string;
  category: string;
  periodStart: string;
  periodEnd: string;
  precision: DatePrecision;
  months: number;
  price: number;
  baseTotal: number;
  discount: number;
  netTotal: number;
  paidAmount: number;
  remaining: number;
  method: string;
  notes?: string;
}

export interface WaScheduleRecord {
  id: string;
  name: string;
  zone: 'admin' | 'tenant';
  freq: 'daily' | 'weekly' | 'monthly';
  daySpec: string;
  timeWib: string;
  mode: string;
  message: string;
  active: boolean;
  lastSentAt?: string;
  lastStatus?: string;
}

export interface FeedbackRecord {
  id: string;
  createdAt: string;
  category: string;
  message: string;
  status: 'Baru' | 'Dibaca' | 'Ditindaklanjuti' | string;
  adminNote?: string;
}

export interface RepairRecord {
  id: string;
  date: string;
  room: number;
  title: string;
  detail: string;
  status: 'Baru' | 'Dikerjakan' | 'Selesai';
  cost: number;
  recordedBy?: string;
  updatedAt?: string;
  financeId?: string;
}

export interface AdminDeviceRecord {
  id: string;
  email: string;
  name: string;
  platform: string;
  createdAt: string;
  lastUsedAt: string;
  status: 'Aktif' | 'Dicabut' | 'Kedaluwarsa' | string;
  current?: boolean;
}

export interface AdminSettings
  extends Partial<PromoConfig>,
    Partial<AppearanceConfig>,
    Partial<PaymentConfig> {
  senderName?: string;
  whatsapp?: string;
  emailSubject?: string;
  emailMessage?: string;
  emailFooter?: string;
  renewalLeadDays?: number;
  paymentGraceDays?: number;
  lateFeeContinuePerDay?: number;
  lateFeeLeavePerDay?: number;
  portalVercelUrl?: string;
  rulesPdfUrl?: string;
  ccAllAdmins?: boolean;
  extraCc?: string;
  dokuClientId?: string;
  dokuHasSecret?: boolean;
  tgEnabled?: boolean;
  tgHasToken?: boolean;
  tgTokenMasked?: string;
  tgChatId?: string;
  tgAdminChatIds?: string;
  tgWebAppUrl?: string;
  tgNotifyOrder?: boolean;
  tgNotifyRoom?: boolean;
  tgNotifyFinance?: boolean;
  tgNotifyInvoice?: boolean;
  tgRemindDays?: number;
  tgDailyActive?: boolean;
  tgDailyHour?: number;
  tgPollingActive?: boolean;
  tgOrderRemindActive?: boolean;
  tgOrderRemindBeforeMin?: number;
  fonnteEnabled?: boolean;
  fonnteHasToken?: boolean;
  fonnteTokenMasked?: string;
  fonnteAdminPhone?: string;
  fonnteAdminPhones?: string;
  fonnteAdminGroupId?: string;
  fonnteTenantGroupId?: string;
  fonnteBotEnabled?: boolean;
  fonnteGroupInviteUrl?: string;
  fonnteAutoInviteNewTenant?: boolean;
  fonnteWebhookUrl?: string;
  fonnteLastWebhook?: string;
  fonnteLastStatus?: string;
  fonnteSchedTriggerActive?: boolean;
  fonnteHelpAdmin?: string;
  fonnteHelpGroup?: string;
  fonnteHelpPrivate?: string;
  autoRemindEnabled?: boolean;
  autoRemindActive?: boolean;
  autoRemindHour?: number;
  autoRemindWa?: boolean;
  autoRemindEmail?: boolean;
  autoRemindTg?: boolean;
  autoRemindOffsets?: string;
  roomSales?: RoomSaleRule[];
  mgmEnabled?: boolean;
  mgmRewardType?: 'fixed' | 'percent';
  mgmRewardValue?: number;
  mgmHeadline?: string;
  mgmDescription?: string;
  mgmDisplayPlacement?: MgmDisplayPlacement;
  flashPromo?: FlashPromoConfig;
  mudikTerms?: MudikTermsConfig;
  waCustomCommands?: WaCustomCommand[];
  waMessageTemplates?: Record<string, string>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PublicDataPayload {
  rooms: PublicRoom[];
  promo: Partial<PromoConfig>;
  appearance: Partial<AppearanceConfig>;
  paymentConfig: Partial<PaymentConfig>;
  mgmConfig?: Partial<MgmConfig>;
  flashPromo?: FlashPromoConfig;
  mudikTerms?: MudikTermsConfig;
  whatsapp: string;
  waOtpEnabled: boolean;
  portalVercelUrl?: string;
  rulesPdfUrl?: string;
}

export interface AccountPayload {
  role: UserRole;
  email: string;
  tenantName?: string;
  rooms: RoomRecord[];
  users?: UserRecord[];
  finances?: FinanceRecord[];
  auditLogs?: AuditLogRecord[];
  orders?: OrderRecord[];
  myOrders?: OrderRecord[];
  history?: HistoryRecord[];
  waSchedules?: WaScheduleRecord[];
  feedbacks?: FeedbackRecord[];
  mgmClaims?: MgmClaim[];
  myMgmClaims?: MgmClaim[];
  repairs?: RepairRecord[];
  tenantDeposits?: TenantDepositRecord[];
  settings?: AdminSettings;
  invoiceSettings?: AdminSettings;
  paymentConfig?: Partial<PaymentConfig>;
  postCheckoutNotice?: PostCheckoutNotice | null;
}

/** Complete allowlist of all 63 RPC actions on Code.gs */
export const ALL_RPC_ACTIONS = [
  'ping',
  'getPublicData',
  'getRooms',
  'account',
  'logout',
  'requestCode',
  'verifyCode',
  'saveRoom',
  'saveRoomPrices',
  'saveRoomSales',
  'checkMgmReferrer',
  'applyMgmClaim',
  'checkoutRoom',
  'transferRoom',
  'toggleAutoBillingReminder',
  'previewAutoBillingReminders',
  'runAutoBillingRemindersNow',
  'saveUser',
  'deleteUser',
  'syncRoomTenantsToUsers',
  'saveFinance',
  'deleteFinance',
  'saveTenantDeposit',
  'applyTenantDepositToRoom',
  'deleteTenantDeposit',
  'sendTenantDepositWa',
  'saveSettings',
  'sendTestEmail',
  'sendRoomInvoice',
  'sendRoomWaBotReminder',
  'sendOrderWaBotReminder',
  'requestPlanChange',
  'reviewPlanChange',
  'confirmRenewal',
  'testTelegramBot',
  'detectTelegramChatIds',
  'setupTelegramWebhook',
  'toggleTelegramDailyReminder',
  'runTelegramReminderNow',
  'toggleTelegramPolling',
  'checkTelegramWebhook',
  'toggleTelegramOrderTrigger',
  'runOrderReminderNow',
  'testFonnteOtp',
  'fetchFonnteGroups',
  'sendFonnteGroupAnnouncement',
  'saveWaSchedule',
  'toggleWaScheduleStatus',
  'deleteWaSchedule',
  'runWaScheduleOnce',
  'toggleWaScheduleTrigger',
  'runWaSchedulesCheckNow',
  'getBookingChallenge',
  'createBookingOrder',
  'createTenantPaymentOrder',
  'submitTransferProof',
  'getOrderStatus',
  'cancelOwnBookingOrder',
  'verifyOrderPayment',
  'getDocHtml',
  'checkFeedbackEligibility',
  'submitAnonymousFeedback',
  'updateFeedbackStatus',
  'registerAdminDevice',
  'listAdminDevices',
  'revokeAdminDevice',
  'adminPulse',
  'saveRepair',
  'deleteRepair',
] as const;

export type RpcAction = (typeof ALL_RPC_ACTIONS)[number];

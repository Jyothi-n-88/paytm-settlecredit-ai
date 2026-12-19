export type MerchantTier = 'NEW' | 'TRUSTED';

export type FraudState =
  | 'NORMAL'
  | 'SLOW_DAY_SHIELD'
  | 'CHANNEL_DIVERSION_ALERT'
  | 'FROZEN_NUDGE'
  | 'ENACH_BACKUP';

export interface Merchant {
  _id: string;
  merchantCode: string;
  name: string;
  businessName: string;
  category: string;
  city: string;
  upiHandle: string;
  phone: string;
  dailyAvgSales: number;
  rolling30dVolume: number;
  avgDailyTxns: number;
  slowDayFloor: number;
  pendingSettlement: number;
  bankBalance: number;
  completedCleanCycles: number;
  tier: MerchantTier;
  graceDaysAllowed: 5 | 7;
  creditLimit: number;
  availableLimit: number;
  isFrozen: boolean;
  consecutiveZeroDays: number;
  fraudState: FraudState;
  cashflowHealth: string;
  backupMandateActive: boolean;
  backupMandateAmount: number;
  backupMandateFrequencyDays: number;
  demoScenarioTag?: string;
  activeLoan?: Loan | null;
  latestInvoice?: Invoice | null;
}

export interface DailyTransaction {
  _id: string;
  date: string;
  dateStr: string;
  amount: number;
  txnCount: number;
  refunds: number;
  dayStatus: 'NORMAL' | 'SLOW_DAY' | 'ZERO_TXN';
}

export interface Invoice {
  _id: string;
  merchantId: string;
  merchantCode: string;
  invoiceNumber: string;
  supplierName: string;
  supplierUpi: string;
  supplierCategory: string;
  invoiceAmount: number;
  dueDate: string;
  rawBillText: string;
  verifiedByAI: boolean;
  aiConfidence: number;
  aiReasoning: string;
  payoutLockedToSupplier: boolean;
  status: 'PENDING_VERIFICATION' | 'VERIFIED_LOCKED' | 'DISBURSED_TO_SUPPLIER' | 'REJECTED';
}

export interface Loan {
  _id: string;
  merchantId: string;
  merchantCode: string;
  invoiceId: string;
  lenderPartner: string;
  principal: number;
  flatFeeRate: number;
  flatFee: number;
  totalRepayable: number;
  lenderShare: number;
  paytmShare: number;
  dailyDeductionRate: number;
  repaidAmount: number;
  remainingBalance: number;
  pausedDaysUsed: number;
  graceDaysAllowed: 5 | 7;
  kfsAccepted: boolean;
  kfsAcceptedAt?: string | null;
  effectiveAprPercent: number;
  disbursedToUpi: string;
  utrReference?: string;
  status: 'OFFERED' | 'ACTIVE' | 'FROZEN' | 'ENACH_BACKUP' | 'REPAID';
}

export interface RepaymentLedgerEntry {
  _id: string;
  loanId: string;
  date: string;
  dateStr: string;
  eventType:
    | 'BUSY_DEDUCT'
    | 'SLOW_SHIELD_PAUSE'
    | 'QR_BYPASS_ALERT'
    | 'FREEZE_NUDGE'
    | 'ENACH_PULL'
    | 'REVENUE_SPLIT'
    | 'MANUAL_CATCHUP';
  dailySales: number;
  txnCount: number;
  deductedAmount: number;
  lenderPortion: number;
  paytmPortion: number;
  remainingBalanceAfter: number;
  note: string;
}

export interface CashflowInsight {
  classification: string;
  confidence: number;
  reasoning: string;
  recommendedAction: string;
  aiSource: string;
}

export interface MerchantPulse {
  merchant: Merchant;
  loyalty: {
    tier: MerchantTier;
    graceDaysAllowed: 5 | 7;
    maxSlowShieldDays: number;
    completedCleanCycles: number;
    slowDayFloor: number;
  };
  cashflowInsight: CashflowInsight;
  transactions: DailyTransaction[];
  activeInvoice: Invoice | null;
  invoices: Invoice[];
  activeLoan: Loan | null;
  loans: Loan[];
  ledger: RepaymentLedgerEntry[];
}

export interface KfsSummary {
  lspName: string;
  lenderPartner: string;
  merchantBusinessName: string;
  merchantUpi: string;
  lockedSupplierName: string;
  lockedSupplierUpi: string;
  payoutMode: string;
  principal: number;
  flatFeePercent: number;
  flatFee: number;
  lenderShare: number;
  paytmShare: number;
  totalRepayable: number;
  effectiveAprPercent: number;
  dailyDeductionPercent: number;
  slowDayFloor: number;
  loyaltyTier: MerchantTier;
  graceDaysAllowed: 5 | 7;
  coolingOffHours: number;
  backupMandateSummary: string;
  grievanceOfficer: string;
}

export interface SimulationResponse {
  simulation: {
    mode: string;
    dailySales: number;
    txnCount: number;
    deductedAmount: number;
    eventType: string;
    fraudState: FraudState;
    isFrozen: boolean;
    consecutiveZeroDays: number;
    pausedDaysUsed: number;
    graceDaysAllowed: number;
    remainingBalance: number;
  };
  aiExplanation: {
    mode: string;
    headline: string;
    oneSentenceReason: string;
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    aiSource: string;
  };
  merchant: Merchant;
  loan: Loan;
}

export interface PlatformRevenueStats {
  totalMerchants: number;
  activeLoansCount: number;
  totalDisbursedPrincipal: number;
  totalFlatFees: number;
  totalLenderShare: number;
  totalPaytmShare: number;
  lenderSharePct: number;
  paytmSharePct: number;
  totalRepaid: number;
  totalOutstanding: number;
  slowShieldDaysProtected: number;
  enachPullsExecuted: number;
  frozenMerchantsCount: number;
}

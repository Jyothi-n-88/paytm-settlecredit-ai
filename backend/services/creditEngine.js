/**
 * Deterministic Financial, Slow-Day Shield & QR-Bypass Fraud Engine
 * Enforces all Paytm SettleCredit AI business & RBI LSP guardrails.
 */

export function calculateSlowDayFloor(dailyAvgSales) {
  if (!dailyAvgSales || dailyAvgSales <= 0) return 500;
  // Auto-set at ~22.4% of 30-45 day rolling daily average sales, rounded to ₹100
  return Math.max(500, Math.round((dailyAvgSales * 0.224) / 100) * 100);
}

export function calculateStarterCreditLimit(rolling30dVolume, completedCleanCycles = 0) {
  if (!rolling30dVolume || rolling30dVolume <= 0) return 10000;
  // Starter limit capped at 10-15% of average monthly volume
  const ratio = completedCleanCycles >= 3 ? 0.12 : 0.105;
  return Math.round((rolling30dVolume * ratio) / 1000) * 1000;
}

export function calculateFeeAndSplit(principal) {
  const safePrincipal = Math.max(0, Math.round(Number(principal) || 0));
  const flatFee = Math.round(safePrincipal * 0.03); // 3% flat upfront fee
  const totalRepayable = safePrincipal + flatFee;
  // Exact proportional split: ₹350 Lender (~58.33%) / ₹250 Paytm (~41.67%) per ₹600 fee
  const lenderShare = Math.round(flatFee * (350 / 600));
  const paytmShare = Math.max(0, flatFee - lenderShare);

  return {
    principal: safePrincipal,
    flatFeeRate: 0.03,
    flatFee,
    totalRepayable,
    lenderShare,
    paytmShare,
    lenderPct: 58.3,
    paytmPct: 41.7,
  };
}

export function getLoyaltyConfig(completedCleanCycles = 0, explicitTier = null) {
  const isTrusted = explicitTier === 'TRUSTED' || completedCleanCycles >= 3;
  return {
    tier: isTrusted ? 'TRUSTED' : 'NEW',
    graceDaysAllowed: isTrusted ? 7 : 5,
    maxSlowShieldDays: isTrusted ? 7 : 5,
  };
}

export function buildKfsSummary(merchant, loan, invoice) {
  const feeBreakdown = calculateFeeAndSplit(loan.principal);
  const loyalty = getLoyaltyConfig(merchant.completedCleanCycles, merchant.tier);

  return {
    lspName: 'Paytm (One97 Communications Ltd.) — Lending Service Provider',
    lenderPartner: loan.lenderPartner || 'Suryoday Partner NBFC (via Paytm LSP)',
    merchantBusinessName: merchant.businessName,
    merchantUpi: merchant.upiHandle,
    lockedSupplierName: invoice?.supplierName || 'Verified Supplier',
    lockedSupplierUpi: loan.disbursedToUpi || invoice?.supplierUpi,
    payoutMode: 'DIRECT_TO_SUPPLIER_UPI_LOCKED',
    principal: feeBreakdown.principal,
    flatFeePercent: 3,
    flatFee: feeBreakdown.flatFee,
    lenderShare: feeBreakdown.lenderShare,
    paytmShare: feeBreakdown.paytmShare,
    totalRepayable: feeBreakdown.totalRepayable,
    effectiveAprPercent: loan.effectiveAprPercent || 24.0,
    dailyDeductionPercent: Math.round((loan.dailyDeductionRate || 0.1) * 100),
    slowDayFloor: merchant.slowDayFloor,
    loyaltyTier: loyalty.tier,
    graceDaysAllowed: loyalty.graceDaysAllowed,
    coolingOffHours: 72,
    backupMandateSummary: `UPI AutoPay / e-NACH backup of ₹${(
      merchant.backupMandateAmount || Math.ceil(feeBreakdown.totalRepayable / 6)
    ).toLocaleString('en-IN')} every ${merchant.backupMandateFrequencyDays || 5} days activates only after Day 5+ of zero QR transactions.`,
    grievanceOfficer: 'Paytm LSP Nodal Desk • grievance-lsp@paytm.example',
  };
}

export function evaluateDailySettlement({ merchant, loan, mode, customSales, customTxns, dateStr }) {
  const normalizedMode = String(mode || 'BUSY').toUpperCase();
  const loyalty = getLoyaltyConfig(merchant.completedCleanCycles, merchant.tier);
  const floor = merchant.slowDayFloor || calculateSlowDayFloor(merchant.dailyAvgSales);
  const deductionRate = loan.dailyDeductionRate || 0.1;

  let dailySales = 0;
  let txnCount = 0;
  let dayStatus = 'NORMAL';
  let eventType = 'BUSY_DEDUCT';
  let deductedAmount = 0;
  let note = '';

  if (normalizedMode === 'BUSY') {
    const jitter = 0.96 + (Math.floor(Math.random() * 18) / 100);
    dailySales =
      customSales !== undefined && customSales !== null
        ? Math.max(floor, Math.round(Number(customSales)))
        : Math.round(merchant.dailyAvgSales * jitter);
    txnCount =
      customTxns !== undefined && customTxns !== null
        ? Math.max(1, Math.round(Number(customTxns)))
        : Math.max(12, Math.round(merchant.avgDailyTxns * jitter));

    dayStatus = 'NORMAL';
    merchant.consecutiveZeroDays = 0;

    if (merchant.isFrozen && loan.remainingBalance > 0) {
      // Genuine resumption of QR sales lifts active freeze once settlement resumes
      merchant.isFrozen = false;
      merchant.availableLimit = Math.max(0, merchant.creditLimit - loan.principal);
    }

    const rawDeduction = Math.round(dailySales * deductionRate);
    deductedAmount = Math.min(loan.remainingBalance, rawDeduction);
    loan.repaidAmount += deductedAmount;
    loan.remainingBalance = Math.max(0, loan.remainingBalance - deductedAmount);

    if (loan.remainingBalance === 0) {
      loan.status = 'REPAID';
      merchant.completedCleanCycles += 1;
      const upgraded = getLoyaltyConfig(merchant.completedCleanCycles);
      merchant.tier = upgraded.tier;
      merchant.graceDaysAllowed = upgraded.graceDaysAllowed;
      merchant.availableLimit = merchant.creditLimit;
      merchant.fraudState = 'NORMAL';
      note = `Final 10% deduction ₹${deductedAmount.toLocaleString('en-IN')} from ₹${dailySales.toLocaleString('en-IN')} sales. Loan fully repaid!`;
    } else {
      loan.status = 'ACTIVE';
      merchant.fraudState = 'NORMAL';
      note = `Auto-deducted 10% (₹${deductedAmount.toLocaleString('en-IN')}) from ₹${dailySales.toLocaleString('en-IN')} Paytm QR settlements (${txnCount} txns).`;
    }
    merchant.cashflowHealth = 'HEALTHY_SURPLUS';
  } else if (normalizedMode === 'SLOW') {
    dailySales =
      customSales !== undefined && customSales !== null
        ? Math.min(floor - 1, Math.max(100, Math.round(Number(customSales))))
        : Math.round(floor * 0.72);
    txnCount =
      customTxns !== undefined && customTxns !== null
        ? Math.max(1, Math.round(Number(customTxns)))
        : Math.max(6, Math.round((merchant.avgDailyTxns || 30) * 0.32));

    dayStatus = 'SLOW_DAY';
    merchant.consecutiveZeroDays = 0;

    if (loan.pausedDaysUsed < loyalty.graceDaysAllowed) {
      eventType = 'SLOW_SHIELD_PAUSE';
      deductedAmount = 0;
      loan.pausedDaysUsed += 1;
      merchant.fraudState = 'SLOW_DAY_SHIELD';
      merchant.cashflowHealth = 'HEALTHY_TEMPORARY_GAP';
      note = `Slow-Day Shield (Day ${loan.pausedDaysUsed}/${loyalty.graceDaysAllowed} ${loyalty.tier}): Sales ₹${dailySales.toLocaleString('en-IN')} < ₹${floor.toLocaleString('en-IN')} floor with ${txnCount} txns > 0. ₹0 deducted.`;
    } else {
      eventType = 'BUSY_DEDUCT';
      const rawDeduction = Math.round(dailySales * deductionRate);
      deductedAmount = Math.min(loan.remainingBalance, rawDeduction);
      loan.repaidAmount += deductedAmount;
      loan.remainingBalance = Math.max(0, loan.remainingBalance - deductedAmount);
      merchant.fraudState = 'NORMAL';
      if (loan.remainingBalance === 0) {
        loan.status = 'REPAID';
        merchant.availableLimit = merchant.creditLimit;
      }
      note = `Grace window (${loyalty.graceDaysAllowed}/${loyalty.graceDaysAllowed}) completed. Resumed 10% deduction: ₹${deductedAmount.toLocaleString('en-IN')} on ₹${dailySales.toLocaleString('en-IN')} sales.`;
    }
  } else if (normalizedMode === 'BYPASS') {
    dailySales = 0;
    txnCount = 0;
    dayStatus = 'ZERO_TXN';
    merchant.consecutiveZeroDays += 1;
    const zeroDay = merchant.consecutiveZeroDays;

    if (zeroDay === 1) {
      eventType = 'QR_BYPASS_ALERT';
      deductedAmount = 0;
      merchant.fraudState = 'NORMAL';
      merchant.cashflowHealth = 'DIVERSION_RISK';
      note = `Day 1 of 0 Paytm QR transactions detected (normally ~${merchant.avgDailyTxns} txns/day). Watching 48-hour diversion threshold.`;
    } else if (zeroDay === 2) {
      eventType = 'QR_BYPASS_ALERT';
      deductedAmount = 0;
      merchant.fraudState = 'CHANNEL_DIVERSION_ALERT';
      merchant.cashflowHealth = 'DIVERSION_RISK';
      note = `Day 2 (48h) Channel-Diversion Alert: 0 Paytm QR transactions for 48 consecutive hours. Soft WhatsApp/App check-in sent.`;
    } else if (zeroDay === 3 || zeroDay === 4) {
      eventType = 'FREEZE_NUDGE';
      deductedAmount = 0;
      merchant.isFrozen = true;
      merchant.availableLimit = 0;
      merchant.fraudState = 'FROZEN_NUDGE';
      merchant.cashflowHealth = 'DIVERSION_RISK';
      loan.status = 'FROZEN';
      note = `Day ${zeroDay} QR-Bypass Guardrail: Reusable limit frozen to ₹0. Non-punitive amber nudge issued for ₹1,500 manual UPI catch-up.`;
    } else {
      // Day 5+: Trigger pre-authorized UPI AutoPay / e-NACH backup mandate
      eventType = 'ENACH_PULL';
      merchant.isFrozen = true;
      merchant.availableLimit = 0;
      merchant.fraudState = 'ENACH_BACKUP';
      merchant.cashflowHealth = 'STRESSED';
      loan.status = 'ENACH_BACKUP';

      const scheduledInstallment = merchant.backupMandateAmount || 2575;
      deductedAmount = Math.min(loan.remainingBalance, scheduledInstallment);
      loan.repaidAmount += deductedAmount;
      loan.remainingBalance = Math.max(0, loan.remainingBalance - deductedAmount);

      if (loan.remainingBalance === 0) {
        loan.status = 'REPAID';
      }
      note = `Day ${zeroDay}+ Recovery: Triggered pre-authorized UPI AutoPay / e-NACH backup mandate — pulled ₹${deductedAmount.toLocaleString('en-IN')} micro-installment.`;
    }
  } else {
    throw new Error(`Unsupported simulation mode: ${mode}. Expected BUSY, SLOW, or BYPASS.`);
  }

  return {
    transactionDoc: {
      dateStr,
      amount: dailySales,
      txnCount,
      refunds: 0,
      dayStatus,
    },
    ledgerDoc: {
      dateStr,
      eventType,
      dailySales,
      txnCount,
      deductedAmount,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: loan.remainingBalance,
      note,
    },
    summary: {
      mode: normalizedMode,
      dailySales,
      txnCount,
      deductedAmount,
      eventType,
      fraudState: merchant.fraudState,
      isFrozen: merchant.isFrozen,
      consecutiveZeroDays: merchant.consecutiveZeroDays,
      pausedDaysUsed: loan.pausedDaysUsed,
      graceDaysAllowed: loyalty.graceDaysAllowed,
      remainingBalance: loan.remainingBalance,
    },
  };
}

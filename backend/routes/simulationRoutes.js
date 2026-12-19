import express from 'express';
import Merchant from '../models/Merchant.js';
import Transaction from '../models/Transaction.js';
import Loan from '../models/Loan.js';
import RepaymentLedger from '../models/RepaymentLedger.js';
import { resolveMerchant } from './merchantRoutes.js';
import { evaluateDailySettlement } from '../services/creditEngine.js';
import { explainAnomaly } from '../services/geminiService.js';
import { seedDemoData } from '../seed.js';

const router = express.Router();

// POST /api/simulate/:merchantId/day — Simulate BUSY, SLOW, or BYPASS day
router.post('/simulate/:merchantId/day', async (req, res) => {
  try {
    const { mode = 'BUSY', customSales, customTxns } = req.body || {};
    const normalizedMode = String(mode).toUpperCase();
    if (!['BUSY', 'SLOW', 'BYPASS'].includes(normalizedMode)) {
      return res.status(400).json({ error: 'Invalid mode. Must be BUSY, SLOW, or BYPASS.' });
    }

    const merchant = await resolveMerchant(req.params.merchantId);
    if (!merchant) {
      return res.status(404).json({ error: 'Merchant not found.' });
    }

    const loan = await Loan.findOne({
      merchantId: merchant._id,
      status: { $in: ['ACTIVE', 'FROZEN', 'ENACH_BACKUP'] },
    }).sort({ createdAt: -1 });

    if (!loan) {
      return res.status(400).json({
        error: 'No active loan found for this merchant. Disburse the verified supplier invoice first.',
      });
    }

    // Advance simulated date 1 day past latest transaction so timeline chart progresses cleanly
    const latestTxn = await Transaction.findOne({ merchantId: merchant._id }).sort({ date: -1 });
    const nextDate = latestTxn ? new Date(latestTxn.date) : new Date();
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    nextDate.setUTCHours(12, 0, 0, 0);
    const dateStr = nextDate.toISOString().slice(0, 10);

    const outcome = evaluateDailySettlement({
      merchant,
      loan,
      mode: normalizedMode,
      customSales,
      customTxns,
      dateStr,
    });

    const txn = await Transaction.findOneAndUpdate(
      { merchantId: merchant._id, dateStr },
      {
        $set: {
          merchantId: merchant._id,
          merchantCode: merchant.merchantCode,
          date: nextDate,
          ...outcome.transactionDoc,
        },
      },
      { upsert: true, new: true }
    );

    await merchant.save();
    await loan.save();

    const ledgerEntry = await RepaymentLedger.create({
      loanId: loan._id,
      merchantId: merchant._id,
      merchantCode: merchant.merchantCode,
      date: nextDate,
      ...outcome.ledgerDoc,
    });

    const aiExplanation = await explainAnomaly(merchant, normalizedMode, outcome.summary);

    res.json({
      simulation: outcome.summary,
      aiExplanation,
      transaction: txn,
      ledgerEntry,
      merchant,
      loan,
    });
  } catch (err) {
    console.error('[POST /api/simulate/:merchantId/day] Error:', err.message);
    res.status(400).json({ error: err.message || 'Simulation failed.' });
  }
});

// POST /api/simulate/:merchantId/catchup — Manual ₹1,500 UPI catch-up from Day 3 amber banner
router.post('/simulate/:merchantId/catchup', async (req, res) => {
  try {
    const amount = Math.max(500, Math.round(Number(req.body?.amount || 1500)));
    const merchant = await resolveMerchant(req.params.merchantId);
    if (!merchant) {
      return res.status(404).json({ error: 'Merchant not found.' });
    }

    const loan = await Loan.findOne({
      merchantId: merchant._id,
      status: { $in: ['ACTIVE', 'FROZEN', 'ENACH_BACKUP'] },
    }).sort({ createdAt: -1 });

    if (!loan) {
      return res.status(404).json({ error: 'No active loan found.' });
    }

    const applied = Math.min(loan.remainingBalance, amount);
    loan.repaidAmount += applied;
    loan.remainingBalance = Math.max(0, loan.remainingBalance - applied);
    loan.status = loan.remainingBalance === 0 ? 'REPAID' : 'ACTIVE';
    await loan.save();

    merchant.isFrozen = false;
    merchant.consecutiveZeroDays = 0;
    merchant.fraudState = 'NORMAL';
    merchant.cashflowHealth = 'HEALTHY_TEMPORARY_GAP';
    merchant.availableLimit =
      loan.status === 'REPAID'
        ? merchant.creditLimit
        : Math.max(0, merchant.creditLimit - loan.principal);
    await merchant.save();

    const now = new Date();
    const ledgerEntry = await RepaymentLedger.create({
      loanId: loan._id,
      merchantId: merchant._id,
      merchantCode: merchant.merchantCode,
      date: now,
      dateStr: now.toISOString().slice(0, 10),
      eventType: 'MANUAL_CATCHUP',
      dailySales: 0,
      txnCount: 0,
      deductedAmount: applied,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: loan.remainingBalance,
      note: `Manual UPI catch-up of ₹${applied.toLocaleString('en-IN')} received via amber banner. Credit limit unfrozen.`,
    });

    res.json({ success: true, applied, merchant, loan, ledgerEntry });
  } catch (err) {
    console.error('[POST /api/simulate/:merchantId/catchup] Error:', err.message);
    res.status(400).json({ error: err.message || 'Catch-up payment failed.' });
  }
});

// POST /api/simulate/:merchantId/reset — Reset demo dataset cleanly for live reruns
router.post('/simulate/:merchantId/reset', async (_req, res) => {
  try {
    const counts = await seedDemoData();
    res.json({ success: true, message: 'Demo personas reset cleanly.', counts });
  } catch (err) {
    console.error('[POST /api/simulate/reset] Error:', err.message);
    res.status(500).json({ error: 'Failed to reset demo data.' });
  }
});

// GET /api/platform/revenue — Platform-wide NBFC vs. Paytm LSP revenue & risk telemetry
router.get('/platform/revenue', async (_req, res) => {
  try {
    const [merchants, loans, ledger] = await Promise.all([
      Merchant.find({}).lean(),
      Loan.find({}).lean(),
      RepaymentLedger.find({}).lean(),
    ]);

    const disbursedLoans = loans.filter((l) => l.status !== 'OFFERED');
    const totalDisbursedPrincipal = disbursedLoans.reduce((sum, l) => sum + (l.principal || 0), 0);
    const totalFlatFees = disbursedLoans.reduce((sum, l) => sum + (l.flatFee || 0), 0);
    const totalLenderShare = disbursedLoans.reduce((sum, l) => sum + (l.lenderShare || 0), 0);
    const totalPaytmShare = disbursedLoans.reduce((sum, l) => sum + (l.paytmShare || 0), 0);
    const totalRepaid = disbursedLoans.reduce((sum, l) => sum + (l.repaidAmount || 0), 0);
    const totalOutstanding = disbursedLoans.reduce((sum, l) => sum + (l.remainingBalance || 0), 0);

    const slowShieldDaysProtected = ledger.filter((e) => e.eventType === 'SLOW_SHIELD_PAUSE').length;
    const enachPullsExecuted = ledger.filter((e) => e.eventType === 'ENACH_PULL').length;
    const frozenMerchantsCount = merchants.filter((m) => m.isFrozen).length;

    res.json({
      totalMerchants: merchants.length,
      activeLoansCount: disbursedLoans.filter((l) => l.status !== 'REPAID').length,
      totalDisbursedPrincipal,
      totalFlatFees,
      totalLenderShare,
      totalPaytmShare,
      lenderSharePct: totalFlatFees ? Number(((totalLenderShare / totalFlatFees) * 100).toFixed(1)) : 58.3,
      paytmSharePct: totalFlatFees ? Number(((totalPaytmShare / totalFlatFees) * 100).toFixed(1)) : 41.7,
      totalRepaid,
      totalOutstanding,
      slowShieldDaysProtected,
      enachPullsExecuted,
      frozenMerchantsCount,
    });
  } catch (err) {
    console.error('[GET /api/platform/revenue] Error:', err.message);
    res.status(500).json({ error: 'Failed to aggregate platform revenue.' });
  }
});

export default router;

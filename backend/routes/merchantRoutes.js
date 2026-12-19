import express from 'express';
import mongoose from 'mongoose';
import Merchant from '../models/Merchant.js';
import Transaction from '../models/Transaction.js';
import Invoice from '../models/Invoice.js';
import Loan from '../models/Loan.js';
import RepaymentLedger from '../models/RepaymentLedger.js';
import { classifyCashFlowHealth } from '../services/geminiService.js';
import { calculateSlowDayFloor, getLoyaltyConfig } from '../services/creditEngine.js';

const router = express.Router();

export async function resolveMerchant(idOrCode) {
  if (typeof idOrCode !== 'string' || !idOrCode.trim()) return null;
  const clean = idOrCode.trim();
  if (mongoose.isValidObjectId(clean)) {
    const byId = await Merchant.findById(clean);
    if (byId) return byId;
  }
  return Merchant.findOne({ merchantCode: clean.toUpperCase() });
}

// GET /api/merchants — List Kavita, Suresh, Ramesh with current invoice & loan summary
router.get('/', async (_req, res) => {
  try {
    const merchants = await Merchant.find({}).sort({ createdAt: 1 }).lean();
    const [loans, invoices] = await Promise.all([
      Loan.find({}).sort({ createdAt: -1 }).lean(),
      Invoice.find({}).sort({ createdAt: -1 }).lean(),
    ]);

    const enriched = merchants.map((m) => {
      const mLoans = loans.filter((l) => String(l.merchantId) === String(m._id));
      const activeLoan =
        mLoans.find((l) => ['ACTIVE', 'FROZEN', 'ENACH_BACKUP', 'OFFERED'].includes(l.status)) ||
        mLoans[0] ||
        null;
      const latestInvoice =
        invoices.find((inv) => String(inv.merchantId) === String(m._id)) || null;
      return {
        ...m,
        activeLoan,
        latestInvoice,
      };
    });

    res.json({ merchants: enriched });
  } catch (err) {
    console.error('[GET /api/merchants] Error:', err.message);
    res.status(500).json({ error: 'Failed to load merchants.' });
  }
});

// GET /api/merchants/:id/pulse — Full 30d chart data, auto-set floor, tier badge, loan & ledger
router.get('/:id/pulse', async (req, res) => {
  try {
    const merchant = await resolveMerchant(req.params.id);
    if (!merchant) {
      return res.status(404).json({ error: 'Merchant not found.' });
    }

    const [transactions, invoices, loans, ledger] = await Promise.all([
      Transaction.find({ merchantId: merchant._id }).sort({ date: 1 }).lean(),
      Invoice.find({ merchantId: merchant._id }).sort({ createdAt: -1 }).lean(),
      Loan.find({ merchantId: merchant._id }).sort({ createdAt: -1 }).lean(),
      RepaymentLedger.find({ merchantId: merchant._id }).sort({ date: -1, createdAt: -1 }).lean(),
    ]);

    const activeLoan =
      loans.find((l) => ['ACTIVE', 'FROZEN', 'ENACH_BACKUP', 'OFFERED'].includes(l.status)) ||
      loans[0] ||
      null;
    const activeInvoice =
      (activeLoan &&
        invoices.find((inv) => String(inv._id) === String(activeLoan.invoiceId))) ||
      invoices[0] ||
      null;

    const computedFloor = merchant.slowDayFloor || calculateSlowDayFloor(merchant.dailyAvgSales);
    const loyalty = getLoyaltyConfig(merchant.completedCleanCycles, merchant.tier);
    const cashflowInsight = await classifyCashFlowHealth(merchant, transactions);

    res.json({
      merchant,
      loyalty: {
        ...loyalty,
        completedCleanCycles: merchant.completedCleanCycles,
        slowDayFloor: computedFloor,
      },
      cashflowInsight,
      transactions,
      activeInvoice,
      invoices,
      activeLoan,
      loans,
      ledger,
    });
  } catch (err) {
    console.error('[GET /api/merchants/:id/pulse] Error:', err.message);
    res.status(500).json({ error: 'Failed to load merchant pulse.' });
  }
});

export default router;

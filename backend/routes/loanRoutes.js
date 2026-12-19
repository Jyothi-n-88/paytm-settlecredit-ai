import express from 'express';
import Invoice from '../models/Invoice.js';
import Loan from '../models/Loan.js';
import RepaymentLedger from '../models/RepaymentLedger.js';
import { resolveMerchant } from './merchantRoutes.js';
import { buildKfsSummary, calculateFeeAndSplit } from '../services/creditEngine.js';

const router = express.Router();

// POST /api/loans/kfs — Generate RBI-compliant Key Fact Statement before disbursement
router.post('/kfs', async (req, res) => {
  try {
    const { merchantId, invoiceId, loanId } = req.body || {};
    const merchant = await resolveMerchant(String(merchantId || ''));
    if (!merchant) {
      return res.status(404).json({ error: 'Merchant not found.' });
    }

    let loan = loanId
      ? await Loan.findOne({ _id: String(loanId), merchantId: merchant._id })
      : await Loan.findOne({ merchantId: merchant._id, status: 'OFFERED' }).sort({ createdAt: -1 });

    let invoice = invoiceId
      ? await Invoice.findOne({ _id: String(invoiceId), merchantId: merchant._id })
      : loan
      ? await Invoice.findById(loan.invoiceId)
      : await Invoice.findOne({ merchantId: merchant._id }).sort({ createdAt: -1 });

    if (!invoice) {
      return res.status(404).json({ error: 'No verified supplier invoice found for KFS.' });
    }

    if (!loan) {
      const feeSplit = calculateFeeAndSplit(invoice.invoiceAmount);
      loan = await Loan.create({
        merchantId: merchant._id,
        merchantCode: merchant.merchantCode,
        invoiceId: invoice._id,
        principal: feeSplit.principal,
        flatFeeRate: 0.03,
        flatFee: feeSplit.flatFee,
        totalRepayable: feeSplit.totalRepayable,
        lenderShare: feeSplit.lenderShare,
        paytmShare: feeSplit.paytmShare,
        dailyDeductionRate: 0.1,
        repaidAmount: 0,
        remainingBalance: feeSplit.totalRepayable,
        pausedDaysUsed: 0,
        graceDaysAllowed: merchant.graceDaysAllowed,
        kfsAccepted: false,
        disbursedToUpi: invoice.supplierUpi,
        status: 'OFFERED',
      });
    }

    const kfs = buildKfsSummary(merchant, loan, invoice);
    res.json({ kfs, loanId: loan._id, invoiceId: invoice._id });
  } catch (err) {
    console.error('[POST /api/loans/kfs] Error:', err.message);
    res.status(400).json({ error: err.message || 'Failed to generate Key Fact Statement.' });
  }
});

// POST /api/loans/disburse — Direct-to-Supplier UPI payout after KFS acceptance
router.post('/disburse', async (req, res) => {
  try {
    const { merchantId, invoiceId, loanId, kfsAccepted } = req.body || {};

    if (kfsAccepted !== true) {
      return res.status(400).json({
        error: 'RBI LSP compliance requires explicit Key Fact Statement (KFS) acceptance before disbursement.',
      });
    }

    const merchant = await resolveMerchant(String(merchantId || ''));
    if (!merchant) {
      return res.status(404).json({ error: 'Merchant not found.' });
    }

    if (merchant.isFrozen || merchant.availableLimit <= 0) {
      return res.status(403).json({
        error: 'Credit limit is frozen or exhausted. Disbursement blocked.',
      });
    }

    const loan = loanId
      ? await Loan.findOne({ _id: String(loanId), merchantId: merchant._id })
      : await Loan.findOne({ merchantId: merchant._id, status: 'OFFERED' }).sort({ createdAt: -1 });

    if (!loan) {
      return res.status(404).json({ error: 'No pending loan offer found to disburse.' });
    }
    if (loan.status !== 'OFFERED') {
      return res.status(409).json({ error: `Loan is already in ${loan.status} state.` });
    }

    const invoice = await Invoice.findById(invoiceId || loan.invoiceId);
    if (!invoice || !invoice.payoutLockedToSupplier) {
      return res.status(400).json({
        error: 'Anti-diversion check failed: verified Person B supplier invoice is required.',
      });
    }

    const feeSplit = calculateFeeAndSplit(loan.principal);
    const utrReference = `UTR${Date.now().toString().slice(-10)}PTM`;
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);

    // Lock payout directly to Person B's UPI ID
    invoice.verifiedByAI = true;
    invoice.status = 'DISBURSED_TO_SUPPLIER';
    await invoice.save();

    loan.flatFee = feeSplit.flatFee;
    loan.totalRepayable = feeSplit.totalRepayable;
    loan.lenderShare = feeSplit.lenderShare;
    loan.paytmShare = feeSplit.paytmShare;
    loan.remainingBalance = feeSplit.totalRepayable;
    loan.kfsAccepted = true;
    loan.kfsAcceptedAt = now;
    loan.disbursedToUpi = invoice.supplierUpi;
    loan.utrReference = utrReference;
    loan.status = 'ACTIVE';
    await loan.save();

    merchant.availableLimit = Math.max(0, merchant.creditLimit - loan.principal);
    merchant.cashflowHealth = 'HEALTHY_SURPLUS';
    await merchant.save();

    const revenueLedger = await RepaymentLedger.create({
      loanId: loan._id,
      merchantId: merchant._id,
      merchantCode: merchant.merchantCode,
      date: now,
      dateStr,
      eventType: 'REVENUE_SPLIT',
      dailySales: 0,
      txnCount: 0,
      deductedAmount: 0,
      lenderPortion: feeSplit.lenderShare,
      paytmPortion: feeSplit.paytmShare,
      remainingBalanceAfter: loan.remainingBalance,
      note: `Direct-to-supplier payout ₹${loan.principal.toLocaleString('en-IN')} sent to ${invoice.supplierName} (${invoice.supplierUpi}) [${utrReference}]. 3% flat fee ₹${feeSplit.flatFee} split: ₹${feeSplit.lenderShare} Lender / ₹${feeSplit.paytmShare} Paytm.`,
    });

    res.json({
      success: true,
      utrReference,
      disbursedToSupplier: invoice.supplierName,
      disbursedToUpi: invoice.supplierUpi,
      loan,
      invoice,
      merchant,
      revenueLedger,
    });
  } catch (err) {
    console.error('[POST /api/loans/disburse] Error:', err.message);
    res.status(400).json({ error: err.message || 'Disbursement failed.' });
  }
});

export default router;

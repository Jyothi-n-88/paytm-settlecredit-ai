import express from 'express';
import multer from 'multer';
import Invoice from '../models/Invoice.js';
import Loan from '../models/Loan.js';
import { resolveMerchant } from './merchantRoutes.js';
import { verifySupplierInvoice } from '../services/geminiService.js';
import { calculateFeeAndSplit } from '../services/creditEngine.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported bill file type. Please upload PNG, JPG, WEBP, PDF, or TXT.'));
    }
  },
});

// POST /api/invoices/verify — Person A uploads/submits bill -> AI verifies Person B -> locks UPI payout
router.post('/verify', upload.single('billFile'), async (req, res) => {
  try {
    const {
      merchantId,
      invoiceId,
      rawBillText = '',
      supplierName = '',
      supplierUpi = '',
      invoiceAmount,
      invoiceNumber = '',
      supplierCategory = '',
    } = req.body || {};

    const merchant = await resolveMerchant(String(merchantId || ''));
    if (!merchant) {
      return res.status(404).json({ error: 'Valid merchantId is required.' });
    }

    if (merchant.isFrozen) {
      return res.status(403).json({
        error:
          'Reusable credit limit is frozen to ₹0 due to consecutive zero-transaction days. Please complete a manual UPI catch-up first.',
      });
    }

    let existingInvoice = null;
    if (typeof invoiceId === 'string' && invoiceId.trim()) {
      existingInvoice = await Invoice.findOne({
        _id: invoiceId.trim(),
        merchantId: merchant._id,
      });
    }

    const effectiveRawText =
      String(rawBillText || '').trim() ||
      existingInvoice?.rawBillText ||
      `TAX INVOICE | ${supplierName || 'Shree Ganesh Flour & Dairy Mills'} | UPI: ${
        supplierUpi || 'shreeganesh.mills@okaxis'
      } | Amount: Rs. ${invoiceAmount || 24000}`;

    const aiResult = await verifySupplierInvoice({
      rawBillText: effectiveRawText,
      fileBuffer: req.file?.buffer || null,
      mimeType: req.file?.mimetype || '',
      fallbackHint: {
        supplierName: supplierName || existingInvoice?.supplierName,
        supplierUpi: supplierUpi || existingInvoice?.supplierUpi,
        invoiceAmount: invoiceAmount ? Number(invoiceAmount) : existingInvoice?.invoiceAmount,
        invoiceNumber: invoiceNumber || existingInvoice?.invoiceNumber,
        supplierCategory: supplierCategory || existingInvoice?.supplierCategory,
      },
    });

    // Enforce merchant's credit limit cap
    const approvedPrincipal = Math.min(
      Math.max(100, aiResult.invoiceAmount),
      merchant.creditLimit
    );

    let savedInvoice;
    if (existingInvoice && existingInvoice.status !== 'DISBURSED_TO_SUPPLIER') {
      existingInvoice.supplierName = aiResult.supplierName;
      existingInvoice.supplierUpi = aiResult.supplierUpi;
      existingInvoice.invoiceNumber = aiResult.invoiceNumber;
      existingInvoice.invoiceAmount = approvedPrincipal;
      existingInvoice.supplierCategory = aiResult.supplierCategory;
      existingInvoice.rawBillText = effectiveRawText;
      existingInvoice.verifiedByAI = true;
      existingInvoice.aiConfidence = aiResult.confidence;
      existingInvoice.aiReasoning = aiResult.reasoning;
      existingInvoice.payoutLockedToSupplier = true;
      existingInvoice.status = 'VERIFIED_LOCKED';
      savedInvoice = await existingInvoice.save();
    } else {
      const dueDate = new Date();
      dueDate.setUTCDate(dueDate.getUTCDate() + 1);
      savedInvoice = await Invoice.create({
        merchantId: merchant._id,
        merchantCode: merchant.merchantCode,
        invoiceNumber: aiResult.invoiceNumber,
        supplierName: aiResult.supplierName,
        supplierUpi: aiResult.supplierUpi,
        supplierCategory: aiResult.supplierCategory,
        invoiceAmount: approvedPrincipal,
        dueDate,
        rawBillText: effectiveRawText,
        verifiedByAI: true,
        aiConfidence: aiResult.confidence,
        aiReasoning: aiResult.reasoning,
        payoutLockedToSupplier: true,
        status: 'VERIFIED_LOCKED',
      });
    }

    // Create or update OFFERED loan preview tied strictly to Person B's UPI
    const feeSplit = calculateFeeAndSplit(approvedPrincipal);
    let offeredLoan = await Loan.findOne({
      merchantId: merchant._id,
      invoiceId: savedInvoice._id,
      status: 'OFFERED',
    });

    if (offeredLoan) {
      offeredLoan.principal = feeSplit.principal;
      offeredLoan.flatFee = feeSplit.flatFee;
      offeredLoan.totalRepayable = feeSplit.totalRepayable;
      offeredLoan.lenderShare = feeSplit.lenderShare;
      offeredLoan.paytmShare = feeSplit.paytmShare;
      offeredLoan.remainingBalance = feeSplit.totalRepayable;
      offeredLoan.disbursedToUpi = savedInvoice.supplierUpi;
      await offeredLoan.save();
    } else {
      offeredLoan = await Loan.create({
        merchantId: merchant._id,
        merchantCode: merchant.merchantCode,
        invoiceId: savedInvoice._id,
        principal: feeSplit.principal,
        flatFeeRate: feeSplit.flatFeeRate,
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
        disbursedToUpi: savedInvoice.supplierUpi,
        status: 'OFFERED',
      });
    }

    res.json({
      invoice: savedInvoice,
      offeredLoan,
      aiVerification: aiResult,
      payoutLockMessage: `Payout locked directly to ${savedInvoice.supplierName} (${savedInvoice.supplierUpi}). Zero cash withdrawable by merchant.`,
    });
  } catch (err) {
    console.error('[POST /api/invoices/verify] Error:', err.message);
    res.status(400).json({ error: err.message || 'Invoice verification failed.' });
  }
});

export default router;

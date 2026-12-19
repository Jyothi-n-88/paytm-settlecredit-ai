import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDB } from './config/db.js';
import { seedDemoData } from './seed.js';
import Merchant from './models/Merchant.js';
import Transaction from './models/Transaction.js';
import Invoice from './models/Invoice.js';
import Loan from './models/Loan.js';
import RepaymentLedger from './models/RepaymentLedger.js';
import merchantRoutes from './routes/merchantRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import loanRoutes from './routes/loanRoutes.js';
import simulationRoutes from './routes/simulationRoutes.js';

let bootPromise = null;

export async function seedDemoDataIfEmpty() {
  const merchantCount = await Merchant.countDocuments();
  if (merchantCount === 0) {
    console.log('[Boot] Empty merchants collection detected — running auto-seed...');
    return seedDemoData();
  }
  console.log(`[Boot] Existing data found (${merchantCount} merchants) — skipping auto-seed.`);
  return null;
}

export async function ensureBackendReady() {
  if (!bootPromise) {
    bootPromise = (async () => {
      await connectDB();
      await seedDemoDataIfEmpty();
    })().catch((err) => {
      bootPromise = null;
      throw err;
    });
  }
  return bootPromise;
}

export function createBackendApp({ attachCors = true } = {}) {
  const app = express();

  if (attachCors) {
    app.use(cors());
  }
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', async (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    try {
      await ensureBackendReady();
      const [merchants, transactions, invoices, loans, repayment_ledger] = await Promise.all([
        Merchant.countDocuments(),
        Transaction.countDocuments(),
        Invoice.countDocuments(),
        Loan.countDocuments(),
        RepaymentLedger.countDocuments(),
      ]);

      res.json({
        status: 'ok',
        mongodb: {
          connected: mongoose.connection.readyState === 1,
          database: mongoose.connection.name,
          host: mongoose.connection.host,
        },
        geminiConfigured,
        collections: {
          merchants,
          transactions,
          invoices,
          loans,
          repayment_ledger,
        },
      });
    } catch (err) {
      res.status(503).json({
        status: 'degraded',
        mongodb: {
          connected: false,
          error: err.message,
        },
        geminiConfigured,
        collections: {
          merchants: 0,
          transactions: 0,
          invoices: 0,
          loans: 0,
          repayment_ledger: 0,
        },
      });
    }
  });

  // Ensure DB is connected and auto-seeded before serving data API routes
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureBackendReady();
      next();
    } catch (err) {
      res.status(503).json({
        error: 'Database initialization unavailable',
        detail: err.message,
      });
    }
  });

  app.use('/api/merchants', merchantRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/loans', loanRoutes);
  app.use('/api', simulationRoutes);

  // Multer & validation error handler
  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err.message);
    res.status(err.status || 400).json({ error: err.message || 'Unexpected server error.' });
  });

  return app;
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const PORT = Number(process.env.PORT) || 5000;
  const app = createBackendApp();

  ensureBackendReady()
    .then(() => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`[Backend] Paytm SettleCredit API running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[Backend] Startup failed:', err.message);
      process.exit(1);
    });
}

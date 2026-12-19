import { pathToFileURL } from 'url';
import { connectDB, disconnectDB } from './config/db.js';
import Merchant from './models/Merchant.js';
import Transaction from './models/Transaction.js';
import Invoice from './models/Invoice.js';
import Loan from './models/Loan.js';
import RepaymentLedger from './models/RepaymentLedger.js';

const DEMO_CODES = ['KAVITA_BAKERY', 'SURESH_ELECTRONICS', 'RAMESH_KIRANA'];

function formatDateOffset(daysAgo) {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return {
    date: d,
    dateStr: d.toISOString().slice(0, 10),
  };
}

function build30DayTransactions(merchantId, merchantCode, patternBuilder) {
  const docs = [];
  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const { date, dateStr } = formatDateOffset(daysAgo);
    const dayIndex = 29 - daysAgo; // 0 (oldest) to 29 (today)
    const { amount, txnCount, refunds = 0, dayStatus = 'NORMAL' } = patternBuilder(dayIndex);
    docs.push({
      merchantId,
      merchantCode,
      date,
      dateStr,
      amount,
      txnCount,
      refunds,
      dayStatus,
    });
  }
  return docs;
}

export async function seedDemoData() {
  await connectDB();

  // Idempotent cleanup: remove only the 3 demo personas and their linked documents
  await Promise.all([
    RepaymentLedger.deleteMany({ merchantCode: { $in: DEMO_CODES } }),
    Loan.deleteMany({ merchantCode: { $in: DEMO_CODES } }),
    Invoice.deleteMany({ merchantCode: { $in: DEMO_CODES } }),
    Transaction.deleteMany({ merchantCode: { $in: DEMO_CODES } }),
    Merchant.deleteMany({ merchantCode: { $in: DEMO_CODES } }),
  ]);

  // 1. Insert the 3 Demo Merchants
  const [kavita, suresh, ramesh] = await Merchant.insertMany([
    {
      merchantCode: 'KAVITA_BAKERY',
      name: 'Kavita Devi',
      businessName: "Kavita's Bakery & Snack Stall",
      category: 'Bakery & Snacks',
      city: 'Bengaluru',
      upiHandle: 'kavitabakery@paytm',
      phone: '+91 98450 11223',
      dailyAvgSales: 11000,
      rolling30dVolume: 330000,
      avgDailyTxns: 42,
      slowDayFloor: 2500,
      pendingSettlement: 19500,
      bankBalance: 5500,
      completedCleanCycles: 0,
      tier: 'NEW',
      graceDaysAllowed: 5,
      creditLimit: 35000,
      availableLimit: 35000,
      isFrozen: false,
      consecutiveZeroDays: 0,
      fraudState: 'NORMAL',
      cashflowHealth: 'HEALTHY_TEMPORARY_GAP',
      backupMandateActive: true,
      backupMandateAmount: 4120,
      backupMandateFrequencyDays: 5,
      demoScenarioTag: 'Happy Path — Pre-Disbursement Bill Upload',
    },
    {
      merchantCode: 'SURESH_ELECTRONICS',
      name: 'Suresh Kumar',
      businessName: "Suresh's Electronics & Mobile Shop",
      category: 'Electronics & Mobile Accessories',
      city: 'Bengaluru',
      upiHandle: 'sureshelectronics@paytm',
      phone: '+91 98801 44556',
      dailyAvgSales: 9000,
      rolling30dVolume: 270000,
      avgDailyTxns: 30,
      slowDayFloor: 2000,
      pendingSettlement: 0,
      bankBalance: 14200,
      completedCleanCycles: 1,
      tier: 'NEW',
      graceDaysAllowed: 5,
      creditLimit: 15000,
      availableLimit: 0,
      isFrozen: false,
      consecutiveZeroDays: 0,
      fraudState: 'NORMAL',
      cashflowHealth: 'HEALTHY_SURPLUS',
      backupMandateActive: true,
      backupMandateAmount: 2575,
      backupMandateFrequencyDays: 5,
      demoScenarioTag: 'QR-Bypass Fraud State Machine Demo',
    },
    {
      merchantCode: 'RAMESH_KIRANA',
      name: 'Ramesh Gowda',
      businessName: "Ramesh's Kirana Store",
      category: 'Kirana & Daily Essentials',
      city: 'Bengaluru',
      upiHandle: 'rameshkirana@paytm',
      phone: '+91 99002 77889',
      dailyAvgSales: 10000,
      rolling30dVolume: 300000,
      avgDailyTxns: 56,
      slowDayFloor: 2200,
      pendingSettlement: 8400,
      bankBalance: 22400,
      completedCleanCycles: 4,
      tier: 'TRUSTED',
      graceDaysAllowed: 7,
      creditLimit: 35000,
      availableLimit: 15000,
      isFrozen: false,
      consecutiveZeroDays: 0,
      fraudState: 'SLOW_DAY_SHIELD',
      cashflowHealth: 'HEALTHY_TEMPORARY_GAP',
      backupMandateActive: true,
      backupMandateAmount: 3435,
      backupMandateFrequencyDays: 5,
      demoScenarioTag: 'Loyalty Tier Demo — TRUSTED (7-Day Grace Window)',
    },
  ]);

  // 2. Insert 30 Days of Realistic Transactions per Merchant
  const kavitaPattern = [
    10200, 11400, 9800, 12300, 11900, 13400, 10800, 9600, 11200, 12100,
    10500, 11700, 13200, 9900, 10400, 11600, 12800, 10100, 9700, 11300,
    12500, 10900, 11500, 10300, 9800, 11400, 12600, 10200, 9500, 9400,
  ]; // Sums to 330,000 (avg 11,000/day)
  const kavitaTxns = build30DayTransactions(kavita._id, kavita.merchantCode, (i) => ({
    amount: kavitaPattern[i],
    txnCount: Math.round(kavitaPattern[i] / 260),
    refunds: i % 9 === 0 ? 180 : 0,
    dayStatus: 'NORMAL',
  }));

  const sureshPattern = [
    8600, 9400, 8900, 9700, 9100, 10400, 8300, 8800, 9200, 9500,
    8400, 9100, 10200, 8700, 8900, 9300, 9800, 8500, 8600, 9200,
    9600, 8800, 9100, 8500, 8400, 9000, 9700, 8600, 8200, 8000,
  ]; // Sums to 270,000 (avg 9,000/day, ~30 txns/day)
  const sureshTxns = build30DayTransactions(suresh._id, suresh.merchantCode, (i) => ({
    amount: sureshPattern[i],
    txnCount: Math.round(sureshPattern[i] / 300),
    refunds: i % 10 === 0 ? 250 : 0,
    dayStatus: 'NORMAL',
  }));

  // Ramesh: 25 brisk days (~11,660/day) + last 5 monsoon slow days (< 2,200 floor with txns > 0) = 300,000 total
  const rameshPattern = [
    11200, 11800, 10900, 12100, 11500, 12600, 11400, 10800, 11900, 12300,
    11100, 11700, 12500, 11300, 11600, 12000, 12400, 11200, 11000, 11800,
    12200, 11500, 11900, 11400, 11000, 1850, 1620, 1480, 1910, 1640,
  ]; // Sums to 300,000 (avg 10,000/day)
  const rameshTxns = build30DayTransactions(ramesh._id, ramesh.merchantCode, (i) => {
    const amount = rameshPattern[i];
    const isSlow = amount < 2200;
    return {
      amount,
      txnCount: isSlow ? 11 + (i % 5) : Math.round(amount / 185),
      refunds: 0,
      dayStatus: isSlow ? 'SLOW_DAY' : 'NORMAL',
    };
  });

  await Transaction.insertMany([...kavitaTxns, ...sureshTxns, ...rameshTxns]);

  // 3. Insert Supplier Invoices (Person A uploads bill -> Locked to Person B's UPI)
  const thursdayDue = new Date();
  thursdayDue.setUTCHours(18, 0, 0, 0);
  thursdayDue.setUTCDate(thursdayDue.getUTCDate() + 1);

  const [kavitaInvoice, sureshInvoice, rameshInvoice] = await Invoice.insertMany([
    {
      merchantId: kavita._id,
      merchantCode: kavita.merchantCode,
      invoiceNumber: 'INV-SG-2026-4418',
      supplierName: 'Shree Ganesh Flour & Dairy Mills',
      supplierUpi: 'shreeganesh.mills@okaxis',
      supplierCategory: 'Bakery Raw Materials (Maida, Butter, Milk)',
      invoiceAmount: 24000,
      dueDate: thursdayDue,
      rawBillText:
        'TAX INVOICE #INV-SG-2026-4418 | Shree Ganesh Flour & Dairy Mills | Bengaluru | Pay via UPI: shreeganesh.mills@okaxis | Total Payable: Rs. 24,000.00 | Due: Thursday',
      verifiedByAI: false,
      aiConfidence: 0,
      aiReasoning: 'Awaiting merchant bill verification & KFS acceptance.',
      payoutLockedToSupplier: true,
      status: 'PENDING_VERIFICATION',
    },
    {
      merchantId: suresh._id,
      merchantCode: suresh.merchantCode,
      invoiceNumber: 'INV-MM-2026-9082',
      supplierName: 'Metro Mobile Accessories Hub',
      supplierUpi: 'metromobile.dist@okicici',
      supplierCategory: 'Chargers, Cables & Display Spares',
      invoiceAmount: 15000,
      dueDate: formatDateOffset(5).date,
      rawBillText:
        'GST INVOICE #INV-MM-2026-9082 | Metro Mobile Accessories Hub | SP Road Bengaluru | UPI: metromobile.dist@okicici | Amount: Rs. 15,000',
      verifiedByAI: true,
      aiConfidence: 0.98,
      aiReasoning:
        'Verified wholesale electronics distributor UPI handle and exact ₹15,000 invoice total.',
      payoutLockedToSupplier: true,
      status: 'DISBURSED_TO_SUPPLIER',
    },
    {
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      invoiceNumber: 'INV-AG-2026-7731',
      supplierName: 'Annapurna Wholesale Grains',
      supplierUpi: 'annapurna.grains@oksbi',
      supplierCategory: 'Staples, Pulses & Cooking Oil',
      invoiceAmount: 20000,
      dueDate: formatDateOffset(9).date,
      rawBillText:
        'WHOLESALE BILL #INV-AG-2026-7731 | Annapurna Wholesale Grains | Yeshwanthpur APMC | UPI: annapurna.grains@oksbi | Net Payable: Rs. 20,000',
      verifiedByAI: true,
      aiConfidence: 0.99,
      aiReasoning:
        'Verified repeat APMC kirana supplier and exact ₹20,000 stock invoice.',
      payoutLockedToSupplier: true,
      status: 'DISBURSED_TO_SUPPLIER',
    },
  ]);

  // 4. Insert Loans (3% Flat Fee + Exact Lender/Paytm Revenue Split)
  const [kavitaLoan, sureshLoan, rameshLoan] = await Loan.insertMany([
    {
      merchantId: kavita._id,
      merchantCode: kavita.merchantCode,
      invoiceId: kavitaInvoice._id,
      lenderPartner: 'Suryoday Partner NBFC (via Paytm LSP)',
      principal: 24000,
      flatFeeRate: 0.03,
      flatFee: 720,
      totalRepayable: 24720,
      lenderShare: 420,
      paytmShare: 300,
      dailyDeductionRate: 0.1,
      repaidAmount: 0,
      remainingBalance: 24720,
      pausedDaysUsed: 0,
      graceDaysAllowed: 5,
      kfsAccepted: false,
      kfsAcceptedAt: null,
      effectiveAprPercent: 24.0,
      disbursedToUpi: 'shreeganesh.mills@okaxis',
      utrReference: '',
      status: 'OFFERED',
    },
    {
      merchantId: suresh._id,
      merchantCode: suresh.merchantCode,
      invoiceId: sureshInvoice._id,
      lenderPartner: 'Axis Partner NBFC (via Paytm LSP)',
      principal: 15000,
      flatFeeRate: 0.03,
      flatFee: 450,
      totalRepayable: 15450,
      lenderShare: 263,
      paytmShare: 187,
      dailyDeductionRate: 0.1,
      repaidAmount: 2575,
      remainingBalance: 12875,
      pausedDaysUsed: 0,
      graceDaysAllowed: 5,
      kfsAccepted: true,
      kfsAcceptedAt: formatDateOffset(5).date,
      effectiveAprPercent: 24.0,
      disbursedToUpi: 'metromobile.dist@okicici',
      utrReference: 'UTR604198223104',
      status: 'ACTIVE',
    },
    {
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      invoiceId: rameshInvoice._id,
      lenderPartner: 'Suryoday Partner NBFC (via Paytm LSP)',
      principal: 20000,
      flatFeeRate: 0.03,
      flatFee: 600,
      totalRepayable: 20600,
      lenderShare: 350,
      paytmShare: 250,
      dailyDeductionRate: 0.1,
      repaidAmount: 4200,
      remainingBalance: 16400,
      pausedDaysUsed: 5,
      graceDaysAllowed: 7,
      kfsAccepted: true,
      kfsAcceptedAt: formatDateOffset(9).date,
      effectiveAprPercent: 24.0,
      disbursedToUpi: 'annapurna.grains@oksbi',
      utrReference: 'UTR604187119002',
      status: 'ACTIVE',
    },
  ]);

  // 5. Insert Repayment Ledger Events (Sales-linked deductions, Slow-Day Shield pauses & revenue splits)
  await RepaymentLedger.insertMany([
    // Suresh's initial revenue split + 3 normal daily 10% deductions (total ₹2,575 repaid, ₹12,875 left)
    {
      loanId: sureshLoan._id,
      merchantId: suresh._id,
      merchantCode: suresh.merchantCode,
      date: formatDateOffset(5).date,
      dateStr: formatDateOffset(5).dateStr,
      eventType: 'REVENUE_SPLIT',
      dailySales: 0,
      txnCount: 0,
      deductedAmount: 0,
      lenderPortion: 263,
      paytmPortion: 187,
      remainingBalanceAfter: 15450,
      note: 'Direct-to-supplier payout ₹15,000 to metromobile.dist@okicici. 3% flat fee ₹450 split: ₹263 Lender / ₹187 Paytm.',
    },
    {
      loanId: sureshLoan._id,
      merchantId: suresh._id,
      merchantCode: suresh.merchantCode,
      date: formatDateOffset(3).date,
      dateStr: formatDateOffset(3).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 9700,
      txnCount: 32,
      deductedAmount: 970,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 14480,
      note: 'Auto-deducted 10% of ₹9,700 daily Paytm QR settlements.',
    },
    {
      loanId: sureshLoan._id,
      merchantId: suresh._id,
      merchantCode: suresh.merchantCode,
      date: formatDateOffset(2).date,
      dateStr: formatDateOffset(2).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 8600,
      txnCount: 29,
      deductedAmount: 860,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 13620,
      note: 'Auto-deducted 10% of ₹8,600 daily Paytm QR settlements.',
    },
    {
      loanId: sureshLoan._id,
      merchantId: suresh._id,
      merchantCode: suresh.merchantCode,
      date: formatDateOffset(1).date,
      dateStr: formatDateOffset(1).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 7450,
      txnCount: 25,
      deductedAmount: 745,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 12875,
      note: 'Auto-deducted 10% of ₹7,450 daily Paytm QR settlements.',
    },

    // Ramesh's revenue split + 4 busy deductions + 5 consecutive Slow-Day Shield pauses (TRUSTED 7-day grace)
    {
      loanId: rameshLoan._id,
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      date: formatDateOffset(9).date,
      dateStr: formatDateOffset(9).dateStr,
      eventType: 'REVENUE_SPLIT',
      dailySales: 0,
      txnCount: 0,
      deductedAmount: 0,
      lenderPortion: 350,
      paytmPortion: 250,
      remainingBalanceAfter: 20600,
      note: 'Direct-to-supplier payout ₹20,000 to annapurna.grains@oksbi. 3% flat fee ₹600 split: ₹350 Lender / ₹250 Paytm.',
    },
    {
      loanId: rameshLoan._id,
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      date: formatDateOffset(8).date,
      dateStr: formatDateOffset(8).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 11500,
      txnCount: 62,
      deductedAmount: 1150,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 19450,
      note: 'Auto-deducted 10% of ₹11,500 daily Paytm QR settlements.',
    },
    {
      loanId: rameshLoan._id,
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      date: formatDateOffset(7).date,
      dateStr: formatDateOffset(7).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 10900,
      txnCount: 59,
      deductedAmount: 1090,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 18360,
      note: 'Auto-deducted 10% of ₹10,900 daily Paytm QR settlements.',
    },
    {
      loanId: rameshLoan._id,
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      date: formatDateOffset(6).date,
      dateStr: formatDateOffset(6).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 10200,
      txnCount: 55,
      deductedAmount: 1020,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 17340,
      note: 'Auto-deducted 10% of ₹10,200 daily Paytm QR settlements.',
    },
    {
      loanId: rameshLoan._id,
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      date: formatDateOffset(5).date,
      dateStr: formatDateOffset(5).dateStr,
      eventType: 'BUSY_DEDUCT',
      dailySales: 9400,
      txnCount: 51,
      deductedAmount: 940,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 16400,
      note: 'Auto-deducted 10% of ₹9,400 daily Paytm QR settlements.',
    },
    // 5 Slow-Day Shield pauses (sales < ₹2,200 floor, txns > 0) — TRUSTED tier allows up to 7 days!
    ...[
      { daysAgo: 4, sales: 1850, txns: 11, dayNum: 1 },
      { daysAgo: 3, sales: 1620, txns: 12, dayNum: 2 },
      { daysAgo: 2, sales: 1480, txns: 13, dayNum: 3 },
      { daysAgo: 1, sales: 1910, txns: 14, dayNum: 4 },
      { daysAgo: 0, sales: 1640, txns: 15, dayNum: 5 },
    ].map((d) => ({
      loanId: rameshLoan._id,
      merchantId: ramesh._id,
      merchantCode: ramesh.merchantCode,
      date: formatDateOffset(d.daysAgo).date,
      dateStr: formatDateOffset(d.daysAgo).dateStr,
      eventType: 'SLOW_SHIELD_PAUSE',
      dailySales: d.sales,
      txnCount: d.txns,
      deductedAmount: 0,
      lenderPortion: 0,
      paytmPortion: 0,
      remainingBalanceAfter: 16400,
      note: `Slow-Day Shield (Day ${d.dayNum}/7 TRUSTED): Sales ₹${d.sales} < ₹2,200 floor with ${d.txns} txns > 0. ₹0 deducted.`,
    })),
  ]);

  const counts = {
    merchants: await Merchant.countDocuments(),
    transactions: await Transaction.countDocuments(),
    invoices: await Invoice.countDocuments(),
    loans: await Loan.countDocuments(),
    repayment_ledger: await RepaymentLedger.countDocuments(),
  };

  console.log('\n[Seed] Idempotent demo seed completed successfully.');
  console.log('[Seed] Collection Document Counts:');
  console.table(counts);
  console.log(
    `[Seed] Seeded personas: ${kavita.businessName} (OFFERED ₹24,000), ${suresh.businessName} (ACTIVE ₹15,000), ${ramesh.businessName} (TRUSTED 7-day grace ₹20,000).`
  );

  return counts;
}

// Run directly if executed via `node seed.js` or `npm run seed`
const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  seedDemoData()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Failed:', err.message);
      await disconnectDB();
      process.exit(1);
    });
}

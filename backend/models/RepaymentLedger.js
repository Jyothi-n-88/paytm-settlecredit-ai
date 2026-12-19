import mongoose from 'mongoose';

const repaymentLedgerSchema = new mongoose.Schema(
  {
    loanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Loan',
      required: true,
      index: true,
    },
    merchantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Merchant',
      required: true,
      index: true,
    },
    merchantCode: {
      type: String,
      required: true,
      index: true,
      uppercase: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    dateStr: {
      type: String,
      required: true,
    },
    eventType: {
      type: String,
      enum: [
        'BUSY_DEDUCT',
        'SLOW_SHIELD_PAUSE',
        'QR_BYPASS_ALERT',
        'FREEZE_NUDGE',
        'ENACH_PULL',
        'REVENUE_SPLIT',
        'MANUAL_CATCHUP',
      ],
      required: true,
    },
    dailySales: {
      type: Number,
      default: 0,
      min: 0,
    },
    txnCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deductedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lenderPortion: {
      type: Number,
      default: 0,
      min: 0,
    },
    paytmPortion: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingBalanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    note: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'repayment_ledger',
  }
);

const RepaymentLedger =
  mongoose.models.RepaymentLedger ||
  mongoose.model('RepaymentLedger', repaymentLedgerSchema);
export default RepaymentLedger;

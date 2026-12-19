import mongoose from 'mongoose';

const loanSchema = new mongoose.Schema(
  {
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
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
    },
    lenderPartner: {
      type: String,
      default: 'Suryoday / Axis Partner NBFC (Paytm LSP)',
    },
    principal: {
      type: Number,
      required: true,
      min: 1,
    },
    flatFeeRate: {
      type: Number,
      default: 0.03,
    },
    flatFee: {
      type: Number,
      required: true,
      min: 0,
    },
    totalRepayable: {
      type: Number,
      required: true,
      min: 1,
    },
    lenderShare: {
      type: Number,
      required: true,
      min: 0,
    },
    paytmShare: {
      type: Number,
      required: true,
      min: 0,
    },
    dailyDeductionRate: {
      type: Number,
      default: 0.1,
    },
    repaidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingBalance: {
      type: Number,
      required: true,
      min: 0,
    },
    pausedDaysUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    graceDaysAllowed: {
      type: Number,
      enum: [5, 7],
      default: 5,
    },
    kfsAccepted: {
      type: Boolean,
      default: false,
    },
    kfsAcceptedAt: {
      type: Date,
      default: null,
    },
    effectiveAprPercent: {
      type: Number,
      default: 24.5,
    },
    disbursedToUpi: {
      type: String,
      required: true,
      trim: true,
    },
    utrReference: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['OFFERED', 'ACTIVE', 'FROZEN', 'ENACH_BACKUP', 'REPAID'],
      default: 'OFFERED',
    },
  },
  {
    timestamps: true,
    collection: 'loans',
  }
);

const Loan = mongoose.models.Loan || mongoose.model('Loan', loanSchema);
export default Loan;

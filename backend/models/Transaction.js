import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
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
    date: {
      type: Date,
      required: true,
      index: true,
    },
    dateStr: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    txnCount: {
      type: Number,
      required: true,
      min: 0,
    },
    refunds: {
      type: Number,
      default: 0,
      min: 0,
    },
    dayStatus: {
      type: String,
      enum: ['NORMAL', 'SLOW_DAY', 'ZERO_TXN'],
      default: 'NORMAL',
    },
  },
  {
    timestamps: true,
    collection: 'transactions',
  }
);

transactionSchema.index({ merchantId: 1, dateStr: 1 }, { unique: true });

const Transaction =
  mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);
export default Transaction;

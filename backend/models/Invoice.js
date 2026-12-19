import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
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
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    supplierName: {
      type: String,
      required: true,
      trim: true,
    },
    supplierUpi: {
      type: String,
      required: true,
      trim: true,
    },
    supplierCategory: {
      type: String,
      default: 'Wholesale Inventory',
      trim: true,
    },
    invoiceAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    rawBillText: {
      type: String,
      default: '',
    },
    verifiedByAI: {
      type: Boolean,
      default: false,
    },
    aiConfidence: {
      type: Number,
      default: 0,
      min: 0,
      max: 1,
    },
    aiReasoning: {
      type: String,
      default: '',
    },
    payoutLockedToSupplier: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['PENDING_VERIFICATION', 'VERIFIED_LOCKED', 'DISBURSED_TO_SUPPLIER', 'REJECTED'],
      default: 'PENDING_VERIFICATION',
    },
  },
  {
    timestamps: true,
    collection: 'invoices',
  }
);

const Invoice = mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema);
export default Invoice;

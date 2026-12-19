import mongoose from 'mongoose';

const merchantSchema = new mongoose.Schema(
  {
    merchantCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      default: 'Bengaluru',
      trim: true,
    },
    upiHandle: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    dailyAvgSales: {
      type: Number,
      required: true,
      min: 0,
    },
    rolling30dVolume: {
      type: Number,
      required: true,
      min: 0,
    },
    avgDailyTxns: {
      type: Number,
      required: true,
      min: 0,
    },
    slowDayFloor: {
      type: Number,
      required: true,
      min: 0,
    },
    pendingSettlement: {
      type: Number,
      default: 0,
      min: 0,
    },
    bankBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedCleanCycles: {
      type: Number,
      default: 0,
      min: 0,
    },
    tier: {
      type: String,
      enum: ['NEW', 'TRUSTED'],
      default: 'NEW',
    },
    graceDaysAllowed: {
      type: Number,
      enum: [5, 7],
      default: 5,
    },
    creditLimit: {
      type: Number,
      required: true,
      min: 0,
    },
    availableLimit: {
      type: Number,
      required: true,
      min: 0,
    },
    isFrozen: {
      type: Boolean,
      default: false,
    },
    consecutiveZeroDays: {
      type: Number,
      default: 0,
      min: 0,
    },
    fraudState: {
      type: String,
      enum: [
        'NORMAL',
        'SLOW_DAY_SHIELD',
        'CHANNEL_DIVERSION_ALERT',
        'FROZEN_NUDGE',
        'ENACH_BACKUP',
      ],
      default: 'NORMAL',
    },
    cashflowHealth: {
      type: String,
      enum: ['HEALTHY_TEMPORARY_GAP', 'HEALTHY_SURPLUS', 'DIVERSION_RISK', 'STRESSED'],
      default: 'HEALTHY_TEMPORARY_GAP',
    },
    backupMandateActive: {
      type: Boolean,
      default: true,
    },
    backupMandateAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    backupMandateFrequencyDays: {
      type: Number,
      default: 5,
      min: 1,
    },
    demoScenarioTag: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'merchants',
  }
);

const Merchant = mongoose.models.Merchant || mongoose.model('Merchant', merchantSchema);
export default Merchant;

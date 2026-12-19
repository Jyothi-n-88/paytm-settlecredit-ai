import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Shield,
  ShieldAlert,
  Umbrella,
} from 'lucide-react';
import type { Loan, Merchant } from '../types/credit';

interface FraudStateBannerProps {
  merchant: Merchant;
  activeLoan: Loan | null;
  onPayCatchup: () => void;
  catchupLoading: boolean;
}

export const FraudStateBanner: React.FC<FraudStateBannerProps> = ({
  merchant,
  activeLoan,
  onPayCatchup,
  catchupLoading,
}) => {
  const pausedUsed = activeLoan?.pausedDaysUsed ?? 0;
  const graceAllowed = merchant.graceDaysAllowed ?? 5;
  const zeroDays = merchant.consecutiveZeroDays ?? 0;

  if (merchant.fraudState === 'ENACH_BACKUP' || activeLoan?.status === 'ENACH_BACKUP') {
    return (
      <div
        role="status"
        className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-red-900 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="text-sm font-semibold">
              Backup e-NACH Mandate Active · ₹
              {(merchant.backupMandateAmount || 2575).toLocaleString('en-IN')} /{' '}
              {merchant.backupMandateFrequencyDays || 5} days
            </p>
            <p className="mt-0.5 text-xs text-red-700">
              {zeroDays} consecutive days with 0 Paytm QR transactions triggered pre-authorized UPI
              AutoPay recovery. Reusable limit remains frozen at ₹0.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onPayCatchup}
          disabled={catchupLoading}
          className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-50"
        >
          {catchupLoading ? 'Processing...' : 'Pay ₹1,500 Manual Catch-Up'}
        </button>
      </div>
    );
  }

  if (merchant.fraudState === 'FROZEN_NUDGE' || merchant.isFrozen) {
    return (
      <div
        role="status"
        className="flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-amber-950 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-semibold">
              Credit Line Frozen at ₹0 · Day {zeroDays} QR-Bypass Guardrail
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              No Paytm QR activity detected for {zeroDays} days. Settle a quick manual UPI catch-up
              to restore standing before Day 5 e-NACH backup triggers.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onPayCatchup}
          disabled={catchupLoading}
          className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
        >
          {catchupLoading ? 'Processing...' : 'Pay ₹1,500 Manual Catch-Up'}
        </button>
      </div>
    );
  }

  if (merchant.fraudState === 'CHANNEL_DIVERSION_ALERT' || zeroDays === 2) {
    return (
      <div
        role="status"
        className="flex flex-col justify-between gap-3 rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3.5 text-yellow-950 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-yellow-700" />
          <div>
            <p className="text-sm font-semibold">
              Channel-Diversion Alert · 0 Paytm QR txns for 48 hrs (Day 2)
            </p>
            <p className="mt-0.5 text-xs text-yellow-800">
              Shop normally averages ~{merchant.avgDailyTxns} txns/day. Soft reminder sent — credit
              freezes to ₹0 on Day 3 if Paytm QR remains inactive.
            </p>
          </div>
        </div>
        <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-yellow-800">
          Grace Window: {graceAllowed} Days ({merchant.tier})
        </span>
      </div>
    );
  }

  if (merchant.fraudState === 'SLOW_DAY_SHIELD') {
    return (
      <div
        role="status"
        className="flex flex-col justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3.5 text-teal-950 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <Umbrella className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <div>
            <p className="text-sm font-semibold">
              Slow-Day Shield Active · ₹0 deducted today · Pause Day {pausedUsed} of {graceAllowed}
            </p>
            <p className="mt-0.5 text-xs text-teal-800">
              Daily sales fell below your ₹{merchant.slowDayFloor.toLocaleString('en-IN')} floor with
              live QR footfall (&gt; 0 txns). Your {merchant.tier} tier protects up to {graceAllowed}{' '}
              slow days penalty-free.
            </p>
          </div>
        </div>
        <span className="font-mono-num shrink-0 whitespace-nowrap text-xs font-semibold text-teal-800">
          {graceAllowed - pausedUsed} grace day(s) left
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-col justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-emerald-950 sm:flex-row sm:items-center"
    >
      <div className="flex items-center gap-2.5">
        {zeroDays === 1 ? (
          <Shield className="h-4 w-4 shrink-0 text-amber-600" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        )}
        <p className="text-xs font-medium sm:text-sm">
          {zeroDays === 1
            ? 'Day 1 Zero-Txn Watch: 0 Paytm QR txns recorded today — monitoring 48h channel-diversion threshold.'
            : activeLoan?.status === 'OFFERED'
            ? `Cash-flow gap auto-detected: ₹${activeLoan.principal.toLocaleString('en-IN')} Thursday supplier bill exceeds ₹${merchant.bankBalance.toLocaleString('en-IN')} bank balance while ₹${merchant.pendingSettlement.toLocaleString('en-IN')} settles.`
            : `Nominal Operation · 10% auto-repayment active above ₹${merchant.slowDayFloor.toLocaleString('en-IN')} Slow-Day floor.`}
        </p>
      </div>
      <span className="font-mono-num shrink-0 whitespace-nowrap text-xs font-medium text-emerald-800">
        {merchant.completedCleanCycles} clean cycle(s) · {graceAllowed}-day shield
      </span>
    </div>
  );
};

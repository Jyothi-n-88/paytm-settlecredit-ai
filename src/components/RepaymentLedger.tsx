import React from 'react';
import {
  CloudRain,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type { Loan, Merchant, RepaymentLedgerEntry, SimulationResponse } from '../types/credit';

interface RepaymentLedgerProps {
  merchant: Merchant;
  activeLoan: Loan | null;
  ledger: RepaymentLedgerEntry[];
  lastSimulation: SimulationResponse | null;
  simulatingMode: string | null;
  onSimulate: (mode: 'BUSY' | 'SLOW' | 'BYPASS') => void;
  onReset: () => void;
  resetting: boolean;
}

const EVENT_BADGE_MAP: Record<string, { label: string; classes: string }> = {
  BUSY_DEDUCT: { label: '10% Auto-Deduct', classes: 'bg-emerald-50 text-emerald-700' },
  SLOW_SHIELD_PAUSE: { label: 'Slow-Day Shield', classes: 'bg-teal-50 text-teal-700' },
  QR_BYPASS_ALERT: { label: 'QR-Bypass Alert', classes: 'bg-yellow-50 text-yellow-800' },
  FREEZE_NUDGE: { label: 'Frozen + Nudge', classes: 'bg-amber-50 text-amber-800' },
  ENACH_PULL: { label: 'e-NACH Backup', classes: 'bg-red-50 text-red-700' },
  REVENUE_SPLIT: { label: 'Disbursal Split', classes: 'bg-sky-50 text-[#002970]' },
  MANUAL_CATCHUP: { label: 'Manual Catch-Up', classes: 'bg-indigo-50 text-indigo-700' },
};

export const RepaymentLedger: React.FC<RepaymentLedgerProps> = ({
  merchant,
  activeLoan,
  ledger,
  lastSimulation,
  simulatingMode,
  onSimulate,
  onReset,
  resetting,
}) => {
  const canSimulate = Boolean(activeLoan && activeLoan.status !== 'OFFERED' && activeLoan.remainingBalance > 0);

  return (
    <div className="space-y-4">
      {/* Live Day Simulator Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Day &amp; Fraud State Simulator
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Test sales-linked 10% deduction, Slow-Day Shield, or 6-step QR-Bypass recovery
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            disabled={resetting}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {resetting ? 'Resetting...' : 'Reset Persona'}
          </button>
        </div>

        <div className="mt-3.5">
          <p className="mb-2 text-[11px] font-medium text-slate-400">
            Demo Fast-Forward Controls (Not shown to merchants)
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onSimulate('BUSY')}
              disabled={!canSimulate || Boolean(simulatingMode)}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <TrendingUp className="h-4 w-4 shrink-0" />
              <span>{simulatingMode === 'BUSY' ? 'Simulating...' : 'Simulate Busy Day'}</span>
            </button>

            <button
              type="button"
              onClick={() => onSimulate('SLOW')}
              disabled={!canSimulate || Boolean(simulatingMode)}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CloudRain className="h-4 w-4 shrink-0" />
              <span>
                {simulatingMode === 'SLOW' ? 'Simulating...' : 'Simulate Slow Rainy Day'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSimulate('BYPASS')}
              disabled={!canSimulate || Boolean(simulatingMode)}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                {simulatingMode === 'BYPASS' ? 'Simulating...' : 'Simulate QR Bypass / 0 Sales'}
              </span>
            </button>
          </div>
        </div>

        {!canSimulate && (
          <p className="mt-2.5 text-xs text-slate-500">
            {activeLoan?.status === 'OFFERED'
              ? 'Verify the supplier invoice and accept the KFS above to disburse the loan before simulating daily repayments.'
              : 'Loan fully repaid! Click Reset Persona to run another demo cycle.'}
          </p>
        )}

        {lastSimulation && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {lastSimulation.aiExplanation.headline}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  lastSimulation.aiExplanation.aiSource === 'gemini-api'
                    ? 'border-sky-200 bg-sky-50 text-[#002970]'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {lastSimulation.aiExplanation.aiSource === 'gemini-api'
                  ? 'Gemini AI'
                  : 'deterministic-fallback'}
              </span>
            </div>
            <p className="mt-1 text-slate-700">
              {lastSimulation.aiExplanation.oneSentenceReason}
            </p>
          </div>
        )}
      </div>

      {/* Repayment Ledger Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Automated Repayment Ledger
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {merchant.tier === 'TRUSTED' ? 'TRUSTED 7-day' : 'NEW 5-day'} grace window ·{' '}
              {activeLoan?.pausedDaysUsed ?? 0}/{merchant.graceDaysAllowed} shield days used
            </p>
          </div>
          {activeLoan && (
            <span className="font-mono-num text-xs font-semibold text-[#002970]">
              Repaid ₹{activeLoan.repaidAmount.toLocaleString('en-IN')} / ₹
              {activeLoan.totalRepayable.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        {ledger.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No repayment events yet. Once the supplier invoice is disbursed via KFS, daily 10%
            settlement deductions and Slow-Day Shield entries appear here.
          </div>
        ) : (
          <div className="mt-3 max-w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 pr-2">Event</th>
                  <th className="hidden py-2 pr-2 text-right sm:table-cell">QR Sales</th>
                  <th className="py-2 pr-2 text-right">Deducted</th>
                  <th className="py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.slice(0, 14).map((row) => {
                  const badge = EVENT_BADGE_MAP[row.eventType] || {
                    label: row.eventType,
                    classes: 'bg-slate-100 text-slate-700',
                  };
                  return (
                    <tr key={row._id} className="hover:bg-slate-50/70">
                      <td className="font-mono-num whitespace-nowrap py-2.5 pr-2 text-slate-600">
                        {row.dateStr.slice(5)}
                      </td>
                      <td className="min-w-0 py-2.5 pr-2">
                        <span
                          className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <p className="mt-0.5 line-clamp-1 max-w-[160px] text-[11px] text-slate-500 sm:max-w-[230px]">
                          {row.note}
                        </p>
                      </td>
                      <td className="font-mono-num hidden whitespace-nowrap py-2.5 pr-2 text-right text-slate-700 sm:table-cell">
                        {row.dailySales > 0
                          ? `₹${row.dailySales.toLocaleString('en-IN')}`
                          : row.eventType === 'REVENUE_SPLIT'
                          ? '—'
                          : '₹0'}
                      </td>
                      <td className="font-mono-num whitespace-nowrap py-2.5 pr-2 text-right font-semibold text-slate-900">
                        ₹{row.deductedAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="font-mono-num whitespace-nowrap py-2.5 text-right font-semibold text-[#002970]">
                        ₹{row.remainingBalanceAfter.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

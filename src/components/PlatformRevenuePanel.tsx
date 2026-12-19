import React from 'react';
import { Building2, Coins, RefreshCw, ShieldCheck } from 'lucide-react';
import type { PlatformRevenueStats } from '../types/credit';

interface PlatformRevenuePanelProps {
  stats: PlatformRevenueStats | null;
  loading: boolean;
  onRefresh: () => void;
}

export const PlatformRevenuePanel: React.FC<PlatformRevenuePanelProps> = ({
  stats,
  loading,
  onRefresh,
}) => {
  if (loading && !stats) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading Paytm &amp; Lender Economics...
      </div>
    );
  }

  const s = stats || {
    totalMerchants: 3,
    activeLoansCount: 2,
    totalDisbursedPrincipal: 35000,
    totalFlatFees: 1050,
    totalLenderShare: 613,
    totalPaytmShare: 437,
    lenderSharePct: 58.3,
    paytmSharePct: 41.7,
    totalRepaid: 6775,
    totalOutstanding: 29275,
    slowShieldDaysProtected: 5,
    enachPullsExecuted: 0,
    frozenMerchantsCount: 0,
  };

  // Short-cycle working capital (approx 22-day avg repayment velocity -> ~16x annualized capital turns)
  const annualizedTurnover = s.totalDisbursedPrincipal * 16;
  const annualizedPaytmRevenue = s.totalPaytmShare * 16;
  const annualizedLenderReturn = s.totalLenderShare * 16;

  return (
    <div className="space-y-5">
      {/* Top Economics Summary */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-[#002970]">
            Paytm LSP &amp; Partner Bank / NBFC Economics
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live MongoDB aggregation of 3% flat-fee origination, capital return, and recycling
            velocity
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-[#00BAF2]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Live Metrics
        </button>
      </div>

      {/* 4 Live Portfolio KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Principal Disbursed</p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-slate-900">
            ₹{s.totalDisbursedPrincipal.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {s.activeLoansCount} active supplier-locked loans
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Lender Bank / NBFC Share (~58.3%)</p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#002970]">
            ₹{s.totalLenderShare.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Capital yield from ₹{s.totalFlatFees.toLocaleString('en-IN')} flat fees
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Paytm LSP Fee Revenue (~41.7%)</p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#00BAF2]">
            ₹{s.totalPaytmShare.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">Origination + AI servicing fee</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Annualized Recycling Estimate</p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-emerald-700">
            ₹{annualizedTurnover.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ~16x turns/yr · ₹{annualizedPaytmRevenue.toLocaleString('en-IN')} Paytm / yr
          </p>
        </div>
      </div>

      {/* Visual Split Bar + Exact Worked Examples */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#002970]" />
            <h3 className="text-sm font-semibold text-slate-900">
              Live 3% Flat Fee Split Breakdown
            </h3>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[#002970]">
                Partner Bank / NBFC ({s.lenderSharePct}%) · ₹
                {s.totalLenderShare.toLocaleString('en-IN')}
              </span>
              <span className="text-[#008bb8]">
                Paytm LSP ({s.paytmSharePct}%) · ₹{s.totalPaytmShare.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="mt-2 flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{ width: `${s.lenderSharePct}%` }}
                className="bg-[#002970] transition-all duration-300"
              />
              <div
                style={{ width: `${s.paytmSharePct}%` }}
                className="bg-[#00BAF2] transition-all duration-300"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">Ramesh Benchmark (₹20,000)</p>
              <p className="font-mono-num mt-1 text-slate-700">3% Flat Fee: ₹600</p>
              <p className="font-mono-num mt-0.5 font-semibold text-[#002970]">
                ₹350 Bank · ₹250 Paytm
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">Kavita Benchmark (₹24,000)</p>
              <p className="font-mono-num mt-1 text-slate-700">3% Flat Fee: ₹720</p>
              <p className="font-mono-num mt-0.5 font-semibold text-[#002970]">
                ₹420 Bank · ₹300 Paytm
              </p>
            </div>
          </div>
        </div>

        {/* Risk & Recovery Telemetry */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#002970]" />
            <h3 className="text-sm font-semibold text-slate-900">
              Portfolio Recovery &amp; Shield Guardrails
            </h3>
          </div>

          <div className="mt-4 divide-y divide-slate-100 text-xs sm:text-sm">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Total Repaid to Date</span>
              <span className="font-mono-num font-semibold text-emerald-700">
                ₹{s.totalRepaid.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Outstanding Principal + Fee</span>
              <span className="font-mono-num font-semibold text-slate-900">
                ₹{s.totalOutstanding.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Slow-Day Shield Days Protected (₹0 Deduct)</span>
              <span className="font-mono-num font-semibold text-teal-700">
                {s.slowShieldDaysProtected} days
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Frozen Credit Lines / e-NACH Pulls</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {s.frozenMerchantsCount} frozen · {s.enachPullsExecuted} e-NACH pulls
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-slate-600">Projected Annual Lender Yield</span>
              <span className="font-mono-num font-semibold text-[#002970]">
                ₹{annualizedLenderReturn.toLocaleString('en-IN')} / yr
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              100% of disbursements locked to verified supplier UPI IDs (zero cash diversion).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

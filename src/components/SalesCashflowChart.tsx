import React from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DailyTransaction, Loan, Merchant } from '../types/credit';

interface SalesCashflowChartProps {
  merchant: Merchant;
  transactions: DailyTransaction[];
  activeLoan: Loan | null;
  cashflowReasoning?: string;
  cashflowAiSource?: string;
}

export const SalesCashflowChart: React.FC<SalesCashflowChartProps> = ({
  merchant,
  transactions,
  activeLoan,
  cashflowReasoning,
  cashflowAiSource,
}) => {
  const chartData = transactions.slice(-30).map((t) => ({
    label: t.dateStr.slice(5), // MM-DD
    fullDate: t.dateStr,
    sales: t.amount,
    // Render a small visible red stub for 0-sales QR-bypass days while keeping ₹0 in tooltip
    chartSales:
      t.dayStatus === 'ZERO_TXN'
        ? Math.max(450, Math.round(merchant.slowDayFloor * 0.25))
        : t.amount,
    txns: t.txnCount,
    dayStatus: t.dayStatus,
  }));

  const activeBalance =
    activeLoan && activeLoan.status !== 'OFFERED' ? activeLoan.remainingBalance : 0;

  return (
    <div className="space-y-4">
      {/* 4 KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs font-medium text-slate-500">Daily Avg Sales</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-slate-900 sm:text-xl">
            ₹{merchant.dailyAvgSales.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            ~{merchant.avgDailyTxns} QR txns/day
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs font-medium text-slate-500">Pending Settlement</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-[#002970] sm:text-xl">
            ₹{merchant.pendingSettlement.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Bank bal ₹{merchant.bankBalance.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs font-medium text-slate-500">Available Credit Limit</p>
          <p
            className={`font-mono-num mt-1 text-lg font-bold sm:text-xl ${
              merchant.isFrozen ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            ₹{merchant.availableLimit.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {merchant.isFrozen
              ? 'Frozen (QR Bypass)'
              : `Cap ₹${merchant.creditLimit.toLocaleString('en-IN')}`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs font-medium text-slate-500">Active Loan Balance</p>
          <p className="font-mono-num mt-1 text-lg font-bold text-slate-900 sm:text-xl">
            ₹{activeBalance.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {activeLoan?.status === 'OFFERED'
              ? 'Offer ready (0% drawn)'
              : `${activeLoan?.pausedDaysUsed ?? 0}/${merchant.graceDaysAllowed} shield days used`}
          </p>
        </div>
      </div>

      {/* 30-Day Paytm QR Sales vs. AI Slow-Day Floor Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              30-Day Paytm QR Settlement Pulse
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Auto-set Slow-Day Shield floor at{' '}
              <span className="font-mono-num font-semibold text-teal-700">
                ₹{merchant.slowDayFloor.toLocaleString('en-IN')}/day
              </span>{' '}
              (~22% of rolling avg)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#00BAF2]" /> Normal (10% deduct)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" /> Slow-Day Shield (₹0)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> 0 Txns (Bypass Risk)
            </span>
          </div>
        </div>

        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 22, right: 12, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={{ stroke: '#CBD5E1' }}
                minTickGap={20}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val: number) => `₹${Math.round(val / 1000)}k`}
              />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                }}
                formatter={(
                  _value: unknown,
                  _name: unknown,
                  props: { payload?: { sales?: number; txns?: number; dayStatus?: string } }
                ) => {
                  const actualSales = props?.payload?.sales ?? 0;
                  const txns = props?.payload?.txns ?? 0;
                  const tag =
                    props?.payload?.dayStatus === 'ZERO_TXN'
                      ? ' · QR Bypass Risk'
                      : props?.payload?.dayStatus === 'SLOW_DAY'
                      ? ' · Slow-Day Shield'
                      : '';
                  return [`₹${actualSales.toLocaleString('en-IN')} (${txns} txns${tag})`, 'Paytm QR Sales'];
                }}
                labelFormatter={(label) => `Date: ${label}`}
              />
              <ReferenceLine
                y={merchant.slowDayFloor}
                stroke="#0F766E"
                strokeDasharray="6 4"
                strokeWidth={2}
                label={{
                  value: `Floor ₹${merchant.slowDayFloor.toLocaleString('en-IN')}`,
                  position: 'insideBottomLeft',
                  dy: -4,
                  fill: '#0F766E',
                  stroke: '#FFFFFF',
                  strokeWidth: 4,
                  paintOrder: 'stroke',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
              <Bar dataKey="chartSales" radius={[4, 4, 0, 0]} maxBarSize={22}>
                {chartData.map((entry, idx) => {
                  const fill =
                    entry.dayStatus === 'ZERO_TXN'
                      ? '#EF4444'
                      : entry.dayStatus === 'SLOW_DAY' || entry.sales < merchant.slowDayFloor
                      ? '#0D9488'
                      : '#00BAF2';
                  return <Cell key={`cell-${idx}`} fill={fill} />;
                })}
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {cashflowReasoning && (
          <div className="mt-3 flex flex-wrap items-start justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
            <p className="min-w-0 flex-1">
              <span className="font-semibold text-[#002970]">Cash-Flow Assessment:</span>{' '}
              {cashflowReasoning}
            </p>
            {cashflowAiSource && (
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  cashflowAiSource === 'gemini-api'
                    ? 'border-sky-200 bg-sky-50 text-[#002970]'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {cashflowAiSource === 'gemini-api' ? 'Gemini AI' : 'deterministic-fallback'}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

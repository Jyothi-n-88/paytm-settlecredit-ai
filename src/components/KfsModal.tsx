import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Lock, ShieldCheck, X } from 'lucide-react';
import { disburseSupplierLoan, fetchKfsSummary } from '../api/client';
import type { KfsSummary } from '../types/credit';

interface KfsModalProps {
  isOpen: boolean;
  merchantId: string;
  invoiceId?: string;
  loanId?: string;
  onClose: () => void;
  onDisbursed: (message: string) => Promise<void>;
}

export const KfsModal: React.FC<KfsModalProps> = ({
  isOpen,
  merchantId,
  invoiceId,
  loanId,
  onClose,
  onDisbursed,
}) => {
  const [kfs, setKfs] = useState<KfsSummary | null>(null);
  const [resolvedIds, setResolvedIds] = useState<{ loanId: string; invoiceId: string } | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [disbursing, setDisbursing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);

    fetchKfsSummary({ merchantId, invoiceId, loanId })
      .then((res) => {
        if (!active) return;
        setKfs(res.kfs);
        setResolvedIds({ loanId: res.loanId, invoiceId: res.invoiceId });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load KFS');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, merchantId, invoiceId, loanId]);

  if (!isOpen) return null;

  const handleAcceptAndPay = async () => {
    if (!resolvedIds || !agreed) return;
    setDisbursing(true);
    setError(null);
    try {
      const res = await disburseSupplierLoan({
        merchantId,
        invoiceId: resolvedIds.invoiceId,
        loanId: resolvedIds.loanId,
        kfsAccepted: true,
      });
      await onDisbursed(
        `Paid ₹${kfs?.principal.toLocaleString('en-IN')} directly to ${res.disbursedToSupplier} (${res.disbursedToUpi}) · ${res.utrReference}`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disbursement failed');
    } finally {
      setDisbursing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kfs-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-[#002970] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[#00BAF2]" />
            <div>
              <h3 id="kfs-modal-title" className="text-base font-semibold">
                RBI Key Fact Statement (KFS)
              </h3>
              <p className="text-xs text-sky-100">
                Digital Lending Compliance · Direct-to-Supplier UPI Payout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close KFS modal"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-sky-100 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {loading ? (
            <div className="space-y-3 py-6 text-center text-sm text-slate-500">
              Generating RBI Key Fact Statement...
            </div>
          ) : error ? (
            <p className="rounded-lg bg-red-50 p-3 text-xs font-medium text-red-700">{error}</p>
          ) : kfs ? (
            <div className="space-y-4">
              {/* Locked Recipient Highlight */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-[#002970]" />
                  <div>
                    <p className="text-xs font-semibold text-[#002970]">
                      Locked Payout to Person B: {kfs.lockedSupplierName}
                    </p>
                    <p className="font-mono-num text-xs text-slate-600">
                      UPI: {kfs.lockedSupplierUpi}
                    </p>
                  </div>
                </div>
                <span className="font-mono-num text-base font-bold text-[#002970]">
                  ₹{kfs.principal.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Financial Breakdown Table */}
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs sm:text-sm">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">Lending Service Provider (LSP)</span>
                  <span className="font-medium text-slate-900 text-right">{kfs.lspName}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">Regulated Lender (Bank / NBFC)</span>
                  <span className="font-medium text-slate-900 text-right">{kfs.lenderPartner}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">Sanctioned Principal</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    ₹{kfs.principal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">
                    Flat Fee ({kfs.flatFeePercent}% upfront · No hidden charges)
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    ₹{kfs.flatFee.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs">
                  <span className="text-slate-600">Revenue Split Disclosure</span>
                  <span className="font-mono-num font-medium text-slate-700">
                    ₹{kfs.lenderShare} NBFC (~58.3%) · ₹{kfs.paytmShare} Paytm (~41.7%)
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="font-semibold text-slate-900">Total Repayable</span>
                  <span className="font-mono-num text-base font-bold text-[#002970]">
                    ₹{kfs.totalRepayable.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">Effective Annualized Rate (APR)</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {kfs.effectiveAprPercent}% p.a.
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">Repayment Rule</span>
                  <span className="font-medium text-slate-900">
                    {kfs.dailyDeductionPercent}% of daily Paytm QR sales
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">Slow-Day Shield &amp; Grace</span>
                  <span className="font-mono-num font-medium text-teal-700">
                    ₹0 deducted &lt; ₹{kfs.slowDayFloor.toLocaleString('en-IN')} ({kfs.graceDaysAllowed}d{' '}
                    {kfs.loyaltyTier})
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-500">RBI Cooling-Off Window</span>
                  <span className="font-mono-num font-medium text-slate-900">
                    {kfs.coolingOffHours} hours (0 penalty)
                  </span>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500">
                {kfs.backupMandateSummary} Nodal Grievance: {kfs.grievanceOfficer}.
              </p>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#002970]"
                />
                <span>
                  I accept this Key Fact Statement and authorize Paytm LSP to pay{' '}
                  <strong>₹{kfs.principal.toLocaleString('en-IN')}</strong> directly to{' '}
                  <strong>{kfs.lockedSupplierUpi}</strong>.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleAcceptAndPay()}
                  disabled={!agreed || disbursing}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#002970] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#001d52] disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4 text-[#00BAF2]" />
                  {disbursing
                    ? 'Sending Direct UPI Payout...'
                    : 'Accept KFS & Pay Supplier Directly'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Lock,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { verifyInvoice } from '../api/client';
import type { Invoice, Loan, Merchant } from '../types/credit';

interface BillUploadCardProps {
  merchant: Merchant;
  activeInvoice: Invoice | null;
  activeLoan: Loan | null;
  onVerified: () => Promise<void>;
  onOpenKfs: () => void;
}

export const BillUploadCard: React.FC<BillUploadCardProps> = ({
  merchant,
  activeInvoice,
  activeLoan,
  onVerified,
  onOpenKfs,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiSource, setAiSource] = useState<string | null>(null);

  const isDisbursed =
    activeInvoice?.status === 'DISBURSED_TO_SUPPLIER' &&
    activeLoan &&
    activeLoan.status !== 'OFFERED';

  const isVerifiedReadyForKfs =
    activeInvoice?.status === 'VERIFIED_LOCKED' && activeLoan?.status === 'OFFERED';

  const handleVerify = async (fileToUpload?: File | null) => {
    setError(null);
    setVerifying(true);
    try {
      const result = await verifyInvoice({
        merchantId: merchant.merchantCode,
        invoiceId: activeInvoice?._id,
        rawBillText:
          activeInvoice?.rawBillText ||
          `TAX INVOICE | Shree Ganesh Flour & Dairy Mills | Pay via UPI: shreeganesh.mills@okaxis | Amount: Rs. 24,000`,
        supplierName: activeInvoice?.supplierName || 'Shree Ganesh Flour & Dairy Mills',
        supplierUpi: activeInvoice?.supplierUpi || 'shreeganesh.mills@okaxis',
        invoiceAmount: activeInvoice?.invoiceAmount || 24000,
        billFile: fileToUpload || selectedFile || null,
      });
      setAiSource(result.aiVerification.aiSource);
      await onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Supplier Bill &amp; Direct-to-Supplier Lock
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Person A uploads bill · AI verifies Person B · Capital locked to supplier UPI
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold text-[#002970]">
          <Lock className="h-3.5 w-3.5 text-[#00BAF2]" />
          No Personal Cash Withdrawal
        </span>
      </div>

      {/* Invoice Details */}
      {activeInvoice && (
        <div className="mt-3.5 space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">Person B (Supplier)</span>
            <span className="font-semibold text-slate-900 text-right">
              {activeInvoice.supplierName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">Locked UPI Handle</span>
            <span className="font-mono-num text-xs font-semibold text-[#002970]">
              {activeInvoice.supplierUpi}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">Invoice Amount</span>
            <span className="font-mono-num text-base font-bold text-slate-900">
              ₹{activeInvoice.invoiceAmount.toLocaleString('en-IN')}
            </span>
          </div>
          {activeLoan && (
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
              <span className="text-slate-500">
                3% Flat Fee (₹{activeLoan.lenderShare} Lender · ₹{activeLoan.paytmShare} Paytm)
              </span>
              <span className="font-mono-num font-semibold text-slate-800">
                ₹{activeLoan.flatFee.toLocaleString('en-IN')} (Total ₹
                {activeLoan.totalRepayable.toLocaleString('en-IN')})
              </span>
            </div>
          )}
        </div>
      )}

      {/* AI Verification Output */}
      {activeInvoice?.verifiedByAI && (
        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified by AI ({Math.round((activeInvoice.aiConfidence || 0.96) * 100)}% match)
            </span>
            {aiSource && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  aiSource === 'gemini-api'
                    ? 'border-sky-200 bg-sky-50 text-[#002970]'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {aiSource === 'gemini-api' ? 'Gemini AI' : 'Fallback Parser'}
              </span>
            )}
          </div>
          <p className="mt-1 text-slate-600">{activeInvoice.aiReasoning}</p>
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {/* Action Buttons */}
      {isDisbursed ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span className="font-semibold">
              Paid directly to {activeInvoice?.supplierUpi}
            </span>
          </div>
          <span className="font-mono-num text-[11px] font-medium text-emerald-800">
            {activeLoan?.utrReference || 'UTR Settled'}
          </span>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setSelectedFile(file);
              if (file) {
                void handleVerify(file);
              }
            }}
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={verifying || merchant.isFrozen}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#00BAF2] hover:text-[#002970] disabled:opacity-50"
            >
              <UploadCloud className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {selectedFile ? selectedFile.name.slice(0, 18) : 'Upload Bill Image/PDF'}
              </span>
            </button>

            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => void handleVerify(null)}
                disabled={verifying || merchant.isFrozen}
                title="Live Demo Shortcut: Runs AI verification on Kavita's Thursday supplier bill"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#00BAF2] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#009fd1] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  {verifying
                    ? 'Verifying with Gemini...'
                    : isVerifiedReadyForKfs
                    ? 'Re-Verify Sample Bill'
                    : 'Verify Thursday Sample Bill'}
                </span>
              </button>
              <span className="mt-1 text-center text-[10px] font-medium text-slate-400">
                Live Demo Shortcut
              </span>
            </div>
          </div>

          {isVerifiedReadyForKfs && (
            <button
              type="button"
              onClick={onOpenKfs}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#002970] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#001d52]"
            >
              Review Key Fact Statement (KFS) &amp; Pay Supplier
            </button>
          )}
        </div>
      )}
    </div>
  );
};

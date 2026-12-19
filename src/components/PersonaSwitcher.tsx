import React from 'react';
import { Award, ShieldCheck, Store } from 'lucide-react';
import type { Merchant } from '../types/credit';

interface PersonaSwitcherProps {
  merchants: Merchant[];
  selectedCode: string;
  onSelect: (merchantCode: string) => void;
}

const PERSONA_SUBTITLES: Record<string, string> = {
  KAVITA_BAKERY: 'Happy Path · Restock Bill',
  SURESH_ELECTRONICS: 'Fraud & QR-Bypass Demo',
  RAMESH_KIRANA: '7-Day Grace Window',
};

export const PersonaSwitcher: React.FC<PersonaSwitcherProps> = ({
  merchants,
  selectedCode,
  onSelect,
}) => {
  return (
    <section aria-label="Demo Merchant Switcher" className="w-full">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {merchants.map((merchant) => {
          const isSelected = merchant.merchantCode === selectedCode;
          const isTrusted = merchant.tier === 'TRUSTED';

          return (
            <button
              key={merchant._id}
              type="button"
              onClick={() => onSelect(merchant.merchantCode)}
              className={`group flex min-h-[72px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BAF2] ${
                isSelected
                  ? 'border-[#002970] bg-[#002970] text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-900 hover:border-[#00BAF2]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Store
                    className={`h-4 w-4 shrink-0 ${
                      isSelected ? 'text-[#00BAF2]' : 'text-[#002970]'
                    }`}
                  />
                  <span className="truncate text-sm font-semibold">{merchant.businessName}</span>
                </div>
                <p
                  className={`mt-1 truncate text-xs ${
                    isSelected ? 'text-sky-100' : 'text-slate-500'
                  }`}
                >
                  {PERSONA_SUBTITLES[merchant.merchantCode] || merchant.category}
                </p>
              </div>

              <div className="shrink-0 text-right">
                <span
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold ${
                    isSelected
                      ? isTrusted
                        ? 'bg-emerald-400/20 text-emerald-200'
                        : 'bg-white/15 text-sky-100'
                      : isTrusted
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {isTrusted ? (
                    <Award className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  {isTrusted
                    ? `Trusted User · ${merchant.graceDaysAllowed}-Day Grace`
                    : `New User · ${merchant.graceDaysAllowed}-Day Window`}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

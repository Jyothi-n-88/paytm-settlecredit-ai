import type {
  KfsSummary,
  Merchant,
  MerchantPulse,
  PlatformRevenueStats,
  SimulationResponse,
} from '../types/credit';

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchMerchants(): Promise<Merchant[]> {
  const res = await fetch('/api/merchants');
  const data = await parseJson<{ merchants: Merchant[] }>(res);
  return data.merchants;
}

export async function fetchMerchantPulse(merchantIdOrCode: string): Promise<MerchantPulse> {
  const res = await fetch(`/api/merchants/${encodeURIComponent(merchantIdOrCode)}/pulse`);
  return parseJson<MerchantPulse>(res);
}

export async function verifyInvoice(payload: {
  merchantId: string;
  invoiceId?: string;
  rawBillText?: string;
  supplierName?: string;
  supplierUpi?: string;
  invoiceAmount?: number;
  invoiceNumber?: string;
  billFile?: File | null;
}) {
  if (payload.billFile) {
    const form = new FormData();
    form.append('merchantId', payload.merchantId);
    if (payload.invoiceId) form.append('invoiceId', payload.invoiceId);
    if (payload.rawBillText) form.append('rawBillText', payload.rawBillText);
    if (payload.supplierName) form.append('supplierName', payload.supplierName);
    if (payload.supplierUpi) form.append('supplierUpi', payload.supplierUpi);
    if (payload.invoiceAmount) form.append('invoiceAmount', String(payload.invoiceAmount));
    form.append('billFile', payload.billFile);
    const res = await fetch('/api/invoices/verify', {
      method: 'POST',
      body: form,
    });
    return parseJson<{
      invoice: MerchantPulse['activeInvoice'];
      offeredLoan: MerchantPulse['activeLoan'];
      aiVerification: {
        supplierName: string;
        supplierUpi: string;
        invoiceAmount: number;
        confidence: number;
        reasoning: string;
        aiSource: string;
      };
      payoutLockMessage: string;
    }>(res);
  }

  const res = await fetch('/api/invoices/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{
    invoice: MerchantPulse['activeInvoice'];
    offeredLoan: MerchantPulse['activeLoan'];
    aiVerification: {
      supplierName: string;
      supplierUpi: string;
      invoiceAmount: number;
      confidence: number;
      reasoning: string;
      aiSource: string;
    };
    payoutLockMessage: string;
  }>(res);
}

export async function fetchKfsSummary(payload: {
  merchantId: string;
  invoiceId?: string;
  loanId?: string;
}) {
  const res = await fetch('/api/loans/kfs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{ kfs: KfsSummary; loanId: string; invoiceId: string }>(res);
}

export async function disburseSupplierLoan(payload: {
  merchantId: string;
  invoiceId: string;
  loanId: string;
  kfsAccepted: boolean;
}) {
  const res = await fetch('/api/loans/disburse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson<{
    success: boolean;
    utrReference: string;
    disbursedToSupplier: string;
    disbursedToUpi: string;
  }>(res);
}

export async function simulateMerchantDay(
  merchantId: string,
  mode: 'BUSY' | 'SLOW' | 'BYPASS'
): Promise<SimulationResponse> {
  const res = await fetch(`/api/simulate/${encodeURIComponent(merchantId)}/day`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode }),
  });
  return parseJson<SimulationResponse>(res);
}

export async function submitManualCatchup(merchantId: string, amount = 1500) {
  const res = await fetch(`/api/simulate/${encodeURIComponent(merchantId)}/catchup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount }),
  });
  return parseJson<{ success: boolean; applied: number }>(res);
}

export async function resetDemoPersonas(merchantId: string) {
  const res = await fetch(`/api/simulate/${encodeURIComponent(merchantId)}/reset`, {
    method: 'POST',
  });
  return parseJson<{ success: boolean; message: string }>(res);
}

export async function fetchPlatformRevenue(): Promise<PlatformRevenueStats> {
  const res = await fetch('/api/platform/revenue');
  return parseJson<PlatformRevenueStats>(res);
}

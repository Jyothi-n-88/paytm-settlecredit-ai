import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, LayoutDashboard, RotateCcw } from 'lucide-react';
import {
  fetchMerchantPulse,
  fetchMerchants,
  fetchPlatformRevenue,
  resetDemoPersonas,
  simulateMerchantDay,
  submitManualCatchup,
} from './api/client';
import { BillUploadCard } from './components/BillUploadCard';
import { FraudStateBanner } from './components/FraudStateBanner';
import { KfsModal } from './components/KfsModal';
import { PersonaSwitcher } from './components/PersonaSwitcher';
import { PlatformRevenuePanel } from './components/PlatformRevenuePanel';
import { RepaymentLedger } from './components/RepaymentLedger';
import { SalesCashflowChart } from './components/SalesCashflowChart';
import type {
  Merchant,
  MerchantPulse,
  PlatformRevenueStats,
  SimulationResponse,
} from './types/credit';

type ActiveTab = 'MERCHANT' | 'ECONOMICS';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('MERCHANT');
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>('KAVITA_BAKERY');
  const [pulse, setPulse] = useState<MerchantPulse | null>(null);
  const [platformStats, setPlatformStats] = useState<PlatformRevenueStats | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [kfsOpen, setKfsOpen] = useState<boolean>(false);
  const [simulatingMode, setSimulatingMode] = useState<string | null>(null);
  const [lastSimulation, setLastSimulation] = useState<SimulationResponse | null>(null);
  const [catchupLoading, setCatchupLoading] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [loadingRevenue, setLoadingRevenue] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 4500);
  }, []);

  const loadAllData = useCallback(async (codeToLoad: string) => {
    setError(null);
    try {
      const [merchantList, pulseData] = await Promise.all([
        fetchMerchants(),
        fetchMerchantPulse(codeToLoad),
      ]);
      setMerchants(merchantList);
      setPulse(pulseData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load merchant data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRevenue = useCallback(async () => {
    setLoadingRevenue(true);
    try {
      const stats = await fetchPlatformRevenue();
      setPlatformStats(stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load economics telemetry.');
    } finally {
      setLoadingRevenue(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    setLastSimulation(null);
    void loadAllData(selectedCode);
  }, [selectedCode, loadAllData]);

  useEffect(() => {
    if (activeTab === 'ECONOMICS') {
      void loadRevenue();
    }
  }, [activeTab, loadRevenue]);

  const handleSimulate = async (mode: 'BUSY' | 'SLOW' | 'BYPASS') => {
    if (!pulse) return;
    setSimulatingMode(mode);
    setError(null);
    try {
      const simRes = await simulateMerchantDay(pulse.merchant.merchantCode, mode);
      setLastSimulation(simRes);
      await loadAllData(pulse.merchant.merchantCode);
      if (activeTab === 'ECONOMICS') {
        await loadRevenue();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setSimulatingMode(null);
    }
  };

  const handleCatchup = async () => {
    if (!pulse) return;
    setCatchupLoading(true);
    setError(null);
    try {
      const res = await submitManualCatchup(pulse.merchant.merchantCode, 1500);
      showToast(
        `Received ₹${res.applied.toLocaleString('en-IN')} manual UPI catch-up. Credit standing restored.`
      );
      setLastSimulation(null);
      await loadAllData(pulse.merchant.merchantCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Manual catch-up failed.');
    } finally {
      setCatchupLoading(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    setError(null);
    try {
      await resetDemoPersonas(selectedCode);
      setLastSimulation(null);
      await Promise.all([loadAllData(selectedCode), loadRevenue()]);
      showToast('Demo personas reset cleanly to Day 0 baseline.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="whitespace-nowrap text-lg font-bold tracking-tight text-[#002970]">
            Paytm <span className="text-[#00BAF2]">SettleCredit</span>
          </span>

          <nav aria-label="Primary Views" className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('MERCHANT')}
              className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'MERCHANT'
                  ? 'bg-white text-[#002970] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Merchant Console</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ECONOMICS')}
              className={`flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'ECONOMICS'
                  ? 'bg-white text-[#002970] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Paytm / Lender Economics</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => void handleResetDemo()}
            disabled={resetting}
            className="hidden min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#002970] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#001d52] disabled:opacity-50 sm:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {resetting ? 'Resetting...' : 'Reset Demo'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Global Feedback Toast */}
        {toast && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 sm:text-sm"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}

        {/* Global Error Banner */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 sm:text-sm"
          >
            {error}
          </div>
        )}

        {activeTab === 'ECONOMICS' ? (
          <PlatformRevenuePanel
            stats={platformStats}
            loading={loadingRevenue}
            onRefresh={() => void loadRevenue()}
          />
        ) : (
          <>
            {/* Persona Switcher */}
            {merchants.length > 0 && (
              <PersonaSwitcher
                merchants={merchants}
                selectedCode={selectedCode}
                onSelect={(code) => setSelectedCode(code)}
              />
            )}

            {loading && !pulse ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading merchant pulse &amp; credit guardrails...
              </div>
            ) : pulse ? (
              <div className="space-y-5">
                {/* Merchant Identity Subheader */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {pulse.merchant.businessName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{pulse.merchant.city}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[#002970]">
                      {pulse.merchant.upiHandle}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>
                      Clean Cycles:{' '}
                      <strong className="font-mono-num text-slate-900">
                        {pulse.merchant.completedCleanCycles}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Tier:{' '}
                      <strong className="text-[#002970]">
                        {pulse.loyalty.tier} ({pulse.loyalty.graceDaysAllowed}-day grace)
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Dynamic 6-Step Fraud & Slow-Day Shield Banner */}
                <FraudStateBanner
                  merchant={pulse.merchant}
                  activeLoan={pulse.activeLoan}
                  onPayCatchup={() => void handleCatchup()}
                  catchupLoading={catchupLoading}
                />

                {/* Responsive 2-Column Workspace */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="min-w-0 space-y-5 lg:col-span-7">
                    <SalesCashflowChart
                      merchant={pulse.merchant}
                      transactions={pulse.transactions}
                      activeLoan={pulse.activeLoan}
                      cashflowReasoning={pulse.cashflowInsight?.reasoning}
                      cashflowAiSource={pulse.cashflowInsight?.aiSource}
                    />
                  </div>

                  <div className="min-w-0 space-y-5 lg:col-span-5">
                    <BillUploadCard
                      merchant={pulse.merchant}
                      activeInvoice={pulse.activeInvoice}
                      activeLoan={pulse.activeLoan}
                      onVerified={async () => {
                        await loadAllData(pulse.merchant.merchantCode);
                        showToast(
                          'Bill verified by AI. Payout locked directly to supplier UPI — review KFS to pay.'
                        );
                      }}
                      onOpenKfs={() => setKfsOpen(true)}
                    />

                    <RepaymentLedger
                      merchant={pulse.merchant}
                      activeLoan={pulse.activeLoan}
                      ledger={pulse.ledger}
                      lastSimulation={lastSimulation}
                      simulatingMode={simulatingMode}
                      onSimulate={(mode) => void handleSimulate(mode)}
                      onReset={() => void handleResetDemo()}
                      resetting={resetting}
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}
      </main>

      {/* RBI Key Fact Statement Modal */}
      {pulse && (
        <KfsModal
          isOpen={kfsOpen}
          merchantId={pulse.merchant.merchantCode}
          invoiceId={pulse.activeInvoice?._id}
          loanId={pulse.activeLoan?._id}
          onClose={() => setKfsOpen(false)}
          onDisbursed={async (message) => {
            showToast(message);
            await Promise.all([loadAllData(pulse.merchant.merchantCode), loadRevenue()]);
          }}
        />
      )}
    </div>
  );
}

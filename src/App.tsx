import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  LayoutDashboard,
  ScanLine,
  Settings as SettingsIcon,
  AlertTriangle,
} from 'lucide-react';
import type {
  ContactRecord,
  ExtractedCardData,
  NotificationOutcome,
} from '../shared/types';
import { extractCardData, fetchSettings, saveContact } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { CameraCapture } from './components/CameraCapture';
import { SavedSuccess } from './components/SavedSuccess';
import { SettingsModal } from './components/SettingsModal';
import { StepIndicator, type ScanStep } from './components/StepIndicator';
import { VerifyForm } from './components/VerifyForm';

type Tab = 'scanner' | 'dashboard';

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('scanner');
  const [orgName, setOrgName] = useState('CardSync');
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Scanner wizard state
  const [step, setStep] = useState<ScanStep>(1);
  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [backImage, setBackImage] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [extractedData, setExtractedData] = useState<ExtractedCardData | null>(null);
  const [extractProvider, setExtractProvider] = useState<'gemini' | 'tesseract' | null>(null);
  const [extractWarning, setExtractWarning] = useState<string | undefined>(undefined);

  const [savedResult, setSavedResult] = useState<{
    contact: ContactRecord;
    notifications: NotificationOutcome;
  } | null>(null);

  useEffect(() => {
    fetchSettings()
      .then((res) => setOrgName(res.settings.organizationName || 'CardSync'))
      .catch(() => {});
  }, []);

  const resetScanner = () => {
    setStep(1);
    setFrontImage(null);
    setBackImage(null);
    setExtractedData(null);
    setExtractProvider(null);
    setExtractWarning(undefined);
    setSavedResult(null);
    setErrorMsg(null);
  };

  const handleExtract = async () => {
    if (!frontImage) return;
    setErrorMsg(null);
    setIsExtracting(true);
    try {
      const res = await extractCardData(frontImage, backImage ?? undefined);
      setExtractedData(res.data);
      setExtractProvider(res.provider);
      setExtractWarning(res.warning);
      setStep(3);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to scan card images.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSaveAndWelcome = async (data: ExtractedCardData) => {
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const res = await saveContact({
        ...data,
        frontImage: frontImage ?? undefined,
        backImage: backImage ?? undefined,
      });
      setSavedResult(res);
      setStep(4);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save contact.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090d16]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {orgName}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-400">
                Smart Card Scanner &amp; Welcome Desk
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-slate-800 bg-slate-900/90 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('scanner')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
                  activeTab === 'scanner'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ScanLine className="h-4 w-4" />
                <span>Scanner</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
                  activeTab === 'dashboard'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Settings"
              className="inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <SettingsIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'scanner' ? (
          <div className="mx-auto max-w-3xl space-y-6">
            <StepIndicator currentStep={step} />

            {errorMsg && (
              <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {(step === 1 || step === 2) && (
              <CameraCapture
                side={step === 1 ? 'front' : 'back'}
                frontImage={frontImage}
                backImage={backImage}
                onCaptureFront={(img) => setFrontImage(img)}
                onCaptureBack={(img) => setBackImage(img)}
                onRetakeFront={() => {
                  setFrontImage(null);
                  setStep(1);
                }}
                onRetakeBack={() => setBackImage(null)}
                onProceedToBack={() => setStep(2)}
                onExtract={handleExtract}
                isExtracting={isExtracting}
              />
            )}

            {step === 3 && extractedData && (
              <VerifyForm
                initialData={extractedData}
                frontImage={frontImage}
                backImage={backImage}
                providerUsed={extractProvider}
                warning={extractWarning}
                onBackToScan={() => setStep(2)}
                onSaveAndWelcome={handleSaveAndWelcome}
                isSaving={isSaving}
              />
            )}

            {step === 4 && savedResult && (
              <SavedSuccess
                contact={savedResult.contact}
                notifications={savedResult.notifications}
                onScanAnother={resetScanner}
                onOpenDashboard={() => setActiveTab('dashboard')}
              />
            )}
          </div>
        ) : (
          <AdminDashboard />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={(name) => setOrgName(name)}
      />
    </div>
  );
}

export default App;

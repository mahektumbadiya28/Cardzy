import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Save, X } from 'lucide-react';
import { fetchSettings, saveSettings } from '../api';
import type { AppSettings, ProviderStatus } from '../../shared/types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (orgName: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, onSaved }) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    fetchSettings()
      .then((res) => {
        setSettings(res.settings);
        setProviders(res.providers);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load settings.');
      });
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await saveSettings(settings);
      setSettings(res.settings);
      setProviders(res.providers);
      setSavedToast(true);
      onSaved?.(res.settings.organizationName);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Organization &amp; Notification Settings</h2>
            <p className="text-xs text-slate-400">
              Customize your organization name, welcome templates, and AI/notification fallbacks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {!settings ? (
          <div className="py-10 text-center text-sm text-slate-400">
            {errorMsg ? 'Unable to load settings.' : 'Loading settings...'}
          </div>
        ) : (
          <>

        {/* Provider status summary */}
        {providers && (
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <StatusBox
              label="Vision AI (Gemini)"
              active={providers.geminiConfigured}
              fallback="Local OCR Fallback"
            />
            <StatusBox
              label="Email Backend"
              active={providers.emailConfigured}
              activeText={providers.emailProvider.toUpperCase()}
              fallback="mailto: Fallback"
            />
            <StatusBox
              label="WhatsApp Backend"
              active={providers.whatsappConfigured}
              activeText={providers.whatsappProvider.toUpperCase()}
              fallback="wa.me/ Fallback"
            />
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Organization Name
            </label>
            <input
              type="text"
              value={settings.organizationName}
              onChange={(e) => setSettings({ ...settings, organizationName: e.target.value })}
              placeholder="CardSync"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Welcome Email Subject
            </label>
            <input
              type="text"
              value={settings.emailSubjectTemplate}
              onChange={(e) => setSettings({ ...settings, emailSubjectTemplate: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Welcome Email Body Template
              <span className="ml-2 text-[11px] font-normal text-slate-400">
                Supports [Organization Name] and [Full Name]
              </span>
            </label>
            <textarea
              rows={4}
              value={settings.emailBodyTemplate}
              onChange={(e) => setSettings({ ...settings, emailBodyTemplate: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              WhatsApp Welcome Message Template
              <span className="ml-2 text-[11px] font-normal text-slate-400">
                Supports [Organization Name] and [Full Name]
              </span>
            </label>
            <textarea
              rows={3}
              value={settings.whatsappTemplate}
              onChange={(e) => setSettings({ ...settings, whatsappTemplate: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Fallback toggle */}
          <label className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.useFallbackLinks}
              onChange={(e) => setSettings({ ...settings, useFallbackLinks: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
            />
            <div>
              <span className="block text-sm font-medium text-white">
                Enable mailto: &amp; wa.me/ fallback links
              </span>
              <span className="block text-xs text-slate-400">
                When SMTP/Resend or Twilio/WhatsApp Business credentials are not configured, generate pre-filled links so staff can send welcome messages in one tap.
              </span>
            </div>
          </label>

          {/* Optional Gemini API key */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
              Gemini API Key (optional, overrides .env)
            </label>
            <input
              type="password"
              value={settings.geminiApiKey || ''}
              onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
              placeholder="AIza... (leave empty to use local Tesseract OCR)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 pt-4">
          <div className="text-xs text-emerald-400 flex items-center gap-1.5">
            {savedToast && (
              <>
                <CheckCircle2 className="h-4 w-4" /> Settings saved
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
          </>
        )}
      </form>
    </div>
  );
};

const StatusBox: React.FC<{
  label: string;
  active: boolean;
  activeText?: string;
  fallback: string;
}> = ({ label, active, activeText = 'Configured', fallback }) => (
  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
    <div className="text-[11px] text-slate-400 truncate">{label}</div>
    <div className={`mt-0.5 font-semibold ${active ? 'text-emerald-400' : 'text-amber-300'}`}>
      {active ? activeText : fallback}
    </div>
  </div>
);

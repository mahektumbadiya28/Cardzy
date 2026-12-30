import React, { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Globe,
  Mail,
  MapPin,
  Phone,
  Send,
  Sparkles,
  StickyNote,
  User,
  RefreshCw,
} from 'lucide-react';
import type { ExtractedCardData } from '../../shared/types';

interface VerifyFormProps {
  initialData: ExtractedCardData;
  frontImage: string | null;
  backImage: string | null;
  providerUsed: 'gemini' | 'tesseract' | null;
  warning?: string;
  onBackToScan: () => void;
  onSaveAndWelcome: (data: ExtractedCardData) => Promise<void>;
  isSaving: boolean;
}

export const VerifyForm: React.FC<VerifyFormProps> = ({
  initialData,
  frontImage,
  backImage,
  providerUsed,
  warning,
  onBackToScan,
  onSaveAndWelcome,
  isSaving,
}) => {
  const [form, setForm] = useState<ExtractedCardData>(initialData);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleChange = (field: keyof ExtractedCardData, value: string) => {
    setValidationError(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const name = form.fullName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();

    if (!name && !email && !phone) {
      setValidationError('Please enter at least a Full Name, Email, or Phone Number.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setValidationError('Please enter a valid email address (e.g. name@company.com).');
      return;
    }
    if (phone) {
      const primary = phone.split(/[,;/]/)[0]?.trim() ?? '';
      const digits = primary.replace(/[^\d]/g, '');
      if (digits.length < 7 || digits.length > 15) {
        setValidationError(
          'Phone number must have 7 to 15 digits (include country code like +1 or +91 for WhatsApp).'
        );
        return;
      }
    }

    await onSaveAndWelcome(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-indigo-400" />
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-white">
              Verify Extracted Details
            </h2>
            <p className="text-xs text-slate-400">
              Extracted via{' '}
              <span className="font-medium text-indigo-300">
                {providerUsed === 'gemini' ? 'Gemini Vision AI' : 'Local Tesseract OCR'}
              </span>
              . Review or edit any field before saving.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToScan}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Rescan Cards
        </button>
      </div>

      {warning && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {warning}
        </div>
      )}

      {validationError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {validationError}
        </div>
      )}

      {/* Thumbnails preview */}
      <div className="grid grid-cols-2 gap-3">
        {frontImage && (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2">
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Front Card
            </span>
            <img
              src={frontImage}
              alt="Front"
              className="aspect-[1.586/1] w-full rounded-lg object-cover"
            />
          </div>
        )}
        {backImage && (
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2">
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Back Card
            </span>
            <img
              src={backImage}
              alt="Back"
              className="aspect-[1.586/1] w-full rounded-lg object-cover"
            />
          </div>
        )}
      </div>

      {/* Form Fields */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            icon={<User className="h-4 w-4 text-slate-400" />}
            label="Full Name"
            value={form.fullName}
            onChange={(v) => handleChange('fullName', v)}
            placeholder="e.g. Alex Morgan"
            required
          />
          <Field
            icon={<Phone className="h-4 w-4 text-slate-400" />}
            label="Phone Number"
            value={form.phone}
            onChange={(v) => handleChange('phone', v)}
            placeholder="e.g. +1 555 234 5678"
            type="tel"
          />
          <Field
            icon={<Mail className="h-4 w-4 text-slate-400" />}
            label="Email Address"
            value={form.email}
            onChange={(v) => handleChange('email', v)}
            placeholder="e.g. alex@company.com"
            type="email"
          />
          <Field
            icon={<Building2 className="h-4 w-4 text-slate-400" />}
            label="Company / Organization"
            value={form.company}
            onChange={(v) => handleChange('company', v)}
            placeholder="e.g. Acme Innovations"
          />
          <Field
            icon={<Briefcase className="h-4 w-4 text-slate-400" />}
            label="Job Title / Work"
            value={form.jobTitle}
            onChange={(v) => handleChange('jobTitle', v)}
            placeholder="e.g. Product Director"
          />
          <Field
            icon={<Globe className="h-4 w-4 text-slate-400" />}
            label="Website"
            value={form.website}
            onChange={(v) => handleChange('website', v)}
            placeholder="e.g. https://acme.com"
          />
        </div>

        <Field
          icon={<MapPin className="h-4 w-4 text-slate-400" />}
          label="Address"
          value={form.address}
          onChange={(v) => handleChange('address', v)}
          placeholder="Street, City, State, Postal Code"
        />

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <StickyNote className="h-3.5 w-3.5 text-slate-400" />
            Notes / Extra IDs
          </label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            placeholder="Employee ID, License No, Membership ID, or extra notes..."
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <button
            type="button"
            onClick={onBackToScan}
            disabled={isSaving}
            className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-700 transition"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-60 transition"
          >
            {isSaving ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Saving &amp; Sending...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Save &amp; Welcome
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

interface FieldProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}

const Field: React.FC<FieldProps> = ({
  icon,
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
}) => (
  <div>
    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
      {icon}
      {label}
      {required && <span className="text-rose-400">*</span>}
    </label>
    <input
      type={type}
      value={value}
      required={required}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
    />
  </div>
);

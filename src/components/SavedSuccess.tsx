import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Plus,
} from 'lucide-react';
import type { ContactRecord, NotificationOutcome } from '../../shared/types';

interface SavedSuccessProps {
  contact: ContactRecord;
  notifications: NotificationOutcome;
  onScanAnother: () => void;
  onOpenDashboard: () => void;
}

export const SavedSuccess: React.FC<SavedSuccessProps> = ({
  contact,
  notifications,
  onScanAnother,
  onOpenDashboard,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    const text = `To: ${contact.email}\nSubject: ${notifications.emailSubject ?? ''}\n\n${notifications.emailBody ?? ''}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-6 sm:p-8 text-center space-y-6 shadow-2xl">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/40">
        <CheckCircle2 className="h-9 w-9 text-emerald-400" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          {contact.fullName || 'Contact'} Registered!
        </h2>
        <p className="text-sm text-slate-400">
          Card images and contact details have been saved to the CardSync database.
        </p>
      </div>

      {/* Notification Status Cards */}
      <div className="mx-auto max-w-lg grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Mail className="h-4 w-4 text-indigo-400" />
              Welcome Email
            </span>
            <StatusPill status={notifications.emailStatus} />
          </div>
          <p className="text-xs text-slate-400 truncate">
            {contact.email || 'No email address provided'}
          </p>
          {notifications.emailStatus === 'fallback_ready' && (
            <p className="text-[11px] text-slate-500">
              SMTP/Resend not configured in <code className="text-slate-400">.env</code> — send manually below:
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {notifications.gmailLink && (
              <a
                href={notifications.gmailLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 transition"
              >
                Open in Gmail
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {notifications.mailtoLink && (
              <a
                href={notifications.mailtoLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-600/30 transition"
              >
                Mail App
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {notifications.emailBody && (
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
              >
                {copiedEmail ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copiedEmail ? 'Copied!' : 'Copy'}
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <MessageCircle className="h-4 w-4 text-emerald-400" />
              WhatsApp Welcome
            </span>
            <StatusPill status={notifications.whatsappStatus} />
          </div>
          <p className="text-xs text-slate-400 truncate">
            {contact.phone || 'No phone number provided'}
          </p>
          {notifications.whatsappLink && (
            <a
              href={notifications.whatsappLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-600/30 transition"
            >
              Open WhatsApp
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onScanAnother}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition"
        >
          <Plus className="h-4 w-4" />
          Scan Next Card
        </button>
        <button
          type="button"
          onClick={onOpenDashboard}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-6 py-3 text-sm font-medium text-slate-200 hover:bg-slate-700 transition"
        >
          <LayoutDashboard className="h-4 w-4" />
          View Admin Dashboard
        </button>
      </div>
    </div>
  );
};

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  if (status === 'sent') {
    return (
      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
        Sent
      </span>
    );
  }
  if (status === 'fallback_ready') {
    return (
      <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
        Link Ready
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
        Failed
      </span>
    );
  }
  return (
    <span className="rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-400">
      Skipped
    </span>
  );
};

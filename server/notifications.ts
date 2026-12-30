import nodemailer from 'nodemailer';
import type {
  AppSettings,
  NotificationOutcome,
  ProviderStatus,
} from '../shared/types.js';

export function interpolateTemplate(
  template: string,
  vars: { organizationName: string; fullName: string }
): string {
  return template
    .replace(/\[Organization Name\]/gi, vars.organizationName || 'CardSync')
    .replace(/\[Full Name\]/gi, vars.fullName || 'Guest');
}

export function getProviderStatus(settings: AppSettings): ProviderStatus {
  const geminiConfigured = Boolean(
    settings.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim()
  );

  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );

  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_WHATSAPP_FROM?.trim()
  );
  const hasMetaWhatsApp = Boolean(
    process.env.WHATSAPP_TOKEN?.trim() &&
      process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  );

  return {
    geminiConfigured,
    emailConfigured: hasResend || hasSmtp,
    emailProvider: hasResend ? 'resend' : hasSmtp ? 'smtp' : 'none',
    whatsappConfigured: hasTwilio || hasMetaWhatsApp,
    whatsappProvider: hasTwilio ? 'twilio' : hasMetaWhatsApp ? 'meta' : 'none',
  };
}

function formatPhoneDigits(phone: string): string {
  const primary = phone.split(/[,;/]/)[0]?.trim() ?? '';
  let digits = primary.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  const defaultCc = (process.env.DEFAULT_COUNTRY_CODE || '').replace(/[^\d]/g, '');
  if (defaultCc && !primary.startsWith('+') && digits.length === 10) {
    digits = `${defaultCc}${digits}`;
  }
  return digits;
}

export function buildFallbackLinks(
  contact: { fullName: string; email: string; phone: string },
  settings: AppSettings
): {
  mailtoLink?: string;
  gmailLink?: string;
  emailSubject?: string;
  emailBody?: string;
  whatsappLink?: string;
} {
  const vars = {
    organizationName: settings.organizationName,
    fullName: contact.fullName,
  };
  const subject = interpolateTemplate(settings.emailSubjectTemplate, vars);
  const emailBody = interpolateTemplate(settings.emailBodyTemplate, vars);
  const whatsappText = interpolateTemplate(settings.whatsappTemplate, vars);

  const cleanEmail = contact.email.trim();
  const mailtoLink = cleanEmail
    ? `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
        emailBody
      )}`
    : undefined;

  const gmailLink = cleanEmail
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
        cleanEmail
      )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody)}`
    : undefined;

  const digits = formatPhoneDigits(contact.phone);
  const whatsappLink = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(whatsappText)}`
    : undefined;

  return {
    mailtoLink,
    gmailLink,
    emailSubject: cleanEmail ? subject : undefined,
    emailBody: cleanEmail ? emailBody : undefined,
    whatsappLink,
  };
}

async function sendEmailViaProvider(
  to: string,
  subject: string,
  text: string
): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM?.trim() || 'CardSync <onboarding@resend.dev>',
        to: [to],
        subject,
        text,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Resend error (${res.status}): ${err.slice(0, 200)}`);
    }
    return;
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (host && user && pass) {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM?.trim() || user,
      to,
      subject,
      text,
    });
    return;
  }

  throw new Error('No email provider configured');
}

async function sendWhatsAppViaProvider(phone: string, text: string): Promise<void> {
  const digits = formatPhoneDigits(phone);
  if (!digits) {
    throw new Error('Invalid phone number for WhatsApp');
  }

  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_WHATSAPP_FROM?.trim();

  if (sid && authToken && from) {
    const toNumber = phone.trim().startsWith('+') ? `whatsapp:${phone.trim()}` : `whatsapp:+${digits}`;
    const params = new URLSearchParams({
      From: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
      To: toNumber,
      Body: text,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Twilio error (${res.status}): ${err.slice(0, 200)}`);
    }
    return;
  }

  const waToken = process.env.WHATSAPP_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (waToken && phoneNumberId) {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digits,
          type: 'text',
          text: { body: text },
        }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`WhatsApp Cloud API error (${res.status}): ${err.slice(0, 200)}`);
    }
    return;
  }

  throw new Error('No WhatsApp provider configured');
}

export async function dispatchWelcomeNotifications(
  contact: { fullName: string; email: string; phone: string },
  settings: AppSettings
): Promise<NotificationOutcome> {
  const status = getProviderStatus(settings);
  const vars = {
    organizationName: settings.organizationName,
    fullName: contact.fullName,
  };
  const subject = interpolateTemplate(settings.emailSubjectTemplate, vars);
  const emailBody = interpolateTemplate(settings.emailBodyTemplate, vars);
  const whatsappText = interpolateTemplate(settings.whatsappTemplate, vars);
  const fallback = buildFallbackLinks(contact, settings);

  let emailStatus: NotificationOutcome['emailStatus'] = 'skipped';
  let emailError: string | undefined;

  if (contact.email) {
    if (status.emailConfigured) {
      try {
        await sendEmailViaProvider(contact.email, subject, emailBody);
        emailStatus = 'sent';
      } catch (err) {
        emailStatus = settings.useFallbackLinks ? 'fallback_ready' : 'failed';
        emailError = err instanceof Error ? err.message : 'Email send failed';
      }
    } else if (settings.useFallbackLinks) {
      emailStatus = 'fallback_ready';
    }
  }

  let whatsappStatus: NotificationOutcome['whatsappStatus'] = 'skipped';
  let whatsappError: string | undefined;

  if (contact.phone && formatPhoneDigits(contact.phone).length >= 7) {
    if (status.whatsappConfigured) {
      try {
        await sendWhatsAppViaProvider(contact.phone, whatsappText);
        whatsappStatus = 'sent';
      } catch (err) {
        whatsappStatus = settings.useFallbackLinks ? 'fallback_ready' : 'failed';
        whatsappError = err instanceof Error ? err.message : 'WhatsApp send failed';
      }
    } else if (settings.useFallbackLinks) {
      whatsappStatus = 'fallback_ready';
    }
  }

  return {
    emailStatus,
    whatsappStatus,
    emailError,
    whatsappError,
    mailtoLink: settings.useFallbackLinks ? fallback.mailtoLink : undefined,
    gmailLink: settings.useFallbackLinks ? fallback.gmailLink : undefined,
    emailSubject: settings.useFallbackLinks ? fallback.emailSubject : undefined,
    emailBody: settings.useFallbackLinks ? fallback.emailBody : undefined,
    whatsappLink: settings.useFallbackLinks ? fallback.whatsappLink : undefined,
  };
}

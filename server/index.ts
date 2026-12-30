import 'dotenv/config';
import cors from 'cors';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  UPLOADS_DIR,
  createContact,
  deleteContact,
  getContactById,
  getSettings,
  listContacts,
  updateContact,
  updateSettings,
} from './db.js';
import { extractCardDetails } from './extract.js';
import {
  buildFallbackLinks,
  dispatchWelcomeNotifications,
  getProviderStatus,
} from './notifications.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

function saveBase64Image(dataUrl: string | undefined, prefix: string): string {
  if (!dataUrl) return '';
  if (dataUrl.startsWith('/uploads/')) return dataUrl;

  const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/s.exec(dataUrl.trim());
  if (!match) return '';

  const extRaw = match[1].toLowerCase();
  const ext = extRaw === 'jpeg' ? 'jpg' : extRaw.replace(/[^a-z0-9]/g, '') || 'png';
  const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(fullPath, Buffer.from(match[2], 'base64'));
  return `/uploads/${filename}`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateContactInput(email: string, phone: string): string | null {
  if (email && !EMAIL_RE.test(email)) {
    return 'Please enter a valid email address (e.g. name@company.com).';
  }
  if (phone) {
    const primary = phone.split(/[,;/]/)[0]?.trim() ?? '';
    const digits = primary.replace(/[^\d]/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return 'Phone number must contain 7 to 15 digits (include country code for WhatsApp).';
    }
  }
  return null;
}

function parsePositiveId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

app.get('/api/health', (_req, res) => {
  const settings = getSettings();
  res.json({
    ok: true,
    providers: getProviderStatus(settings),
  });
});

app.get('/api/settings', (_req, res) => {
  const settings = getSettings();
  const providers = getProviderStatus(settings);
  res.json({
    settings: {
      ...settings,
      geminiApiKey: settings.geminiApiKey ? '••••••••' : '',
    },
    hasStoredGeminiKey: Boolean(settings.geminiApiKey),
    providers,
  });
});

app.put('/api/settings', (req, res) => {
  const body = req.body ?? {};
  const payload: Record<string, unknown> = {
    organizationName: typeof body.organizationName === 'string' ? body.organizationName.trim() || 'CardSync' : undefined,
    emailSubjectTemplate: typeof body.emailSubjectTemplate === 'string' ? body.emailSubjectTemplate : undefined,
    emailBodyTemplate: typeof body.emailBodyTemplate === 'string' ? body.emailBodyTemplate : undefined,
    whatsappTemplate: typeof body.whatsappTemplate === 'string' ? body.whatsappTemplate : undefined,
    useFallbackLinks: typeof body.useFallbackLinks === 'boolean' ? body.useFallbackLinks : undefined,
  };

  if (typeof body.geminiApiKey === 'string' && body.geminiApiKey !== '••••••••') {
    payload.geminiApiKey = body.geminiApiKey.trim();
  }

  const updated = updateSettings(payload);
  res.json({
    settings: {
      ...updated,
      geminiApiKey: updated.geminiApiKey ? '••••••••' : '',
    },
    hasStoredGeminiKey: Boolean(updated.geminiApiKey),
    providers: getProviderStatus(updated),
  });
});

app.post('/api/extract', async (req, res) => {
  try {
    const { frontImage, backImage } = req.body ?? {};
    if (!frontImage || typeof frontImage !== 'string') {
      res.status(400).json({ error: 'frontImage (base64 data URL) is required.' });
      return;
    }
    const settings = getSettings();
    const result = await extractCardDetails(frontImage, backImage, settings.geminiApiKey);
    res.json(result);
  } catch (err) {
    console.error('[POST /api/extract]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to extract card details.',
    });
  }
});

app.get('/api/contacts', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const contacts = listContacts(q);
  const settings = getSettings();

  const enriched = contacts.map((c) => ({
    ...c,
    ...buildFallbackLinks(c, settings),
  }));
  res.json({ contacts: enriched });
});

app.get('/api/contacts/export.csv', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const contacts = listContacts(q);

  const headers = [
    'ID',
    'Full Name',
    'Phone',
    'Email',
    'Company',
    'Job Title',
    'Address',
    'Website',
    'Notes',
    'Email Status',
    'WhatsApp Status',
    'Date Added',
  ];

  const rows = contacts.map((c) =>
    [
      c.id,
      c.fullName,
      c.phone,
      c.email,
      c.company,
      c.jobTitle,
      c.address,
      c.website,
      c.notes,
      c.emailStatus,
      c.whatsappStatus,
      c.createdAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="cardsync-contacts.csv"');
  res.send(csv);
});

app.post('/api/contacts', async (req, res) => {
  try {
    const body = req.body ?? {};
    const fullName = String(body.fullName ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const email = String(body.email ?? '').trim();
    const address = String(body.address ?? '').trim();
    const company = String(body.company ?? '').trim();
    const jobTitle = String(body.jobTitle ?? '').trim();
    const website = String(body.website ?? '').trim();
    const notes = String(body.notes ?? '').trim();

    if (!fullName && !email && !phone) {
      res.status(400).json({ error: 'Provide at least a name, phone, or email.' });
      return;
    }

    const validationError = validateContactInput(email, phone);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    const frontImageUrl = saveBase64Image(body.frontImage, 'front');
    const backImageUrl = saveBase64Image(body.backImage, 'back');

    const settings = getSettings();
    const notificationOutcome = await dispatchWelcomeNotifications(
      { fullName, email, phone },
      settings
    );

    const record = createContact({
      fullName,
      phone,
      email,
      address,
      company,
      jobTitle,
      website,
      notes,
      frontImageUrl,
      backImageUrl,
      emailStatus: notificationOutcome.emailStatus,
      whatsappStatus: notificationOutcome.whatsappStatus,
      emailError: notificationOutcome.emailError ?? null,
      whatsappError: notificationOutcome.whatsappError ?? null,
    });

    res.status(201).json({
      contact: record,
      notifications: notificationOutcome,
    });
  } catch (err) {
    console.error('[POST /api/contacts]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to save contact.',
    });
  }
});

app.post('/api/contacts/:id/notify', async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid contact ID.' });
      return;
    }
    const existing = getContactById(id);
    if (!existing) {
      res.status(404).json({ error: 'Contact not found.' });
      return;
    }

    const settings = getSettings();
    const outcome = await dispatchWelcomeNotifications(existing, settings);
    const updated = updateContact(id, {
      emailStatus: outcome.emailStatus,
      whatsappStatus: outcome.whatsappStatus,
      emailError: outcome.emailError ?? null,
      whatsappError: outcome.whatsappError ?? null,
    });

    res.json({ contact: updated, notifications: outcome });
  } catch (err) {
    console.error('[POST /api/contacts/:id/notify]', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to send notifications.',
    });
  }
});

app.put('/api/contacts/:id', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid contact ID.' });
    return;
  }
  const body = req.body ?? {};
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const validationError = validateContactInput(email, phone);
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  const updated = updateContact(id, {
    fullName: typeof body.fullName === 'string' ? body.fullName.trim() : undefined,
    phone: typeof body.phone === 'string' ? phone : undefined,
    email: typeof body.email === 'string' ? email : undefined,
    address: typeof body.address === 'string' ? body.address.trim() : undefined,
    company: typeof body.company === 'string' ? body.company.trim() : undefined,
    jobTitle: typeof body.jobTitle === 'string' ? body.jobTitle.trim() : undefined,
    website: typeof body.website === 'string' ? body.website.trim() : undefined,
    notes: typeof body.notes === 'string' ? body.notes.trim() : undefined,
    emailStatus: body.emailStatus,
    whatsappStatus: body.whatsappStatus,
  });

  if (!updated) {
    res.status(404).json({ error: 'Contact not found.' });
    return;
  }
  res.json({ contact: updated });
});

app.delete('/api/contacts/:id', (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid contact ID.' });
    return;
  }
  const deleted = deleteContact(id);
  if (!deleted) {
    res.status(404).json({ error: 'Contact not found.' });
    return;
  }
  res.json({ ok: true });
});

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`CardSync server listening on http://localhost:${PORT}`);
});

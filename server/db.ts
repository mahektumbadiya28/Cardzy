import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, ContactRecord, NotificationStatus } from '../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'cardsync.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '',
    job_title TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    front_image_url TEXT NOT NULL DEFAULT '',
    back_image_url TEXT NOT NULL DEFAULT '',
    email_status TEXT NOT NULL DEFAULT 'skipped',
    whatsapp_status TEXT NOT NULL DEFAULT 'skipped',
    email_error TEXT,
    whatsapp_error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    organization_name TEXT NOT NULL DEFAULT 'CardSync',
    email_subject_template TEXT NOT NULL DEFAULT 'Welcome to [Organization Name]!',
    email_body_template TEXT NOT NULL DEFAULT 'Hi [Full Name],\n\nWelcome to [Organization Name]! Thank you for visiting/joining us. Your details have been safely registered.\n\nBest regards,\nThe [Organization Name] Team',
    whatsapp_template TEXT NOT NULL DEFAULT 'Welcome to [Organization Name]! Thank you for visiting/joining us. Your details have been safely registered.',
    use_fallback_links INTEGER NOT NULL DEFAULT 1,
    gemini_api_key TEXT NOT NULL DEFAULT ''
  );

  INSERT OR IGNORE INTO settings (id) VALUES (1);
`);

interface ContactRow {
  id: number;
  full_name: string;
  phone: string;
  email: string;
  address: string;
  company: string;
  job_title: string;
  website: string;
  notes: string;
  front_image_url: string;
  back_image_url: string;
  email_status: string;
  whatsapp_status: string;
  email_error: string | null;
  whatsapp_error: string | null;
  created_at: string;
  updated_at: string;
}

function mapContactRow(row: ContactRow): ContactRecord {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    company: row.company,
    jobTitle: row.job_title,
    website: row.website,
    notes: row.notes,
    frontImageUrl: row.front_image_url,
    backImageUrl: row.back_image_url,
    emailStatus: row.email_status as NotificationStatus,
    whatsappStatus: row.whatsapp_status as NotificationStatus,
    emailError: row.email_error,
    whatsappError: row.whatsapp_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getSettings(): AppSettings {
  const row = db.prepare('SELECT * FROM settings WHERE id = 1').get() as {
    organization_name: string;
    email_subject_template: string;
    email_body_template: string;
    whatsapp_template: string;
    use_fallback_links: number;
    gemini_api_key: string;
  };
  return {
    organizationName: row.organization_name,
    emailSubjectTemplate: row.email_subject_template,
    emailBodyTemplate: row.email_body_template,
    whatsappTemplate: row.whatsapp_template,
    useFallbackLinks: Boolean(row.use_fallback_links),
    geminiApiKey: row.gemini_api_key || '',
  };
}

export function updateSettings(input: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const next: AppSettings = {
    organizationName: input.organizationName ?? current.organizationName,
    emailSubjectTemplate: input.emailSubjectTemplate ?? current.emailSubjectTemplate,
    emailBodyTemplate: input.emailBodyTemplate ?? current.emailBodyTemplate,
    whatsappTemplate: input.whatsappTemplate ?? current.whatsappTemplate,
    useFallbackLinks: input.useFallbackLinks ?? current.useFallbackLinks,
    geminiApiKey: input.geminiApiKey !== undefined ? input.geminiApiKey : current.geminiApiKey,
  };

  db.prepare(`
    UPDATE settings
    SET organization_name = ?,
        email_subject_template = ?,
        email_body_template = ?,
        whatsapp_template = ?,
        use_fallback_links = ?,
        gemini_api_key = ?
    WHERE id = 1
  `).run(
    next.organizationName,
    next.emailSubjectTemplate,
    next.emailBodyTemplate,
    next.whatsappTemplate,
    next.useFallbackLinks ? 1 : 0,
    next.geminiApiKey ?? ''
  );

  return getSettings();
}

export function listContacts(query?: string): ContactRecord[] {
  const q = query?.trim();
  if (!q) {
    const rows = db.prepare('SELECT * FROM contacts ORDER BY datetime(created_at) DESC, id DESC').all() as ContactRow[];
    return rows.map(mapContactRow);
  }
  const like = `%${q}%`;
  const rows = db
    .prepare(`
      SELECT * FROM contacts
      WHERE full_name LIKE ?
         OR phone LIKE ?
         OR email LIKE ?
         OR company LIKE ?
         OR job_title LIKE ?
         OR address LIKE ?
         OR notes LIKE ?
      ORDER BY datetime(created_at) DESC, id DESC
    `)
    .all(like, like, like, like, like, like, like) as ContactRow[];
  return rows.map(mapContactRow);
}

export function getContactById(id: number): ContactRecord | null {
  const row = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id) as ContactRow | undefined;
  return row ? mapContactRow(row) : null;
}

export function createContact(input: {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  company: string;
  jobTitle: string;
  website: string;
  notes: string;
  frontImageUrl: string;
  backImageUrl: string;
  emailStatus: NotificationStatus;
  whatsappStatus: NotificationStatus;
  emailError?: string | null;
  whatsappError?: string | null;
}): ContactRecord {
  const result = db
    .prepare(`
      INSERT INTO contacts (
        full_name, phone, email, address, company, job_title, website, notes,
        front_image_url, back_image_url, email_status, whatsapp_status, email_error, whatsapp_error
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      input.fullName,
      input.phone,
      input.email,
      input.address,
      input.company,
      input.jobTitle,
      input.website,
      input.notes,
      input.frontImageUrl,
      input.backImageUrl,
      input.emailStatus,
      input.whatsappStatus,
      input.emailError ?? null,
      input.whatsappError ?? null
    );

  return getContactById(Number(result.lastInsertRowid))!;
}

export function updateContact(
  id: number,
  input: Partial<{
    fullName: string;
    phone: string;
    email: string;
    address: string;
    company: string;
    jobTitle: string;
    website: string;
    notes: string;
    emailStatus: NotificationStatus;
    whatsappStatus: NotificationStatus;
    emailError: string | null;
    whatsappError: string | null;
  }>
): ContactRecord | null {
  const existing = getContactById(id);
  if (!existing) return null;

  db.prepare(`
    UPDATE contacts
    SET full_name = ?,
        phone = ?,
        email = ?,
        address = ?,
        company = ?,
        job_title = ?,
        website = ?,
        notes = ?,
        email_status = ?,
        whatsapp_status = ?,
        email_error = ?,
        whatsapp_error = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    input.fullName ?? existing.fullName,
    input.phone ?? existing.phone,
    input.email ?? existing.email,
    input.address ?? existing.address,
    input.company ?? existing.company,
    input.jobTitle ?? existing.jobTitle,
    input.website ?? existing.website,
    input.notes ?? existing.notes,
    input.emailStatus ?? existing.emailStatus,
    input.whatsappStatus ?? existing.whatsappStatus,
    input.emailError !== undefined ? input.emailError : existing.emailError ?? null,
    input.whatsappError !== undefined ? input.whatsappError : existing.whatsappError ?? null,
    id
  );

  return getContactById(id);
}

export function deleteContact(id: number): boolean {
  const existing = getContactById(id);
  if (!existing) return false;

  for (const url of [existing.frontImageUrl, existing.backImageUrl]) {
    if (url.startsWith('/uploads/')) {
      const filePath = path.join(UPLOADS_DIR, path.basename(url));
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore cleanup error
        }
      }
    }
  }

  const res = db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
  return res.changes > 0;
}

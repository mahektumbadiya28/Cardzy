import type {
  AppSettings,
  ContactRecord,
  ExtractedCardData,
  ExtractResponse,
  NotificationOutcome,
  ProviderStatus,
} from '../shared/types';

export interface EnrichedContact extends ContactRecord {
  mailtoLink?: string;
  gmailLink?: string;
  emailSubject?: string;
  emailBody?: string;
  whatsappLink?: string;
}

export async function fetchSettings(): Promise<{
  settings: AppSettings;
  hasStoredGeminiKey: boolean;
  providers: ProviderStatus;
}> {
  const res = await fetch('/api/settings');
  if (!res.ok) throw new Error('Failed to load settings');
  return res.json();
}

export async function saveSettings(
  payload: Partial<AppSettings>
): Promise<{
  settings: AppSettings;
  hasStoredGeminiKey: boolean;
  providers: ProviderStatus;
}> {
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to save settings');
  return res.json();
}

export async function extractCardData(
  frontImage: string,
  backImage?: string
): Promise<ExtractResponse> {
  const res = await fetch('/api/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ frontImage, backImage }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Extraction failed');
  }
  return res.json();
}

export async function saveContact(
  data: ExtractedCardData & { frontImage?: string; backImage?: string }
): Promise<{ contact: ContactRecord; notifications: NotificationOutcome }> {
  const res = await fetch('/api/contacts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to save contact');
  }
  return res.json();
}

export async function fetchContacts(query?: string): Promise<EnrichedContact[]> {
  const url = query?.trim()
    ? `/api/contacts?q=${encodeURIComponent(query.trim())}`
    : '/api/contacts';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch contacts');
  const data = await res.json();
  return data.contacts;
}

export async function updateContactRecord(
  id: number,
  data: Partial<ContactRecord>
): Promise<ContactRecord> {
  const res = await fetch(`/api/contacts/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update contact');
  }
  const json = await res.json();
  return json.contact;
}

export async function deleteContactRecord(id: number): Promise<void> {
  const res = await fetch(`/api/contacts/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete contact');
  }
}

export async function resendWelcome(
  id: number
): Promise<{ contact: ContactRecord; notifications: NotificationOutcome }> {
  const res = await fetch(`/api/contacts/${id}/notify`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to resend welcome notifications');
  return res.json();
}

export interface ExtractedCardData {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  company: string;
  jobTitle: string;
  website: string;
  notes: string;
}

export type NotificationStatus = 'sent' | 'fallback_ready' | 'skipped' | 'failed';

export interface ContactRecord extends ExtractedCardData {
  id: number;
  frontImageUrl: string;
  backImageUrl: string;
  emailStatus: NotificationStatus;
  whatsappStatus: NotificationStatus;
  emailError?: string | null;
  whatsappError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  organizationName: string;
  emailSubjectTemplate: string;
  emailBodyTemplate: string;
  whatsappTemplate: string;
  useFallbackLinks: boolean;
  geminiApiKey?: string;
}

export interface ProviderStatus {
  geminiConfigured: boolean;
  emailConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  whatsappConfigured: boolean;
  whatsappProvider: 'twilio' | 'meta' | 'none';
}

export interface NotificationOutcome {
  emailStatus: NotificationStatus;
  whatsappStatus: NotificationStatus;
  emailError?: string;
  whatsappError?: string;
  mailtoLink?: string;
  gmailLink?: string;
  emailSubject?: string;
  emailBody?: string;
  whatsappLink?: string;
}

export interface ExtractResponse {
  data: ExtractedCardData;
  provider: 'gemini' | 'tesseract';
  rawText?: string;
  warning?: string;
}

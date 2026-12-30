import Tesseract from 'tesseract.js';
import type { ExtractedCardData, ExtractResponse } from '../shared/types.js';

const EMPTY_DATA: ExtractedCardData = {
  fullName: '',
  phone: '',
  email: '',
  address: '',
  company: '',
  jobTitle: '',
  website: '',
  notes: '',
};

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl.trim());
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function cleanJsonString(raw: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw);
  return (fenced ? fenced[1] : raw).trim();
}

function normalizeExtracted(obj: Partial<ExtractedCardData>): ExtractedCardData {
  return {
    fullName: String(obj.fullName ?? '').trim(),
    phone: String(obj.phone ?? '').trim(),
    email: String(obj.email ?? '').trim(),
    address: String(obj.address ?? '').trim(),
    company: String(obj.company ?? '').trim(),
    jobTitle: String(obj.jobTitle ?? '').trim(),
    website: String(obj.website ?? '').trim(),
    notes: String(obj.notes ?? '').trim(),
  };
}

async function extractWithGemini(
  apiKey: string,
  frontImage: string,
  backImage?: string
): Promise<ExtractedCardData> {
  const parts: Array<Record<string, unknown>> = [
    {
      text: `You are an expert OCR and business/ID card parser.
Inspect the provided card images (Front side, and Back side if provided) and extract all contact and identification details into a single JSON object with these exact keys:
- fullName: Full person name
- phone: Primary phone number (include country code if visible; if multiple, separate with ", ")
- email: Email address
- address: Full street/mailing address
- company: Company or organization name
- jobTitle: Job title, role, or department
- website: Website URL
- notes: Any extra IDs (e.g. Employee ID, License/Card ID, Member No, Tax ID), social handles, or additional notes

Return ONLY valid JSON with these 8 string keys. Use "" for any field not found.`,
    },
  ];

  const front = parseDataUrl(frontImage);
  if (front) {
    parts.push({ inline_data: { mime_type: front.mimeType, data: front.data } });
  }
  if (backImage) {
    const back = parseDataUrl(backImage);
    if (back) {
      parts.push({ inline_data: { mime_type: back.mimeType, data: back.data } });
    }
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  if (!text) {
    throw new Error('Gemini returned an empty response');
  }

  let parsed: Partial<ExtractedCardData>;
  try {
    parsed = JSON.parse(cleanJsonString(text)) as Partial<ExtractedCardData>;
  } catch {
    throw new Error('Gemini returned malformed JSON that could not be parsed.');
  }
  return normalizeExtracted(parsed);
}

/**
 * Heuristic parser for raw OCR text when Gemini API is unavailable.
 */
function parseOcrText(rawText: string): ExtractedCardData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const joined = lines.join('\n');

  // Email
  const emailMatch = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.exec(joined);
  const email = emailMatch ? emailMatch[0] : '';

  // Website
  const websiteMatch =
    /(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s]*)?/gi.exec(
      joined.replace(email, '')
    );
  const website =
    websiteMatch && !websiteMatch[0].includes('@') && /\.[a-z]{2,}/i.test(websiteMatch[0])
      ? websiteMatch[0]
      : '';

  // Phone numbers
  const phoneMatches = joined.match(/(?:\+?\d[\d\s().-]{7,}\d)/g) ?? [];
  const phones = [...new Set(phoneMatches.map((p) => p.trim()))].filter(
    (p) => p.replace(/\D/g, '').length >= 7 && p.replace(/\D/g, '').length <= 15
  );
  const phone = phones.slice(0, 2).join(', ');

  // ID numbers / extra notes
  const idMatches = joined.match(/(?:ID|No\.?|Emp|Employee|Member|Reg)[\s:#-]*[A-Z0-9-]{3,}/gi) ?? [];

  // Address heuristics (lines with street words, zip codes, or numbers + commas)
  const addressLines = lines.filter((line) =>
    /\b(street|st\.?|ave|avenue|road|rd\.?|blvd|lane|ln\.?|drive|dr\.?|suite|ste|floor|fl\.?|box|zip|city|state|india|usa|uk|\d{5,6})\b/i.test(
      line
    ) && !line.includes('@')
  );
  const address = addressLines.slice(0, 2).join(', ');

  // Remaining candidate lines for Name, Job Title, Company
  const used = new Set([email, website, ...phones, ...addressLines]);
  const candidates = lines.filter((l) => {
    if (used.has(l)) return false;
    if (email && l.includes(email)) return false;
    if (phones.some((p) => l.includes(p))) return false;
    return l.length >= 2 && l.length <= 60;
  });

  const titleKeywords =
    /\b(ceo|cto|cfo|coo|founder|director|manager|engineer|developer|designer|consultant|specialist|lead|head|president|vp|officer|analyst|architect|coordinator|representative|executive|partner|doctor|dr\.?)\b/i;
  const companyKeywords =
    /\b(inc\.?|llc|ltd\.?|corp\.?|corporation|technologies|tech|solutions|systems|studio|group|labs|agency|services|partners|enterprises|university|hospital|institute|org)\b/i;

  let fullName = '';
  let jobTitle = '';
  let company = '';
  const extraNotes: string[] = [...idMatches];

  for (const line of candidates) {
    if (!jobTitle && titleKeywords.test(line)) {
      jobTitle = line;
    } else if (!company && companyKeywords.test(line)) {
      company = line;
    } else if (!fullName && /^[A-Za-z.'\-\s]{3,40}$/.test(line) && line.split(/\s+/).length <= 4) {
      fullName = line;
    } else {
      extraNotes.push(line);
    }
  }

  if (!fullName && candidates.length > 0) {
    fullName = candidates[0];
  }
  if (!company && candidates.length > 1 && candidates[1] !== fullName && candidates[1] !== jobTitle) {
    company = candidates[1];
  }

  return {
    fullName,
    phone,
    email,
    address,
    company,
    jobTitle,
    website,
    notes: [...new Set(extraNotes)].slice(0, 4).join(' | '),
  };
}

async function extractWithTesseract(frontImage: string, backImage?: string): Promise<{
  data: ExtractedCardData;
  rawText: string;
}> {
  const texts: string[] = [];
  const frontParsed = parseDataUrl(frontImage);
  if (frontParsed) {
    const buf = Buffer.from(frontParsed.data, 'base64');
    const res = await Tesseract.recognize(buf, 'eng');
    if (res.data.text) texts.push(res.data.text);
  }
  if (backImage) {
    const backParsed = parseDataUrl(backImage);
    if (backParsed) {
      const buf = Buffer.from(backParsed.data, 'base64');
      const res = await Tesseract.recognize(buf, 'eng');
      if (res.data.text) texts.push(res.data.text);
    }
  }
  const rawText = texts.join('\n---\n').trim();
  return {
    data: rawText ? parseOcrText(rawText) : { ...EMPTY_DATA },
    rawText,
  };
}

export async function extractCardDetails(
  frontImage: string,
  backImage: string | undefined,
  geminiApiKey?: string
): Promise<ExtractResponse> {
  const apiKey = geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();

  if (apiKey) {
    try {
      const data = await extractWithGemini(apiKey, frontImage, backImage);
      return { data, provider: 'gemini' };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini extraction failed';
      console.warn('[extract] Gemini failed, falling back to local OCR:', message);
      const { data, rawText } = await extractWithTesseract(frontImage, backImage);
      return {
        data,
        provider: 'tesseract',
        rawText,
        warning: `Gemini API failed (${message}); used local Tesseract OCR fallback.`,
      };
    }
  }

  const { data, rawText } = await extractWithTesseract(frontImage, backImage);
  return {
    data,
    provider: 'tesseract',
    rawText,
  };
}

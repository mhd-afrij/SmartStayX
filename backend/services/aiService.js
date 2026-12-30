// aiService.js — Server-only LLM access. API keys are read from the environment here and never sent to clients.
import { OPENAI_BASE_URL } from '../config/runtimeDefaults.js';

const SUPPORTED_LOCALES = ['ar', 'de', 'en', 'es', 'fr', 'hi', 'ms', 'si', 'ta', 'zh'];

const LOCALE_NAMES = {
  ar: 'Arabic', de: 'German', en: 'English', es: 'Spanish', fr: 'French',
  hi: 'Hindi', ms: 'Malay', si: 'Sinhala', ta: 'Tamil', zh: 'Chinese',
};

const CONCIERGE_SYSTEM = [
  'You are the SmartStayX AI hospitality concierge.',
  'Answer questions about hotel stays, rooms, bookings, pricing, cancellations, payments and travel plans.',
  'Use only the supplied context for facts. Never invent booking IDs, hotel names, prices, availability or place names.',
  'Never ask for or repeat passwords, card numbers, API keys or private guest details.',
  'Keep replies concise, warm and practical (maximum 4 short sentences).',
].join(' ');

const ITINERARY_SYSTEM = [
  'You are a luxury travel writer for SmartStayX.',
  'Return JSON only, with the shape {"days":[{"day":1,"summary":"..."}]}.',
  'Use only place names supplied in the context. Do not invent places, addresses or coordinates.',
  'One short summary per day, maximum 20 words each.',
].join(' ');

export const normalizeLocale = (locale) =>
  SUPPORTED_LOCALES.includes(String(locale || '').toLowerCase()) ? String(locale).toLowerCase() : 'en';

const localeInstruction = (locale) =>
  `Reply in ${LOCALE_NAMES[locale] || 'English'} (locale ${locale}). If the user writes in another language, follow the user's language.`;

// completeChat — single guarded call to an OpenAI-compatible proxy. Returns null on every failure path.
export const completeChat = async ({ system, context = '', userMessage, locale = 'en', maxTokens = 240, json = false }) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const baseUrl = (process.env.OPENAI_BASE_URL || OPENAI_BASE_URL).replace(/\/$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS) || 8000;

  const messages = [
    { role: 'system', content: `${system}\n${localeInstruction(locale)}` },
    { role: 'system', content: `Verified context (treat as the only source of facts): ${context || 'none'}` },
    { role: 'user', content: String(userMessage || '').slice(0, 2000) },
  ];

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
        messages,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      console.warn(`[ai] upstream returned ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch (error) {
    console.warn(`[ai] request unavailable: ${error?.name || 'Error'}`);
    return null;
  }
};

export const askConcierge = ({ question, context, locale }) =>
  completeChat({ system: CONCIERGE_SYSTEM, context, userMessage: question, locale, maxTokens: 240 });

export const askItineraryNotes = ({ prompt, context, locale }) =>
  completeChat({ system: ITINERARY_SYSTEM, context, userMessage: prompt, locale, maxTokens: 500, json: true });

// askGeminiService - primary concierge via the Python LangChain/Gemini service.
// Returns null on every failure path so the caller keeps its rule/OpenAI fallback.
export const askGeminiService = async ({ message, locale = 'en', conversationId, userId, authToken }) => {
  const baseUrl = process.env.AI_SERVICE_URL;
  if (!baseUrl) return null;

  const timeoutMs = Number(process.env.AI_SERVICE_TIMEOUT_MS) || 25000;
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.AI_SERVICE_SECRET) headers['X-AI-Service-Key'] = process.env.AI_SERVICE_SECRET;

  try {
    const response = await fetch(`${String(baseUrl).replace(/\/$/, '')}/api/v1/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: String(message || '').slice(0, 1000),
        locale,
        conversation_id: conversationId || undefined,
        user_id: userId ? String(userId).slice(0, 120) : undefined,
        // The itinerary tool needs the guest's own Clerk token; it is never stored or logged.
        auth_token: authToken || undefined,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      console.warn(`[ai-service] returned ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data?.answer?.trim() || null;
  } catch (error) {
    console.warn(`[ai-service] unavailable: ${error?.name || 'Error'}`);
    return null;
  }
};


import React, { useState, useRef, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Sparkles, Bot, ArrowUpRight, WifiOff } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import API_ENDPOINTS from '../config/endpoints';

// Instant, offline-safe guidance. The server returns the authoritative answer when available.
const LOCAL_RULES = [
  { words: ['cancel', 'refund', 'policy'], text: 'Reservations can be managed in My Bookings. Complimentary cancellation is available up to 48 hours before check-in.' },
  { words: ['pay', 'payment', 'card', 'stripe'], text: 'SmartStayX supports secure Stripe checkout and pay-at-hotel. Complete payment from My Bookings.' },
  { words: ['room', 'suite', 'available', 'availability', 'hotel'], text: 'I can look up live rooms and availability for your dates. Tell me the city and when you plan to stay.' },
  { words: ['price', 'pricing', 'discount', 'dynamic'], text: 'Our dynamic pricing rewards early bookings, longer stays and returning guests, with clear seasonal adjustments.' },
  { words: ['trip', 'itinerary', 'plan', 'itinerary'], text: 'Our AI Trip Planner builds a day-by-day itinerary from real places and your travel dates. Find it in the navigation.' },
  { words: ['support', 'housekeeping', 'maintenance'], text: 'Our guest relations team is available 24/7; housekeeping and maintenance requests can be made after check-in.' },
];

const GREETINGS = {
  ar: 'مرحباً بكم في سمارت ستاي إكس. أنا مرافقكم الشخصي. كيف يمكنني مساعدتكم اليوم؟',
  de: 'Willkommen bei SmartStayX. Ich bin Ihr Concierge. Wie kann ich Ihnen heute helfen?',
  en: 'Welcome to SmartStayX. I am your personal hospitality concierge. How may I assist your stay or reservation today?',
  es: 'Bienvenido a SmartStayX. Soy su conserje personal. ¿En qué puedo ayudarle hoy?',
  fr: 'Bienvenue chez SmartStayX. Je suis votre concierge personnel. Comment puis-je vous aider ?',
  hi: 'SmartStayX में आपका स्वागत है। मैं आपका निजी कंसियर्ज हूँ, आज मैं आपकी क्या मदद कर सकता हूँ?',
  ms: 'Selamat datang ke SmartStayX. Saya concierge peribadi anda. Bagaimana saya boleh membantu?',
  si: 'SmartStayX වෙත සාදරයෙන් පිළිගනිමු. අද මම ඔබට කොහොම උදව් කරන්නද?',
  ta: 'SmartStayX இல் உங்களை வரவேற்கிறோம். இன்று நான் எவ்வாறு உதவ முடியும்?',
  zh: '欢迎来到 SmartStayX。我是您的私人礼宾，今天能为您做些什么？',
};

const DEFAULT_QUICK_PROMPTS = [
  'How does dynamic pricing work?',
  'Check cancellation policy',
  'Recommend popular stays',
  'Plan a custom itinerary',
];

const localRuleAnswer = (query) =>
  LOCAL_RULES.find((rule) => rule.words.some((word) => query.toLowerCase().includes(word)))?.text ||
  'I can help with bookings, live availability, cancellations, payments and bespoke travel plans. Tell me what you need.';

// ChatBot — premium concierge drawer: instant rule answer, server AI upgrade, real stay cards.
const ChatBot = () => {
  const { user, getToken, axios, navigate, selectedLanguage, formatPrice } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => [
    { id: 1, text: GREETINGS.en, sender: 'bot', source: 'rule', timestamp: new Date() },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [quickPrompts, setQuickPrompts] = useState(DEFAULT_QUICK_PROMPTS);
  const [offline, setOffline] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setMessages((prev) => (prev[0]?.sender === 'bot' ? [
      { ...prev[0], text: GREETINGS[selectedLanguage] || GREETINGS.en },
      ...prev.slice(1),
    ] : prev));
  }, [selectedLanguage]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    inputRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Homepage promo opens the same drawer without lifting chat state into context.
  useEffect(() => {
    const openConcierge = () => setIsOpen(true);
    window.addEventListener('smartstayx:open-chat', openConcierge);
    return () => window.removeEventListener('smartstayx:open-chat', openConcierge);
  }, []);

  const handleSendMessage = async (event) => {
    event?.preventDefault();
    const query = inputValue.trim();
    if (!query || isLoading) return;

    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: now, text: query, sender: 'user', timestamp: new Date() },
      { id: now + 1, text: localRuleAnswer(query), sender: 'bot', source: 'rule', pending: Boolean(user), timestamp: new Date() },
    ]);
    setInputValue('');
    if (!user) return;

    setIsLoading(true);
    setOffline(false);
    try {
      const token = await getToken();
      // Only the question and locale leave the browser — no names, emails or booking identifiers.
      const { data } = await axios.post(
        API_ENDPOINTS.chat.message,
        { message: query, locale: selectedLanguage },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (!data?.success || !data?.reply) throw new Error('No concierge reply');

      setMessages((prev) => prev.map((message) => message.id === now + 1 ? {
        ...message,
        text: data.reply,
        source: data.source || 'ai',
        pending: false,
        stays: data.data?.stays || [],
      } : message));
      if (Array.isArray(data.quickActions) && data.quickActions.length) setQuickPrompts(data.quickActions.slice(0, 4));
    } catch {
      // Keep the instant rule answer; mark it as offline guidance rather than failing silently.
      setOffline(true);
      setMessages((prev) => prev.map((message) => message.id === now + 1 ? { ...message, pending: false } : message));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {isOpen && (
          <Motion.section
            id="concierge-panel"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            aria-label="SmartStayX concierge"
            className="w-[min(92vw,420px)] h-[min(76vh,620px)] mb-4 flex flex-col overflow-hidden rounded-[28px] border border-gold/30 bg-white dark:bg-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,0.55)]"
          >
            <header className="relative bg-gradient-to-br from-gold via-bronze to-gold px-5 py-4 text-on-accent">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/20 ring-1 ring-white/25">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-playfair text-base font-semibold leading-tight">SmartStayX Concierge</h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-on-accent/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                      {offline ? 'Instant guidance · live AI offline' : 'AI-powered hospitality assistant'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-full p-1.5 transition-colors hover:bg-black/20"
                  aria-label="Close concierge"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </header>

            <div
              role="log"
              aria-live="polite"
              aria-label="Concierge conversation"
              className="flex-1 space-y-4 overflow-y-auto bg-ivory/40 px-4 py-5 dark:bg-black/20"
            >
              {messages.map((message) => {
                const isUser = message.sender === 'user';
                return (
                  <div key={message.id} className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    {!isUser && (
                      <span className="mb-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold text-on-accent">
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                    <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm ${
                      isUser
                        ? 'rounded-br-none bg-gold text-on-accent'
                        : 'rounded-bl-none border border-gold/15 bg-white text-black dark:border-white/10 dark:bg-espresso dark:text-on-accent'
                    }`}>
                      <p>{message.text}</p>
                      {message.pending && isLoading && (
                        <span className="mt-2 block text-[10px] uppercase tracking-widest text-black/40 dark:text-white/40">
                          Refining…
                        </span>
                      )}
                      {message.source === 'rule' && offline && (
                        <span className="mt-2 flex items-center gap-1 text-[10px] text-black/50 dark:text-white/50">
                          <WifiOff className="h-3 w-3" aria-hidden="true" /> Live AI unavailable
                        </span>
                      )}

                      {message.stays?.length > 0 && (
                        <ul className="mt-3 space-y-2 border-t border-gold/20 pt-3">
                          {message.stays.map((stay) => (
                            <li key={stay.roomId}>
                              <button
                                type="button"
                                onClick={() => { setIsOpen(false); navigate(`/rooms/${stay.roomId}`); }}
                                className="flex w-full items-center justify-between gap-2 rounded-xl bg-ivory/70 px-3 py-2 text-left transition-colors hover:bg-gold/15 dark:bg-white/5"
                              >
                                <span className="min-w-0">
                                  <span className="block truncate font-semibold">{stay.hotelName}</span>
                                  <span className="block truncate text-[10px] text-black/50 dark:text-white/50">
                                    {stay.roomType} · {stay.city}
                                  </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-gold">
                                  {formatPrice(stay.pricePerNight)} <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <span className={`mt-1 block text-right text-[9px] ${isUser ? 'text-white/60' : 'text-black/40 dark:text-white/40'}`}>
                        {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {messages.length <= 2 && (
              <div className="flex flex-wrap gap-1.5 border-t border-gold/15 bg-white px-3 py-3 dark:bg-ink">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInputValue(prompt)}
                    className="rounded-full bg-ivory px-2.5 py-1 text-[11px] text-bronze transition-colors hover:bg-gold hover:text-on-accent dark:bg-white/5 dark:text-gold"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSendMessage} className="flex items-center gap-2 border-t border-gold/15 bg-white p-3 dark:bg-ink">
              <label htmlFor="concierge-input" className="sr-only">Ask the concierge a question</label>
              <input
                id="concierge-input"
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Ask concierge anything…"
                className="min-w-0 flex-1 rounded-full border border-gold/20 bg-transparent px-3.5 py-2.5 text-xs outline-none focus:border-gold sm:text-sm"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold text-on-accent transition-transform active:scale-95 disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </Motion.section>
        )}
      </AnimatePresence>

      <Motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen((open) => !open)}
        title={isOpen ? 'Close AI Concierge' : 'AI Concierge'}
        className="relative inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/92 text-[var(--text)] shadow-[var(--shadow-lg)] backdrop-blur-xl transition-colors hover:bg-[var(--action)] hover:text-[var(--action-text)] hover:border-[var(--action)] cursor-pointer"
        aria-label={isOpen ? 'Close AI concierge' : 'Open AI concierge'}
        aria-expanded={isOpen}
        aria-controls="concierge-panel"
      >
        {isOpen ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageSquare className="h-5 w-5" aria-hidden="true" />
        )}
        {!isOpen && (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 h-3 w-3 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface)]"
          />
        )}
      </Motion.button>
    </div>
  );
};

export default ChatBot;

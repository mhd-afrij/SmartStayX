import React, { useState, useRef, useEffect } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Sparkles, Bot, ArrowUpRight, WifiOff, Mic, MicOff, Volume2, Square, MapPin, RotateCcw, RefreshCw, History, Headset } from 'lucide-react';
import { useAppContext } from '../context/useAppContext';
import API_ENDPOINTS from '../config/endpoints';

const createConversationId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
};

const getStoredConversationId = (userId) => {
  const key = `smartstayx_chat_cid_${userId || 'anon'}`;
  try {
    const existing = window.localStorage?.getItem(key);
    if (existing) return existing;
    const fresh = createConversationId();
    window.localStorage?.setItem(key, fresh);
    return fresh;
  } catch {
    return createConversationId();
  }
};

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

const renderInline = (line) => {
  const parts = String(line).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-[var(--text)]">{part.slice(2, -2)}</strong>
      : part
  );
};

const FormattedMessage = ({ text, streaming }) => {
  const lines = String(text || '').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Markdown table block
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const rows = tableLines
        .filter((l) => !/^\|[\s\-:|]+\|$/.test(l))
        .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
      if (rows.length > 0) {
        blocks.push({ type: 'table', header: rows[0], body: rows.slice(1) });
        continue;
      }
    }

    // Bullet list block
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    if (trimmed === '') {
      i += 1;
      continue;
    }

    blocks.push({ type: 'p', text: line });
    i += 1;
  }

  if (blocks.length === 0) {
    return (
      <p className="whitespace-pre-wrap text-inherit">
        {text}
        {streaming && (
          <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[var(--accent)] align-middle" />
        )}
      </p>
    );
  }

  return (
    <div className="space-y-2 text-inherit">
      {blocks.map((block, idx) => {
        const isLast = idx === blocks.length - 1;
        if (block.type === 'list') {
          return (
            <ul key={idx} className="space-y-1.5 pl-1">
              {block.items.map((item, j) => (
                <li key={j} className="flex items-start gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  <span>{renderInline(item)}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === 'table') {
          return (
            <div key={idx} className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-sunken)]">
                    {block.header.map((cell, cIdx) => (
                      <th key={cIdx} className="px-2.5 py-1.5 font-semibold text-[var(--text)]">
                        {renderInline(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.body.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-[var(--border)] last:border-b-0">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-2.5 py-1.5 text-[var(--text-muted)]">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap text-inherit">
            {renderInline(block.text)}
            {streaming && isLast && (
              <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[var(--accent)] align-middle" />
            )}
          </p>
        );
      })}
    </div>
  );
};

// ChatBot — AI concierge drawer powered by live backend AI responses.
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
  const [conversationId, setConversationId] = useState(() => getStoredConversationId(user?.id));
  const [historyLoading, setHistoryLoading] = useState(false);
  const [voiceLang, setVoiceLang] = useState(() => (selectedLanguage === 'ta' ? 'ta-IN' : 'en-US'));
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [voiceNotice, setVoiceNotice] = useState('');
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setConversationId(getStoredConversationId(user?.id));
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setMessages((prev) => (prev[0]?.sender === 'bot' ? [
        { ...prev[0], text: GREETINGS[selectedLanguage] || GREETINGS.en },
        ...prev.slice(1),
      ] : prev));
    });
    return () => { cancelled = true; };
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

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setVoiceLang(selectedLanguage === 'ta' ? 'ta-IN' : 'en-US');
      }
    });
    return () => { cancelled = true; };
  }, [selectedLanguage]);

  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel?.();
    }
  }, []);

  const toggleVoiceInput = () => {
    setVoiceNotice('');
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice('Voice input is not supported in this browser. Please type your message.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = voiceLang;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results || [])
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) setInputValue(transcript);
      };
      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice('Microphone permission denied. Enable microphone access or type your message.');
        } else if (event.error === 'no-speech') {
          setVoiceNotice('No speech detected. Please try speaking again.');
        } else {
          setVoiceNotice('Voice input encountered an error. Please type your message.');
        }
      };
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice('Unable to start microphone. Please type your message.');
    }
  };

  const toggleSpeakMessage = (messageId, text) => {
    setVoiceNotice('');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice('Voice output is not supported in this browser.');
      return;
    }
    const synth = window.speechSynthesis;
    if (speakingMsgId === messageId) {
      synth.cancel?.();
      setSpeakingMsgId(null);
      return;
    }

    try {
      synth.cancel?.();
      const voices = synth.getVoices?.() || [];
      const langPrefix = voiceLang.split('-')[0];
      const hasLangVoice = voices.length === 0 || voices.some((v) => v.lang?.toLowerCase().startsWith(langPrefix));
      if (!hasLangVoice && langPrefix === 'ta') {
        setVoiceNotice('Tamil speech voice is unavailable in this browser; using default voice.');
      }
      const utterance = new SpeechSynthesisUtterance(String(text || ''));
      utterance.lang = voiceLang;
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = () => {
        setSpeakingMsgId(null);
        setVoiceNotice('Unable to play voice output in this browser.');
      };
      setSpeakingMsgId(messageId);
      synth.speak(utterance);
    } catch {
      setSpeakingMsgId(null);
      setVoiceNotice('Voice output failed.');
    }
  };

  const handleUseLocation = () => {
    setVoiceNotice('');
    if (!navigator.geolocation) {
      setVoiceNotice('Browser location unavailable. Please type your destination manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude).toFixed(2);
        const lon = Number(pos.coords.longitude).toFixed(2);
        setInputValue(`Find hotels near coordinates ${lat}, ${lon}`);
      },
      () => {
        setVoiceNotice('Location permission denied. Please type a city or destination manually.');
      },
      { timeout: 8000 }
    );
  };

  const streamBotReply = async (messageId, fullText, extra = {}) => {
    const isTest = import.meta.env.MODE === 'test';
    if (isTest || !fullText) {
      setMessages((prev) => [
        ...prev,
        { id: messageId, text: fullText, sender: 'bot', ...extra, timestamp: new Date() },
      ]);
      return;
    }

    const words = fullText.split(/(\s+)/);
    setMessages((prev) => [
      ...prev,
      { id: messageId, text: '', sender: 'bot', streaming: true, ...extra, timestamp: new Date() },
    ]);

    let acc = '';
    const step = Math.max(1, Math.ceil(words.length / 28));
    for (let i = 0; i < words.length; i += step) {
      acc += words.slice(i, i + step).join('');
      const snapshot = acc;
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, text: snapshot } : m))
      );
      await new Promise((r) => setTimeout(r, 24));
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, text: fullText, streaming: false } : m))
    );
  };

  const handleResetConversation = () => {
    const fresh = createConversationId();
    const key = `smartstayx_chat_cid_${user?.id || 'anon'}`;
    try {
      window.localStorage?.setItem(key, fresh);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setConversationId(fresh);
    setOffline(false);
    setVoiceNotice('');
    setQuickPrompts(DEFAULT_QUICK_PROMPTS);
    setMessages([
      { id: Date.now(), text: GREETINGS[selectedLanguage] || GREETINGS.en, sender: 'bot', source: 'rule', timestamp: new Date() },
    ]);
  };

  const handleLoadHistory = async () => {
    if (!user || historyLoading) return;
    setHistoryLoading(true);
    setVoiceNotice('');
    try {
      const token = await getToken();
      const { data } = await axios.get(API_ENDPOINTS.chat.history, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const logs = Array.isArray(data?.logs) ? data.logs : [];
      if (!data?.success || logs.length === 0) {
        setVoiceNotice('No previous chat history found.');
        return;
      }
      const restored = [
        { id: 1, text: GREETINGS[selectedLanguage] || GREETINGS.en, sender: 'bot', source: 'rule', timestamp: new Date() },
      ];
      [...logs].reverse().forEach((entry, idx) => {
        const ts = entry.createdAt ? new Date(entry.createdAt) : new Date();
        if (entry.message) {
          restored.push({ id: `hist-u-${idx}-${ts.getTime()}`, text: entry.message, sender: 'user', timestamp: ts });
        }
        if (entry.reply) {
          restored.push({ id: `hist-b-${idx}-${ts.getTime()}`, text: entry.reply, sender: 'bot', source: 'history', timestamp: ts });
        }
      });
      setMessages(restored);
    } catch {
      setVoiceNotice('Unable to load chat history right now.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const sendMessageText = async (query, { appendUser = true } = {}) => {
    if (!query || isLoading) return;
    const now = Date.now();
    if (appendUser) {
      setMessages((prev) => [
        ...prev,
        { id: now, text: query, sender: 'user', timestamp: new Date() },
      ]);
      setInputValue('');
    }

    setIsLoading(true);
    setOffline(false);
    try {
      const token = user ? await getToken() : null;
      const { data } = await axios.post(
        API_ENDPOINTS.chat.message,
        { message: query, locale: selectedLanguage, conversationId },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (!data?.success || !data?.reply) {
        throw new Error(data?.message || 'Unable to reach the AI concierge right now.');
      }

      await streamBotReply(now + 1, data.reply, {
        source: data.source || 'ai',
        stays: data.data?.stays || [],
      });
      if (Array.isArray(data.quickActions) && data.quickActions.length) setQuickPrompts(data.quickActions.slice(0, 4));
    } catch (err) {
      setOffline(true);
      setMessages((prev) => [
        ...prev,
        {
          id: now + 1,
          text: err?.response?.data?.message || err?.dataMessage || 'Unable to reach the AI concierge right now. Please try again.',
          sender: 'bot',
          source: 'error',
          retryQuery: query,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (event) => {
    event?.preventDefault();
    const query = inputValue.trim();
    if (!query || isLoading) return;
    await sendMessageText(query, { appendUser: true });
  };

  return (
    <div className="fixed bottom-3 right-3 z-50 pb-[env(safe-area-inset-bottom)] sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {isOpen && (
          <Motion.section
            id="concierge-panel"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 0.61, 0.36, 1] }}
            aria-label="SmartStayX concierge"
            className="mb-3 flex h-[min(78dvh,600px)] w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-lg)] sm:mb-4 sm:w-[410px]"
          >
            <header className="border-b border-[var(--border)] bg-[var(--surface-raised)] px-5 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-playfair text-base font-medium leading-tight text-[var(--text)]">
                      SmartStayX Concierge
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          offline ? 'bg-[var(--warning)]' : 'bg-[var(--success)]'
                        }`}
                      />
                      {offline ? 'Instant guidance · live AI offline' : 'AI-powered hospitality assistant'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {user && (
                    <button
                      type="button"
                      onClick={handleLoadHistory}
                      disabled={historyLoading}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text)] disabled:opacity-40"
                      aria-label="Load chat history"
                      title="Load chat history"
                    >
                      <History className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetConversation}
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]"
                    aria-label="New conversation"
                    title="New conversation"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]"
                    aria-label="Close concierge"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </header>

            <div
              role="log"
              aria-live="polite"
              aria-label="Concierge conversation"
              className="flex-1 space-y-4 overflow-y-auto bg-[var(--bg)] px-4 py-5"
            >
              {messages.map((message) => {
                const isUser = message.sender === 'user';
                return (
                  <div key={message.id} className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
                    {!isUser && (
                      <span className="mb-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]">
                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
                        isUser
                          ? 'rounded-br-sm bg-[var(--action)] text-[var(--action-text)]'
                          : 'rounded-bl-sm border border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text)]'
                      }`}
                    >
                      <FormattedMessage text={message.text} streaming={message.streaming} />
                      {message.source === 'rule' && offline && (
                        <span className="mt-2 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                          <WifiOff className="h-3 w-3" aria-hidden="true" /> Live AI unavailable
                        </span>
                      )}
                      {message.source === 'error' && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {message.retryQuery && (
                            <button
                              type="button"
                              onClick={() => sendMessageText(message.retryQuery, { appendUser: false })}
                              disabled={isLoading}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)] disabled:opacity-40"
                            >
                              <RefreshCw className="h-3 w-3" aria-hidden="true" /> Retry
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => { setIsOpen(false); navigate('/contact'); }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent)] transition-colors hover:border-[var(--accent)]"
                          >
                            <Headset className="h-3 w-3" aria-hidden="true" /> Live Support
                          </button>
                        </div>
                      )}

                      {message.stays?.length > 0 && (
                        <ul className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                          {message.stays.map((stay) => (
                            <li key={stay.roomId}>
                              <button
                                type="button"
                                onClick={() => { setIsOpen(false); navigate(`/rooms/${stay.roomId}`); }}
                                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left transition-colors hover:border-[var(--accent)]"
                              >
                                <span className="min-w-0">
                                  <span className="block truncate font-medium text-[var(--text)]">{stay.hotelName}</span>
                                  <span className="block truncate text-[11px] text-[var(--text-muted)]">
                                    {stay.roomType} · {stay.city}
                                  </span>
                                </span>
                                <span className="num flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)]">
                                  {formatPrice(stay.pricePerNight)} <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <span
                        className={`num mt-1.5 flex items-center justify-between gap-2 text-[10px] ${
                          isUser ? 'text-[var(--action-text)]/70' : 'text-[var(--text-subtle)]'
                        }`}
                      >
                        {!isUser && (
                          <button
                            type="button"
                            onClick={() => toggleSpeakMessage(message.id, message.text)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 hover:text-[var(--accent)]"
                            aria-label={speakingMsgId === message.id ? 'Stop speaking' : 'Speak response'}
                          >
                            {speakingMsgId === message.id ? (
                              <Square className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Volume2 className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        )}
                        <span className="ml-auto">
                          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {isLoading && messages[messages.length - 1]?.sender === 'user' && (
                <div className="flex items-end gap-2.5">
                  <span className="mb-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-3">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)]" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {messages.length <= 2 && (
              <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInputValue(prompt)}
                    className="cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1 text-[11.5px] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {voiceNotice && (
              <div role="status" className="border-t border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-[11px] text-[var(--text-muted)]">
                {voiceNotice}
              </div>
            )}

            <form
              onSubmit={handleSendMessage}
              className="flex items-center gap-1.5 border-t border-[var(--border)] bg-[var(--surface-raised)] p-3"
            >
              <button
                type="button"
                onClick={handleUseLocation}
                className="grid h-10 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
                aria-label="Use current location"
                title="Use current location"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`grid h-10 w-9 shrink-0 cursor-pointer place-items-center rounded-xl border transition-colors ${
                  isListening
                    ? 'border-red-500 bg-red-500/10 text-red-500'
                    : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text)]'
                }`}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={isListening ? 'Stop voice input' : 'Start voice input'}
              >
                {isListening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
              </button>
              <label htmlFor="concierge-input" className="sr-only">Ask the concierge a question</label>
              <input
                id="concierge-input"
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Ask concierge anything…"
                className="min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus-visible:outline-none"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-[var(--action)] text-[var(--action-text)] transition-colors hover:bg-[var(--action-hover)] disabled:cursor-not-allowed disabled:opacity-40"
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

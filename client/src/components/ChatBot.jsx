import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, X, Send, Sparkles, User, Bot, Clock, ExternalLink } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

// ChatBot — 2026 Editorial Luxury AI Concierge with intent matching, real booking context, and LLM fallback
const ChatBot = () => {
  const { user, getToken, axios, navigate } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      text: "Welcome to SmartStayX. I am your personal hospitality concierge. How may I assist your stay or reservation today?",
      sender: 'bot',
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  // Predefined luxury concierge responses
  const conciergeKnowledge = {
    booking:
      "To reserve your stay, explore our handpicked collection on the Rooms page, select your dates, and click 'Reserve Now'. We support both instant Stripe card payments and Pay-at-Hotel convenience.",
    cancel:
      "Reservations can be managed directly in 'My Bookings'. Complimentary cancellations are available up to 48 hours prior to scheduled check-in.",
    payment:
      "SmartStayX processes secure transactions via Stripe Checkout, supporting Visa, Mastercard, American Express, Apple Pay, and Google Pay, as well as on-arrival settlement.",
    rooms:
      "Our properties feature Deluxe King Suites, Panoramic Ocean Villas, Heritage Penthouses, and Executive Studios, each equipped with bespoke comforts and high-speed fiber WiFi.",
    pricing:
      "SmartStayX utilizes transparent dynamic pricing that rewards early bookings, extended stays (7+ nights), and returning loyalty members, with automatic seasonal adjustments.",
    planner:
      "Looking for a custom itinerary? Our AI Trip Planner curates personalized destination guides, nearby attractions, and fine dining suggestions tailored to your travel style.",
    support:
      "Our 24/7 guest relations team can be reached directly via this concierge or by emailing concierge@smartstayx.com.",
  };

  const getRuleResponse = (query) => {
    const q = query.toLowerCase();
    if (q.includes('book') || q.includes('reserve') || q.includes('rate')) return conciergeKnowledge.booking;
    if (q.includes('cancel') || q.includes('refund') || q.includes('policy')) return conciergeKnowledge.cancel;
    if (q.includes('pay') || q.includes('stripe') || q.includes('card')) return conciergeKnowledge.payment;
    if (q.includes('room') || q.includes('suite') || q.includes('amenit')) return conciergeKnowledge.rooms;
    if (q.includes('price') || q.includes('dynamic') || q.includes('discount')) return conciergeKnowledge.pricing;
    if (q.includes('trip') || q.includes('plan') || q.includes('itinerary')) return conciergeKnowledge.planner;
    return null;
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    const query = inputValue.trim();
    if (!query || isLoading) return;

    const userMsg = {
      id: Date.now(),
      text: query,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      // 1. Try rule-based first
      const ruleAnswer = getRuleResponse(query);

      // 2. Query backend /api/chat/message if user is logged in
      let serverAnswer = null;
      if (user) {
        try {
          const token = await getToken();
          const { data } = await axios.post(
            '/api/chat/message',
            { message: query },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (data?.success && data?.reply) {
            serverAnswer = data.reply;
          }
        } catch {
          // Fall back gracefully
        }
      }

      const replyText =
        serverAnswer ||
        ruleAnswer ||
        "I would be delighted to assist you with hotel reservations, dynamic pricing quotes, stay modifications, or bespoke travel recommendations. You may also view your reservations directly under 'My Bookings'.";

      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            text: replyText,
            sender: 'bot',
            timestamp: new Date(),
          },
        ]);
        setIsLoading(false);
      }, 400);
    } catch {
      setIsLoading(false);
    }
  };

  const quickPrompts = [
    "How does dynamic pricing work?",
    "Check cancellation policy",
    "Recommend popular stays",
    "Plan a custom itinerary",
  ];

  return (
    <div className="fixed bottom-6 right-6 z-50 select-none">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.94 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="w-[92vw] sm:w-[400px] h-[560px] bg-[#FFFFFF] dark:bg-[#13241C] border border-[#E8DFD3] dark:border-white/10 rounded-3xl shadow-2xl flex flex-col mb-4 overflow-hidden"
          >
            {/* Concierge Header */}
            <div className="bg-[#163B2C] text-[#FAF8F5] p-4 px-5 flex items-center justify-between border-b border-[#20523E]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#C49A47] text-[#0A1C14] flex items-center justify-center font-bold shadow-md">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-playfair text-base font-semibold leading-tight">
                    SmartStayX Concierge
                  </h3>
                  <p className="text-[11px] text-[#FAF8F5]/70 flex items-center gap-1.5 mt-0.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    AI-Powered Hospitality Assistant
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                aria-label="Close concierge"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Conversation Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAF8F5] dark:bg-[#0D1A14]">
              {messages.map((m) => {
                const isUser = m.sender === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-7 h-7 rounded-full bg-[#163B2C] text-[#FAF8F5] flex items-center justify-center shrink-0 mb-0.5 shadow-sm">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#163B2C] text-[#FAF8F5] rounded-br-none shadow-sm'
                          : 'bg-[#FFFFFF] dark:bg-[#193025] text-black dark:text-[#FAF8F5] rounded-bl-none border border-[#E8DFD3] dark:border-white/5 shadow-sm'
                      }`}
                    >
                      <p>{m.text}</p>
                      <span
                        className={`block text-[9px] mt-1 text-right ${
                          isUser ? 'text-white/60' : 'text-black/40 dark:text-white/40'
                        }`}
                      >
                        {new Date(m.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#163B2C] text-[#FAF8F5] flex items-center justify-center shrink-0">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#193025] px-4 py-3 rounded-2xl rounded-bl-none border border-[#E8DFD3] dark:border-white/5 shadow-sm flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-[#C49A47] rounded-full animate-bounce" />
                    <span className="w-1.5 h-1.5 bg-[#C49A47] rounded-full animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1.5 h-1.5 bg-[#C49A47] rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts */}
            {messages.length <= 2 && (
              <div className="p-3 bg-[#FFFFFF] dark:bg-[#13241C] border-t border-[#E8DFD3] dark:border-white/10 flex flex-wrap gap-1.5">
                {quickPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setInputValue(prompt);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-[#E2ECE7] dark:bg-[#193025] text-[#163B2C] dark:text-[#C49A47] hover:bg-[#163B2C] hover:text-[#FAF8F5] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Message Input Form */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-[#FFFFFF] dark:bg-[#13241C] border-t border-[#E8DFD3] dark:border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask concierge anything..."
                className="flex-1 bg-[#FAF8F5] dark:bg-[#0D1A14] text-black dark:text-white text-xs sm:text-sm px-3.5 py-2.5 rounded-full border border-[#E8DFD3] dark:border-white/10 outline-none focus:border-[#163B2C] dark:focus:border-[#C49A47]"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="w-9 h-9 rounded-full bg-[#163B2C] dark:bg-[#C49A47] text-[#FAF8F5] dark:text-[#0A1C14] flex items-center justify-center shrink-0 disabled:opacity-40 transition-transform active:scale-95"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Concierge Pill Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#163B2C] text-[#FAF8F5] border border-[#20523E] shadow-2xl hover:shadow-[0_12px_36px_rgba(22,59,44,0.35)] transition-all"
        aria-label="Toggle concierge"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#C49A47] animate-pulse" />
        <span className="font-space text-xs font-semibold tracking-wider uppercase">
          {isOpen ? 'Close Concierge' : 'AI Concierge'}
        </span>
        <MessageSquare className="w-4 h-4 ml-0.5 text-[#C49A47]" />
      </motion.button>
    </div>
  );
};

export default ChatBot;

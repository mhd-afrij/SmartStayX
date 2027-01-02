// chatController.js — Chat message handling and conversation management
import Booking from '../models/Booking.js';
import ChatLog from '../models/ChatLog.js';
import SupportConversation from '../models/SupportConversation.js';
import { BOOKING_STATUS } from '../constants/bookingStatuses.js';
import { askConcierge, askGeminiService, normalizeLocale } from '../services/aiService.js';
import {
  detectIntent,
  buildRuleReply,
  extractStayCriteria,
  findAvailableStays,
  findPublicHotels,
  getCopy,
} from '../services/conciergeService.js';

;

const buildContext = async (userId) => {
  if (!userId) return { upcoming: [], upcomingCount: 0, recentCount: 0 };
  // Only non-PII booking summaries are used for rule/LLM context; guest names, emails and IDs never leave the server.
  const upcomingFilter = {
    user: userId,
    status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED] },
    checkOutDate: { $gte: new Date() },
  };
  const [upcoming, upcomingCount, recentCount] = await Promise.all([
    Booking.find(upcomingFilter)
      .sort({ checkInDate: 1 })
      .limit(5)
      .select('checkInDate checkOutDate status hotel room')
      .populate('hotel', 'name')
      .populate('room', 'roomType')
      .lean(),
    Booking.countDocuments(upcomingFilter),
    Booking.countDocuments({ user: userId }),
  ]);
  return { upcoming, upcomingCount, recentCount };
};

const buildLlmContext = ({ context, stays, hotels }) => {
  const parts = [`Upcoming bookings: ${context.upcomingCount}, Recent bookings: ${context.recentCount}`];
  if (stays.length) {
    parts.push(`Live available rooms: ${JSON.stringify(stays.map((s) => ({
      hotelName: s.hotelName, city: s.city, roomType: s.roomType,
      pricePerNight: s.pricePerNight, currency: s.currency,
    })))}`);
  }
  if (hotels.length) parts.push(`Hotels in this destination: ${JSON.stringify(hotels)}`);
  return parts.join('\n');
};

export const sendChatMessage = async (req, res) => {
  try {
    const userId = req.user?._id;
    const { message, conversationId, locale, city, checkInDate, checkOutDate } = req.body;

    if (!message || !String(message).trim()) {
      return res.json({ success: false, message: 'message is required' });
    }
    const cleanMessage = String(message).trim().slice(0, 1000);
    const language = normalizeLocale(locale);
    const intent = detectIntent(cleanMessage);

    // Instant rule path: no network, no database round-trip for the reply itself.
    const context = await buildContext(userId);
    const parsed = extractStayCriteria(cleanMessage);
    const criteria = {
      city: String(city || parsed.city || '').slice(0, 80),
      checkInDate: checkInDate || parsed.checkInDate,
      checkOutDate: checkOutDate || parsed.checkOutDate,
    };
    const stays = intent === 'hotel_search' || intent === 'availability'
      ? await findAvailableStays(criteria)
      : [];

    let reply = buildRuleReply({ intent, context, locale: language, stays });
    let source = 'rule';

    // Natural-language questions go through the centralized Python FastAPI AI service first,
    // then the legacy server-side OpenAI proxy. The rule reply is already valid, so an
    // unavailable AI never leaves the guest without an answer.
    const needsLlm = intent !== 'hotel_search' || language !== 'en' || stays.length === 0;
    if (needsLlm) {
      const authHeader = String(req.headers.authorization || '');
      const geminiReply = await askGeminiService({
        message: cleanMessage,
        locale: language,
        conversationId,
        userId: userId ? String(userId) : undefined,
        authToken: authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null,
      });
      if (geminiReply) {
        reply = geminiReply;
        source = 'ai';
      } else {
        // Only the legacy proxy needs an extra hotel lookup for its context.
        const hotels = criteria.city ? await findPublicHotels(criteria.city) : [];
        const llmReply = await askConcierge({
          question: cleanMessage,
          context: buildLlmContext({ context, stays, hotels }),
          locale: language,
        });
        if (llmReply) {
          reply = llmReply;
          source = 'ai';
        }
      }
    }

    if (userId) {
      await ChatLog.create({
        user: userId,
        message: cleanMessage,
        reply,
        intent,
        metadata: {
          conversationId: conversationId || null,
          source,
          locale: language,
        },
      });
    }

    if (userId && typeof conversationId === 'string' && conversationId.length <= 120) {
      const update = {
        $push: {
          messages: { $each: [
            { senderId: userId, senderRole: 'guest', text: cleanMessage, source: 'bot' },
            { senderId: 'smartstayx-bot', senderRole: 'bot', text: reply, source: 'bot' },
          ] },
        },
        $set: { lastMessageAt: new Date() },
      };
      // Ownership filter prevents writing into another guest's support conversation.
      await SupportConversation.findOneAndUpdate({ _id: conversationId, guest: userId }, update);
    }

    res.json({
      success: true,
      intent,
      reply,
      source,
      locale: language,
      conversationId: conversationId || null,
      bookingAware: intent === 'booking_status',
      quickActions: getCopy(language).quickActions || ['Check my bookings', 'Cancel policy', 'Connect live support'],
      data: { stays, criteria },
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

export const getChatHistory = async (req, res) => {
  try {
    const logs = await ChatLog.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .select('message reply intent createdAt');
    res.json({ success: true, logs });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

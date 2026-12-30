// conciergeService.js — Instant rule intents and public stay data for the concierge.
import Hotel from '../models/Hotel.js';
import Room from '../models/Room.js';
import Booking from '../models/Booking.js';
import { BOOKING_STATUS } from '../constants/bookingStatuses.js';
import { normalizeLocale } from './aiService.js';

// Short localized shells for rule replies. Full natural-language answers come from the server-side LLM.
const COPY = {
  en: {
    greeting: 'Welcome to SmartStayX. I am your personal hospitality concierge. How may I assist your stay or reservation today?',
    general: 'I can help with bookings, availability, cancellations, payments and bespoke travel plans. Tell me what you need.',
    booking: 'You do not have an upcoming booking yet. I can help you find and reserve a room.',
    cancellation: 'You can cancel from My Bookings before check-in. Paid bookings may require support review depending on the policy.',
    availability: 'I can check live room availability. Tell me a city and your check-in and check-out dates.',
    payment: 'SmartStayX supports Stripe checkout and pay-at-hotel. You can complete payment from My Bookings.',
    service: 'Housekeeping, maintenance and room service can be requested after your booking is confirmed.',
    planner: 'Our AI Trip Planner builds a day-by-day itinerary from real places and your travel dates. Open it from the navigation.',
    stays: 'Here are real stays I found on SmartStayX:',
    noStays: 'I could not find live stays for that search. Try another city or open the Rooms page.',
    offline: 'Live AI is unavailable right now — showing instant concierge guidance.',
  },
  es: {
    greeting: 'Bienvenido a SmartStayX. Soy su conserje personal. ¿En qué puedo ayudarle hoy?',
    general: 'Puedo ayudar con reservas, disponibilidad, cancelaciones, pagos y viajes a medida. Dígame qué necesita.',
    booking: 'Aún no tiene una reserva próxima. Puedo ayudarle a encontrar y reservar una habitación.',
    cancellation: 'Puede cancelar en Mis reservas antes de la entrada. Las reservas pagadas pueden requerir revisión.',
    availability: 'Puedo consultar la disponibilidad en tiempo real. Indíqueme la ciudad y las fechas de entrada y salida.',
    payment: 'SmartStayX admite pago con Stripe y pago en el hotel. Puede pagar en Mis reservas.',
    service: 'Puede solicitar limpieza, mantenimiento y servicio de habitaciones tras confirmar la reserva.',
    planner: 'Nuestro planificador de viajes crea un itinerario diario con lugares reales y sus fechas.',
    stays: 'Estos son alojamientos reales encontrados en SmartStayX:',
    noStays: 'No encontré alojamientos disponibles. Pruebe otra ciudad o abra la página de habitaciones.',
    offline: 'La IA en vivo no está disponible; se muestra la guía instantánea del conserje.',
  },
  fr: {
    greeting: 'Bienvenue chez SmartStayX. Je suis votre concierge personnel. Comment puis-je vous aider aujourd\'hui ?',
    general: 'Je peux vous aider pour les réservations, la disponibilité, les annulations, les paiements et les voyages sur mesure.',
    booking: 'Vous n\'avez pas encore de réservation à venir. Je peux vous aider à trouver une chambre.',
    cancellation: 'Vous pouvez annuler depuis Mes réservations avant l\'arrivée. Les réservations payées peuvent nécessiter une vérification.',
    availability: 'Je peux vérifier les disponibilités en direct. Indiquez-moi la ville et les dates d\'arrivée et de départ.',
    payment: 'SmartStayX accepte le paiement Stripe et le paiement sur place, depuis Mes réservations.',
    service: 'Ménage, maintenance et service en chambre peuvent être demandés après confirmation de la réservation.',
    planner: 'Notre planificateur de voyage crée un itinéraire quotidien à partir de lieux réels et de vos dates.',
    stays: 'Voici les hébergements réels trouvés sur SmartStayX :',
    noStays: 'Aucun hébergement disponible. Essayez une autre ville ou ouvrez la page des chambres.',
    offline: 'L\'IA en direct est indisponible — conseils instantanés du concierge affichés.',
  },
  de: {
    greeting: 'Willkommen bei SmartStayX. Ich bin Ihr persönlicher Concierge. Wie kann ich Ihnen heute helfen?',
    general: 'Ich helfe bei Buchungen, Verfügbarkeit, Stornierungen, Zahlungen und individuellen Reisen.',
    booking: 'Sie haben noch keine bevorstehende Buchung. Ich kann Ihnen helfen, ein Zimmer zu finden.',
    cancellation: 'Sie können vor der Ankunft unter Meine Buchungen stornieren. Bezahlte Buchungen erfordern ggf. eine Prüfung.',
    availability: 'Ich kann die aktuelle Verfügbarkeit prüfen. Nennen Sie mir Stadt sowie An- und Abreisedatum.',
    payment: 'SmartStayX unterstützt Stripe und Zahlung vor Ort. Sie können unter Meine Buchungen bezahlen.',
    service: 'Housekeeping, Wartung und Zimmerservice können nach Bestätigung der Buchung angefragt werden.',
    planner: 'Unser Reiseplaner erstellt einen Tagesplan mit echten Orten und Ihren Reisedaten.',
    stays: 'Diese echten Unterkünfte habe ich bei SmartStayX gefunden:',
    noStays: 'Keine verfügbaren Unterkünfte gefunden. Versuchen Sie eine andere Stadt.',
    offline: 'Live-KI ist derzeit nicht verfügbar — es werden sofortige Concierge-Hinweise angezeigt.',
  },
  ar: {
    greeting: 'مرحباً بكم في سمارت ستاي إكس. أنا مرافقكم الشخصي. كيف يمكنني مساعدتكم اليوم؟',
    general: 'يمكنني المساعدة في الحجوزات والتوافر والإلغاء والمدفوعات وخطط السفر المخصصة.',
    booking: 'لا لديكم حجز قادم بعد. يمكنني مساعدتكم في العثور على غرفة وحجزها.',
    cancellation: 'يمكنكم الإلغاء من صفحة حجوزاتي قبل الوصول. قد تتطلب الحجوزات المدفوعة مراجعة.',
    availability: 'يمكنني التحقق من التوافر المباشر. أخبروني بالمدينة وتاريخي الوصول والمغادرة.',
    payment: 'يدعم سمارت ستاي إكس الدفع عبر Stripe والدفع في الفندق من صفحة حجوزاتي.',
    service: 'يمكن طلب خدمات التنظيف والصيانة وخدمة الغرف بعد تأكيد الحجز.',
    planner: 'يقوم مخطط الرحلات لدينا بإنشاء خطة يومية من أماكن حقيقية وتواريخ رحلتكم.',
    stays: 'هذه أماكن إقامة حقيقية وجدتها على سمارت ستاي إكس:',
    noStays: 'لم أجد أماكن متاحة. جربوا مدينة أخرى أو افتحوا صفحة الغرف.',
    offline: 'الذكاء الاصطناعي المباشر غير متاح حالياً — يتم عرض إرشادات المرافق الفورية.',
  },
  zh: {
    greeting: '欢迎来到 SmartStayX。我是您的私人礼宾，今天能为您做些什么？',
    general: '我可以协助预订、房态、取消、付款和定制旅行计划。请告诉我您的需求。',
    booking: '您目前还没有即将到来的预订。我可以帮您查找并预订客房。',
    cancellation: '您可以在入住前于“我的预订”中取消。已付款预订可能需要审核。',
    availability: '我可以查询实时房态。请告诉我城市和入住、退房日期。',
    payment: 'SmartStayX 支持 Stripe 付款和到店付款，可在“我的预订”中完成。',
    service: '预订确认后可申请客房清洁、维修和客房送餐服务。',
    planner: '我们的旅行规划器会根据真实地点和您的日期生成每日行程。',
    stays: '以下是我在 SmartStayX 找到的真实住宿：',
    noStays: '未找到可用住宿。请换个城市或查看客房页面。',
    offline: '实时 AI 暂不可用 — 正在显示礼宾即时指引。',
  },
  hi: {
    greeting: 'SmartStayX में आपका स्वागत है। मैं आपका निजी कंसियर्ज हूँ, आज मैं आपकी क्या मदद कर सकता हूँ?',
    general: 'मैं बुकिंग, उपलब्धता, रद्दीकरण, भुगतान और यात्रा योजनाओं में मदद कर सकता हूँ।',
    booking: 'आपकी कोई आगामी बुकिंग नहीं है। मैं कमरा खोजने और बुक करने में मदद कर सकता हूँ।',
    cancellation: 'आप चेक-इन से पहले मेरी बुकिंग से रद्द कर सकते हैं। भुगतान की गई बुकिंग की समीक्षा हो सकती है।',
    availability: 'मैं वास्तविक समय की उपलब्धता देख सकता हूँ। शहर और चेक-इन/चेक-आउट तारीख बताएँ।',
    payment: 'SmartStayX Stripe और होटल में भुगतान का समर्थन करता है। भुगतान मेरी बुकिंग से करें।',
    service: 'बुकिंग की पुष्टि के बाद हाउसकीपिंग, रखरखाव और रूम सेवा का अनुरोध करें।',
    planner: 'हमारा यात्रा नियोजक वास्तविक स्थानों और आपकी तारीखों से दैनिक योजना बनाता है।',
    stays: 'SmartStayX पर मुझे ये वास्तविक प्रवास मिले:',
    noStays: 'कोई उपलब्ध प्रवास नहीं मिला। दूसरा शहर आज़माएँ।',
    offline: 'लाइव AI अभी उपलब्ध नहीं है — तुरंत कंसियर्ज मार्गदर्शन दिखाया जा रहा है।',
  },
  ms: {
    greeting: 'Selamat datang ke SmartStayX. Saya adalah concierge peribadi anda. Bagaimana saya boleh membantu?',
    general: 'Saya boleh membantu dengan tempahan, ketersediaan, pembatalan, pembayaran dan pelancongan.',
    booking: 'Anda belum ada tempahan akan datang. Saya boleh membantu mencari bilik.',
    cancellation: 'Anda boleh membatalkan melalui Tempahan Saya sebelum daftar masuk. Tempahan berbayar mungkin perlu disemak.',
    availability: 'Saya boleh menyemak ketersediaan langsung. Beritahu bandar dan tarikh daftar masuk/keluar.',
    payment: 'SmartStayX menyokong Stripe dan bayar di hotel. Bayaran boleh dibuat di Tempahan Saya.',
    service: 'Khidmat pembersihan, penyelenggaraan dan bilik boleh diminta selepas tempahan disahkan.',
    planner: 'Perancang perjalanan kami membuat jadual harian dari tempat sebenar dan tarikh anda.',
    stays: 'Berikut penginapan sebenar yang saya jumpa di SmartStayX:',
    noStays: 'Tiada penginapan tersedia. Cuba bandar lain.',
    offline: 'AI langsung tidak tersedia — panduan concierge segera dipaparkan.',
  },
  si: {
    greeting: 'SmartStayX වෙත සාදරයෙන් පිළිගනිමු. මම ඔබේ පෞද්ගලික සහායකයා. අද මම කෙසේ උදව් කරන්නද?',
    general: 'මට වෙන් කිරීම්, ලබා ගත හැකි බව, අවලංගු කිරීම්, ගෙවීම් සහ සංචාර සැලසුම් සඳහා උදව් කළ හැකිය.',
    booking: 'ඔබට ඉදිරි වෙන් කිරීමක් නොමැත. කාමරයක් සොයා ගැනීමට මට හැකිය.',
    cancellation: 'පිරිවීමට පෙර මගේ වෙන් කිරීම් හරහා අවලංගු කරන්න. ගෙවූ වෙන් කිරීම් සමාලෝචනය විය හැකිය.',
    availability: 'මට සජීවී ලබා ගත හැකි බව පරීක්ෂා කළ හැකිය. නගරය සහ දිනයන් කියන්න.',
    payment: 'SmartStayX Stripe සහ හෝටලයේ ගෙවීම් සහය දක්වයි. ගෙවීම් මගේ වෙන් කිරීම් වලින් කරන්න.',
    service: 'වෙන් කිරීම තහවුරු වූ පසු පිරිසිදු කිරීම් සහ කාමර සේවා ඉල්ලන්න.',
    planner: 'අපගේ සංචාර සැලසුම්කරු සැබෑ ස්ථාන සහ ඔබේ දින භාවිතයෙන් දෛනික සැලැස්මක් සාදයි.',
    stays: 'SmartStayX හි මා සොයාගත් සැබෑ නවතින ස්ථාන:',
    noStays: 'ලබා ගත හැකි නවතින ස්ථාන නොමැත. වෙනත් නගරයක් උත්සාහ කරන්න.',
    offline: 'සජීවී AI දැනට නොමැත — ක්ෂණික සහායක උපදෙස් පෙන්වයි.',
  },
  ta: {
    greeting: 'SmartStayX இல் உங்களை வரவேற்கிறோம். நான் உங்கள் தனிப்பட்ட உதவியாளர். இன்று எவ்வாறு உதவ முடியும்?',
    general: 'முன்பதிவு, கிடைக்கும் தன்மை, ரத்து, கட்டணம் மற்றும் பயணத் திட்டங்களில் உதவ முடியும்.',
    booking: 'உங்களுக்கு வரும் முன்பதிவு இல்லை. அறையைக் கண்டுபிடிக்க உதவ முடியும்.',
    cancellation: 'செக்-இனுக்கு முன் என் முன்பதிவுகளில் ரத்து செய்யலாம். பணம் செலுத்திய முன்பதிவுகள் மறுபரிசீலனைக்கு உள்ளாகலாம்.',
    availability: 'நேரடி கிடைக்கும் தன்மையை சோதிக்க முடியும். நகரம் மற்றும் தேதிகளைக் கூறுங்கள்.',
    payment: 'SmartStayX Stripe மற்றும் ஹோட்டலில் பணம் செலுத்த ஆதரிக்கிறது. என் முன்பதிவுகளில் செலுத்துங்கள்.',
    service: 'முன்பதிவு உறுதியான பின் சுத்தம், பராமரிப்பு மற்றும் அறை சேவையைக் கோரலாம்.',
    planner: 'எங்கள் பயணத் திட்டமிடல் உண்மையான இடங்களைக் கொண்டு தினசரி திட்டத்தை உருவாக்கும்.',
    stays: 'SmartStayX இல் நான் கண்ட உண்மையான தங்குமிடங்கள்:',
    noStays: 'கிடைக்கும் தங்குமிடங்கள் இல்லை. வேறு நகரத்தை முயற்சிக்கவும்.',
    offline: 'நேரடி AI இப்போது கிடைக்கவில்லை — உடனடி உதவி காட்டப்படுகிறது.',
  },
};

export const getCopy = (locale) => COPY[normalizeLocale(locale)] || COPY.en;

export const detectIntent = (message = '') => {
  const text = String(message).toLowerCase();
  if (/\b(booking|reservation)\b[\s\S]{0,50}\b(status|confirm)\b|\bstatus\b[\s\S]{0,50}\b(booking|reservation)\b/.test(text)) return 'booking_status';
  if (/(cancel|refund|reschedule)/.test(text)) return 'cancellation';
  if (/(hotel|stay|room|accommodation)/.test(text) && /(find|recommend|suggest|available|availability|vacant|search|book)/.test(text)) return 'hotel_search';
  if (/(available|availability|vacant)/.test(text)) return 'availability';
  if (/(pay|payment|card|stripe)/.test(text)) return 'payment';
  if (/(service|housekeeping|maintenance|room service|support)/.test(text)) return 'service_request';
  if (/(trip|itinerary|plan.*travel|travel.*plan)/.test(text)) return 'planner';
  return 'general';
};

// buildRuleReply — zero-network answer. `stays` carry only public catalogue data.
export const buildRuleReply = ({ intent, context, locale = 'en', stays = [] }) => {
  const copy = getCopy(locale);
  if (intent === 'booking_status') {
    const next = context?.upcoming?.[0];
    if (!next) return copy.booking;
    const hotel = next.hotel?.name || next.room?.hotelName || 'your hotel';
    const from = new Date(next.checkInDate).toDateString();
    const to = new Date(next.checkOutDate).toDateString();
    return `${hotel}: ${from} – ${to}. ${next.status}.`;
  }
  if (intent === 'cancellation') return copy.cancellation;
  if (intent === 'hotel_search' || intent === 'availability') {
    if (stays.length) return `${copy.stays} ${stays.slice(0, 3).map((s) => `${s.hotelName} (${s.roomType})`).join(', ')}.`;
    return copy.availability;
  }
  if (intent === 'payment') return copy.payment;
  if (intent === 'service_request') return copy.service;
  if (intent === 'planner') return copy.planner;
  return copy.general;
};

// extractStayCriteria — best-effort city/date parsing. Structured client fields take precedence.
export const extractStayCriteria = (message = '') => {
  const text = String(message);
  const dates = text.match(/\d{4}-\d{2}-\d{2}/g) || [];
  const cityMatch = text.match(/\b(?:in|at|near)\s+([A-Za-z][A-Za-z\s'-]{1,28}?)(?:[?.!,]|\s+from\s|\s+on\s|$)/i);
  return {
    city: cityMatch?.[1]?.trim() || '',
    checkInDate: dates[0] || '',
    checkOutDate: dates[1] || '',
  };
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// sanitizeStay — public catalogue fields only; no guest, booking or contact data.
export const sanitizeStay = ({ room, hotel }) => ({
  roomId: String(room._id),
  hotelId: hotel ? String(hotel._id) : String(room.hotel || ''),
  hotelName: hotel?.name || room.hotelName || 'SmartStayX property',
  city: hotel?.city || room.hotelCity || '',
  roomType: room.roomType || 'Room',
  pricePerNight: Number(room.pricePerNight) || 0,
  currency: hotel?.currency || 'USD',
  image: room.images?.[0] || hotel?.image || '',
  amenities: Array.isArray(room.amenities) ? room.amenities.slice(0, 3) : [],
});

const isDateValue = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) && !Number.isNaN(new Date(value).getTime());

// findAvailableStays — queries the real catalogue and live booking overlap. Never returns guest data.
export const findAvailableStays = async ({ city, checkInDate, checkOutDate, limit = 3 }) => {
  const cleanCity = String(city || '').trim();
  if (!cleanCity) return [];

  const rooms = await Room.find({
    hotelCity: { $regex: escapeRegex(cleanCity), $options: 'i' },
    isAvailable: true,
  })
    .populate('hotel', 'name city image currency address')
    .sort({ pricePerNight: 1 })
    .limit(Math.min(Number(limit) || 3, 6))
    .lean();

  const dated = isDateValue(checkInDate) && isDateValue(checkOutDate) && new Date(checkOutDate) > new Date(checkInDate);
  const roomIds = rooms.map((r) => r._id);
  const bookedRoomSet = dated && roomIds.length
    ? new Set(
        (await Booking.distinct('room', {
          room: { $in: roomIds },
          checkInDate: { $lt: new Date(checkOutDate) },
          checkOutDate: { $gt: new Date(checkInDate) },
          status: { $nin: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.EXPIRED] },
        })).map(String)
      )
    : new Set();

  const stays = [];
  for (const room of rooms) {
    if (!bookedRoomSet.has(String(room._id))) {
      stays.push(sanitizeStay({ room, hotel: room.hotel }));
    }
    if (stays.length >= limit) break;
  }

  return stays;
};

// Hotels are still used by the LLM context for destination facts without exposing owner/contact details.
export const findPublicHotels = async (city, limit = 3) => {
  const cleanCity = String(city || '').trim();
  if (!cleanCity) return [];
  const hotels = await Hotel.find({ city: { $regex: escapeRegex(cleanCity), $options: 'i' } })
    .select('name city address description')
    .limit(limit)
    .lean();
  return hotels.map((h) => ({ name: h.name, city: h.city, description: String(h.description || '').slice(0, 160) }));
};

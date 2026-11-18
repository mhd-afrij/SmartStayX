# SmartStayX — Project Audit & Repository Inspection

**Date:** November 2026  
**Auditor:** Principal Product Designer & Full-Stack Architect  
**Repository State:** Existing Production Full-Stack Application  
**Primary Tech Stack:** React 19, Vite, Tailwind CSS v4, Framer Motion, Recharts, Node.js, Express, MongoDB (Mongoose), Redis (ioredis), Clerk Auth, Stripe

---

## 1. Executive Summary

SmartStayX is an enterprise-grade luxury hotel booking and property management platform designed for two primary user groups:
1. **Guests:** Discover hotels, explore rooms with dynamic pricing, plan trips using AI-powered destination itineraries, book rooms through a Stripe checkout or Pay-at-Hotel workflow, and manage their reservations and profile.
2. **Hotel Owners & Operators:** Multi-property management dashboard with revenue analytics, occupancy tracking, room inventory CRUD, housekeeping and staff dispatch, dynamic pricing rule configuration, offer creation, and financial audit trails.

The project is architected with a decoupled Client-Server architecture:
- `client/`: React 19 single-page application powered by Vite, Tailwind CSS v4, and React Router v7.
- `Server/`: Express 5 REST API using Mongoose for MongoDB, Redis for booking concurrency locks, Clerk for user identity and role verification, and Stripe for payments.

---

## 2. Directory & Architecture Mapping

```
SmartStayX/
├── Server/
│   ├── configs/             # DB (Mongoose), Cloudinary, runtime defaults, booking pricing defaults
│   ├── constants/           # Booking statuses, standard error/success messages, HTTP codes
│   ├── controllers/         # Express route handlers (booking, hotel, room, chat, places, etc.)
│   ├── middleware/          # Clerk auth, role verification (requireOwner), upload, validation, errorHandler
│   ├── models/              # Mongoose schemas: Hotel, Room, Booking, User, Staff, ServiceRequest,
│   │                        # Offer, Review, Testimonial, ChatLog, Notification, SupportConversation,
│   │                        # TripItinerary, Destination, WebhookLog
│   ├── routes/              # Express routers mounted under /api/*
│   ├── services/            # Core business logic: bookingService.js (pricing engine, availability,
│   │                        # distributed locks), roomService.js (query filters, cache warming)
│   ├── utils/               # Stripe client, Redis client, booking cleaner cron, notification helper, logger
│   ├── validators/          # Zod request payload schemas
│   └── server.js            # Express application entry point
├── client/
│   ├── src/
│   │   ├── assets/          # Static assets, SVG icons, destination data
│   │   ├── components/      # Shared UI: Navbar, Footer, Hero, HotelCard, BookingModal, ChatBot,
│   │   │                    # ErrorBoundary, StarRating, TripPlanner, dashboard components
│   │   ├── config/          # Central ConfigManager, API endpoints map
│   │   ├── constants/       # Booking statuses, pricing rules, messages
│   │   ├── context/         # AppContext: currency conversions, multi-language i18n, Clerk auth, user state
│   │   ├── hotelOwner/      # Owner dashboard pages: Dashboard, HotelManagement, AddRoom, ListRoom,
│   │   │                    # ManageOffers, PaymentManagement, StaffManagement, ServiceManagement,
│   │   │                    # ReviewsManagement, TestimonialsManagement, DestinationManagement
│   │   ├── pages/           # Public pages: Home, AllRooms, RoomDetails, MyBookings, TripPlanner,
│   │   │                    # Experience, About, Blog
│   │   ├── services/        # ApiService (with automatic retry), BookingService
│   │   ├── styles/          # navbar.css, custom styles
│   │   └── test/            # Vitest unit & integration test suites
│   ├── package.json         # React 19, Tailwind CSS v4, Framer Motion v12, Vitest v4
│   └── vite.config.js       # Vite configuration with proxy to http://127.0.0.1:3000
└── docs/                    # Complete architectural and system documentation
```

---

## 3. Database Schema & Data Relationships

### Mongoose Models
| Model | Primary Keys / Indexes | Relations | Purpose |
|-------|------------------------|-----------|---------|
| **User** | `_id` (Clerk ID string) | Has many Bookings, Hotels | Stores profile, search history, preferences, and role (`user` or `hotelOwner`). |
| **Hotel** | `_id` (ObjectId), `owner` (ref User) | 1:N with Rooms, Bookings, Staff | Stores hotel metadata, city, amenities, images, and custom `pricingRules`. |
| **Room** | `_id` (ObjectId), `hotel` (ref Hotel) | N:1 with Hotel, 1:N with Bookings | Room type, nightly base price, amenities array, images, and availability toggle. |
| **Booking** | `_id` (ObjectId), `idempotencyKey` | N:1 with User, Room, Hotel, Offer | Core booking ledger: checkInDate, checkOutDate, nights, base & dynamic price, status enum, payment details. |
| **Offer** | `_id` (ObjectId), `room` (ref Room) | N:1 with Room | Special promotional discount codes and percentage deductions with validity window. |
| **Staff** | `_id` (ObjectId), `hotel` (ref Hotel) | N:1 with Hotel, 1:N with ServiceRequests | Hotel operational staff categorized by Housekeeping, Maintenance, Room Service, Front Desk. |
| **ServiceRequest** | `_id`, `guest`, `hotel`, `room` | N:1 with User, Hotel, Room, Staff | Housekeeping / maintenance guest service tickets with lifecycle states. |
| **ChatLog** | `_id`, `user` (ref User) | N:1 with User | Conversation log capturing user intent, context, and responses. |
| **Review** / **Testimonial** | `_id`, `room`, `user` | N:1 with Room, User | Guest ratings, feedback, verified stay confirmation, and owner moderation. |
| **Destination** | `_id`, `name`, `city` | Standalone | Curated destination content with coordinates, tags, and attractions. |
| **WebhookLog** | `_id`, `eventId` (unique) | Standalone | Stripe idempotency audit ledger preventing duplicate payment credit processing. |

---

## 4. Booking Concurrency & Overlap Formula Audit

The booking engine enforces the strict interval overlap invariant:
```javascript
const query = {
  room,
  checkInDate: { $lt: window.checkOut },
  checkOutDate: { $gt: window.checkIn },
  status: { $nin: ['cancelled', 'expired'] },
};
```
Furthermore, the booking engine utilizes **Redis distributed locking**:
- Distributed lock key: `lock:booking:room:${room}`
- Atomic TTL lock prevents double-booking race conditions during checkout initiation.
- Temporary hold mechanism (`holdExpiresAt`) frees uncompleted bookings after the hold window expires via background cleaner (`bookingCleaner.js`).

---

## 5. Dynamic Pricing Engine Audit

The pricing engine in `Server/services/bookingService.js` calculates nightly rates with composite rules:
1. **Weekend Surcharge:** Fri/Sat check-in applies custom or default multiplier (+15%).
2. **High-Occupancy Surge:** When occupied / total rooms exceeds threshold (e.g. 80%), applies surge surcharge (+20%).
3. **Seasonal Multipliers:** Peak dates (summer, holiday seasons) apply rule-based multipliers (e.g. 1.25x).
4. **Last-Minute Discounts:** Bookings made within 48 hours of check-in receive last-minute incentive discounts.
5. **Length-of-Stay Discounts:** Multi-night stays (e.g. 7+ nights, 14+ nights) trigger tiered percentage savings.
6. **Early-Bird Discounts:** Bookings placed >30 days in advance receive discount benefits.
7. **Repeat Guest Loyalty:** Returning guests with confirmed booking history receive loyalty rewards.
8. **Offer Codes:** Promotional codes deduct an additional percentage off the dynamic rate.

---

## 6. Authentication & Permissions Matrix

| Endpoint Group | Role Required | Enforcement Mechanism |
|----------------|---------------|-----------------------|
| `/api/rooms` (GET) | Public | Unauthenticated read |
| `/api/hotels/:id` (GET) | Public | Unauthenticated read |
| `/api/bookings/check-availability` | Public | Unauthenticated check |
| `/api/bookings/calculate-price` | Public / Guest | Optional Clerk token for repeat-guest discount |
| `/api/bookings/book` | Authenticated (`user` or `hotelOwner`) | `protect` middleware extracts Clerk session |
| `/api/bookings/user` | Authenticated Guest | `protect` middleware ensures user matches session ID |
| `/api/hotels/owner` | `hotelOwner` | `protect` + `requireOwner` (validates owner ownership) |
| `/api/bookings/owner/*` | `hotelOwner` | Validates booking's hotel belongs to authenticated owner |
| `/api/services/staff/*` | `hotelOwner` | Validates hotel ownership before staff assignment |

---

## 7. Current Test Coverage & Verification

Vitest test suite:
- Total tests: 81
- Files: 9 suites covering `BookingService`, `StarRating`, `ErrorBoundary`, `Title`, `RoomDetails`, `ConfigManager`, `pricingConfig`, `constants`, `helpers`.
- Verification command: `npm test` inside `client/` passes 100% (81/81 passing).

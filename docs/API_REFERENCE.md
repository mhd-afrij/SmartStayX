# SmartStayX — REST API Specification & Endpoint Reference

**Base URL:** `http://localhost:3000/api` (Local Dev) / `https://api.smartstayx.com/api` (Production)  
**Authentication:** `Authorization: Bearer <clerk_session_token>`

---

## 1. Authentication & Users (`/api/user`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/profile` | Required | Retrieve current user profile, preferences, and saved currency |
| `PUT` | `/profile` | Required | Update user personal details, contact number, preferences |
| `GET` | `/searches` | Required | List user's recent city and destination search history |

---

## 2. Hotels (`/api/hotels`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/` | Owner | Register a new luxury hotel property with images & city |
| `GET` | `/all` | Public | List all active hotels across destinations |
| `GET` | `/search?city=:city` | Public | Search hotels by city or location name |
| `GET` | `/:id` | Public | Retrieve hotel metadata, amenities, and dynamic pricing rules |
| `GET` | `/owner` | Owner | Fetch all properties owned by the authenticated owner |
| `PUT` | `/:id` | Owner | Update property details, address, contact, and pricing rules |

---

## 3. Rooms (`/api/rooms`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public | List paginated rooms with search, filters (roomType, price, rating) |
| `GET` | `/:id` | Public | Get detailed room specifications, images, and amenities |
| `GET` | `/trending` | Public | Retrieve top trending luxury rooms |
| `GET` | `/hotel/:hotelId` | Public | Get all rooms belonging to a specific hotel |
| `POST` | `/` | Owner | Add a new room with Cloudinary image URLs and base rate |
| `POST` | `/toggle-availability` | Owner | Toggle room availability or trigger maintenance block |

---

## 4. Bookings & Dynamic Pricing (`/api/bookings`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/check-availability` | Public | Real-time interval overlap check for room and dates |
| `POST` | `/calculate-price` | Public | Calculate live quote with dynamic multipliers & discounts |
| `POST` | `/book` | Required | Create a new booking with temporary inventory hold |
| `GET` | `/user` | Required | Fetch authenticated guest's active, past, and cancelled stays |
| `POST` | `/cancel` | Required | Cancel booking in accordance with 48h cancellation terms |
| `POST` | `/modify` | Required | Modify booking stay dates or guest count |
| `POST` | `/create-checkout-session` | Required | Generate Stripe Checkout session URL |
| `POST` | `/confirm-checkout-session` | Required | Verify checkout session payment completion |
| `POST` | `/stripe-webhook` | Public | Stripe raw HMAC-verified webhook handler |
| `GET` | `/hotel?hotelId=:id` | Owner | Aggregated dashboard analytics, KPIs, trends, and reservations |
| `PATCH` | `/owner/:bookingId/status` | Owner | Transition booking status (confirmed, checked_in, checked_out) |
| `DELETE` | `/owner/:bookingId` | Owner | Delete booking record from owned hotel |
| `POST` | `/refund-request` | Required | Guest submits refund request for paid stay |
| `POST` | `/handle-refund` | Owner | Owner approves or declines pending refund request |

---

## 5. Offers & Promotions (`/api/offers`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `GET` | `/` | Public | List all active promotional offers |
| `GET` | `/owner` | Owner | List offers created for owner's properties |
| `POST` | `/` | Owner | Create new discount offer with percentage & validity window |
| `PUT` | `/:id` | Owner | Update existing promotional offer |
| `DELETE` | `/:id` | Owner | Remove promotional offer |

---

## 6. Operations & Guest Services (`/api/services`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/request` | Required | Guest requests Housekeeping, Maintenance, or Room Service |
| `GET` | `/history` | Owner | List service request tickets filtered by status and hotel |
| `POST` | `/update-status` | Owner | Update service ticket status (assigned, completed, cancelled) |
| `GET` | `/staff` | Owner | List operational staff by department |
| `POST` | `/staff` | Owner | Register staff member (Housekeeping, Front Desk, Maintenance) |
| `POST` | `/staff/toggle-availability` | Owner | Toggle staff on/off duty status |

---

## 7. AI Concierge & Places (`/api/chat`, `/api/places`)
| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/chat/message` | Required | Query AI Concierge with user booking context & LLM fallback |
| `GET` | `/chat/history` | Required | Fetch conversational history with assistant |
| `GET` | `/places/attractions` | Public | Fetch nearby points of interest for destination |
| `GET` | `/places/restaurants` | Public | Fetch curated fine dining recommendations |
| `GET` | `/itinerary` | Public | Fetch or generate multi-day trip itineraries |

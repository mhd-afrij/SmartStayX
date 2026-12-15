# SmartStayX Chatbot MongoDB Architecture (`SmartStayX_Chatbot`)

## 1. Architecture Diagram

```text
  Flask API (app.py)
    ├── POST /chat
    └── GET  /chat/history
          │
          ▼
  AI Agent (agent.py) ──► chat_store.py (Sessions, Messages, Knowledge, Analytics)
          │                      │
          ▼                      │
  Booking Tools (tools.py)       │
          │                      │
          └──────────┬───────────┘
                     ▼
        db.py (Single Shared MongoClient)
          ├── get_db()         ──► SmartStayX (hotels, rooms, bookings, chatbot_bookings, chatbot_service_requests)
          └── get_chatbot_db() ──► SmartStayX_Chatbot
                                     ├── chatbot_sessions
                                     ├── chatbot_messages
                                     ├── chatbot_faqs
                                     ├── chatbot_recommendations
                                     ├── chatbot_knowledge
                                     └── chatbot_analytics
```

## 2. Database Configuration

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `MONGODB_URI` | *(from `.env` or `backend/.env`)* | Shared MongoDB connection string |
| `MONGODB_DB_NAME` | `SmartStayX` | Main SmartStayX database |
| `CHATBOT_DB_NAME` | `SmartStayX_Chatbot` | Dedicated chatbot database |
| `CHAT_SESSION_TTL_DAYS` | `30` | Auto-expire sessions (`0` disables TTL) |
| `CHAT_MESSAGE_RETENTION_DAYS` | `90` | Auto-expire messages (`0` disables TTL) |

## 3. Collections, Schemas & Indexes

### 1. `chatbot_sessions`
- **Fields:** `session_id` (str), `user_id` (str \| null), `is_anonymous` (bool), `status` (`"active"` \| `"expired"`), `message_count` (int), `metadata` (dict), `created_at` (UTC datetime), `updated_at` (UTC datetime), `expires_at` (UTC datetime \| null)
- **Indexes:**
  - `session_id` (Unique, Ascending)
  - `(user_id ASC, updated_at DESC)`
  - `status` (Ascending)
  - `expires_at_ttl` (`expireAfterSeconds=0`, created only when `CHAT_SESSION_TTL_DAYS > 0`)

### 2. `chatbot_messages`
- **Fields:** `session_id` (str), `user_id` (str \| null), `role` (`"user"` \| `"assistant"` \| `"system"` \| `"tool"`), `content` (str), `language` (str), `metadata` (dict, sanitized), `timestamp` (UTC datetime), `expires_at` (UTC datetime \| null)
- **Indexes:**
  - `(session_id ASC, timestamp ASC)` — chronological history & pagination
  - `(user_id ASC, timestamp DESC)`
  - `expires_at_ttl` (`expireAfterSeconds=0`, created only when `CHAT_MESSAGE_RETENTION_DAYS > 0`)

### 3. `chatbot_faqs`
- **Fields:** `slug` (str), `category` (str), `question` (str), `answer` (str), `tags` (str), `is_active` (bool)
- **Indexes:** `slug` (Unique), `(category ASC, is_active ASC)`

### 4. `chatbot_recommendations`
- **Fields:** `slug` (str), `category` (str), `name` (str), `tags` (str), `info` (str), `is_active` (bool)
- **Indexes:** `slug` (Unique), `(category ASC, is_active ASC)`

### 5. `chatbot_knowledge`
- **Fields:** `key` (str), `type` (str), `is_active` (bool), `data` (dict)
- **Indexes:** `key` (Unique), `(type ASC, is_active ASC)`

### 6. `chatbot_analytics`
- **Fields:** `event_type` (str), `session_id` (str \| null), `user_id` (str \| null), `metadata` (dict, non-PII), `timestamp` (UTC datetime)
- **Indexes:** `(event_type ASC, timestamp DESC)`, `(session_id ASC, timestamp DESC)`

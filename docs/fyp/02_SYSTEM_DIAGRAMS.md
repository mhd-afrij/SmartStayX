# SmartStayX — System & Architecture Diagrams

## 1. System Architecture Diagram

```mermaid
flowchart LR
    User["Guest Browser (React + Vite)"] -->|"HTTPS + Clerk JWT"| Express["Express Backend (Node.js :3000)"]
    User -->|"POST /chat, GET /chat/history + Bearer JWT"| Flask["Python Chatbot API (Flask :8000)"]
    Flask -->|"Verify JWT (/api/user)"| Express
    Flask --> Agent["AI Agent Orchestrator (agent.py)"]
    Agent -->|"Sessions, Messages, Analytics"| ChatStore["chat_store.py"]
    Agent -->|"Grounded Policy Evidence"| RAG["RAG Pipeline (rag_pipeline.py)"]
    Agent -->|"MCP stdio (JSON-RPC)"| MCPClient["SmartStayXMCPClient (mcp_client.py)"]
    MCPClient -->|"stdio"| MCPServer["FastMCP Server (mcp_server.py)"]
    MCPServer -->|"REST + Bearer JWT + Idempotency-Key"| Express
    Agent -->|"OpenAI-Compatible Chat Completions"| LLM["Configured LLM (Gemini / Groq / Ollama)"]
    ChatStore -->|"Shared MongoClient"| MongoChat[("MongoDB: SmartStayX_Chatbot")]
    RAG -->|"Shared MongoClient"| MongoChat
    Express -->|"Mongoose"| MongoMain[("MongoDB: SmartStayX")]
```

## 2. Use Case Diagram

```mermaid
flowchart LR
    Guest(["Guest User"])
    AuthGuest(["Authenticated Guest"])
    Admin(["Hotel Owner / Admin"])

    Guest --> UC1["Search Hotels & Hotel Types"]
    Guest --> UC2["Check Availability & Price"]
    Guest --> UC3["Ask Policies via RAG"]
    Guest --> UC4["Use Tamil/English Voice & Location"]
    Guest --> UC5["Plan Trip Itinerary"]

    AuthGuest --> UC6["Create Confirmed Booking"]
    AuthGuest --> UC7["Check Booking Status & History"]
    AuthGuest --> UC8["Submit Service Request"]

    Admin --> UC9["Manage Hotels & Policies"]
```

## 3. Activity Diagram (Voice / Text Booking Flow)

```mermaid
flowchart TD
    A["Guest Speaks or Types Query"] --> B["Detect Language (EN / TA / Tanglish)"]
    B --> C["Restore Session History from MongoDB"]
    C --> D["Retrieve RAG Evidence (hotel_id isolated)"]
    D --> E["Call Configured LLM with MCP Tool Schemas"]
    E --> F{"Tool Call Needed?"}
    F -- "No" --> G["Save Reply to MongoDB & Return (Optional TTS)"]
    F -- "Yes" --> H["Invoke MCP Tool via stdio"]
    H --> I{"Is create_booking?"}
    I -- "No" --> E
    I -- "Yes" --> J{"confirmed == true & Valid Auth?"}
    J -- "No" --> K["Return CONFIRMATION_REQUIRED / UNAUTHORIZED"]
    K --> E
    J -- "Yes" --> L["Recheck Availability + Recalculate Price + Express /book"]
    L --> E
```

## 4. Sequence Diagram (MCP + RAG + Persistent Memory)

```mermaid
sequenceDiagram
    participant U as Guest (ChatBot.jsx)
    participant F as Flask API (app.py)
    participant A as Agent (agent.py)
    participant DB as MongoDB (SmartStayX_Chatbot)
    participant R as RAG (rag_pipeline.py)
    participant M as MCP Server (mcp_server.py)
    participant E as Express Backend

    U->>F: POST /chat (message, session_id, Bearer JWT)
    F->>E: GET /api/user (verify JWT)
    E-->>F: Verified user_id
    F->>A: chat(session_id, message, user_id, auth_token)
    A->>DB: restore_conversation() & save_message(user)
    A->>R: retrieve_knowledge(query, hotel_id)
    R-->>A: Top-K grounded chunks + sources
    A->>M: call_tool("search_hotels", args) [via stdio]
    M->>E: GET /api/hotels/search
    E-->>M: Live hotel list
    M-->>A: Structured JSON result
    A->>DB: save_message(assistant)
    A-->>F: Grounded reply
    F-->>U: JSON { reply, session_id }
```

## 5. Component Diagram

```mermaid
flowchart TB
    subgraph Frontend["frontend/src/components/"]
        CB["ChatBot.jsx (STT, TTS, Geolocation, Clerk Token)"]
    end
    subgraph Chatbot["hotel-chatbot/"]
        APP["app.py (Flask, CORS, Rate Limit)"]
        AUTH["auth.py (JWT Verification)"]
        AG["agent.py (Orchestrator, Retries)"]
        VM["voice_multilingual.py (EN/TA/Tanglish)"]
        CS["chat_store.py (Sessions, History, Analytics)"]
        RP["rag_pipeline.py (Chunking, Embeddings, Retriever)"]
        MC["mcp_client.py (stdio ClientSession)"]
        MS["mcp_server.py (FastMCP 13 Tools)"]
        DB["db.py (Single Shared MongoClient)"]
    end
    CB --> APP
    APP --> AUTH
    APP --> AG
    AG --> VM
    AG --> CS
    AG --> RP
    AG --> MC
    MC --> MS
    CS --> DB
    RP --> DB
```

## 6. Deployment Diagram

```mermaid
flowchart LR
    Browser["Client Browser (Web Speech API, Geolocation)"] -->|"HTTPS"| FE["Static CDN / Vite Build"]
    Browser -->|"HTTPS REST"| BE["Node.js Express Server (:3000)"]
    Browser -->|"HTTPS REST"| PY["Gunicorn / Flask Server (:8000)"]
    PY -->|"Local stdio Subprocess"| MCP["FastMCP Server (mcp_server.py)"]
    MCP -->|"HTTPS REST"| BE
    BE -->|"TLS"| Atlas[("MongoDB Atlas")]
    PY -->|"TLS"| Atlas
    PY -->|"HTTPS"| LLMAPI["External LLM API (Gemini / Groq)"]
```

## 7. Database Model (`SmartStayX_Chatbot`)

```mermaid
erDiagram
    CHATBOT_SESSIONS ||--o{ CHATBOT_MESSAGES : "has"
    CHATBOT_SESSIONS {
        string session_id PK
        string user_id
        boolean is_anonymous
        string status
        int message_count
        datetime created_at
        datetime updated_at
        datetime expires_at
    }
    CHATBOT_MESSAGES {
        string session_id FK
        string user_id
        string role
        string content
        string language
        object metadata
        datetime timestamp
        datetime expires_at
    }
    CHATBOT_KNOWLEDGE_CHUNKS {
        string doc_id
        int chunk_index
        string hotel_id
        string title
        string category
        string content
        string language
        string source
        array embedding
        boolean is_active
        datetime updated_at
    }
    CHATBOT_ANALYTICS {
        string event_type
        string session_id
        string user_id
        object metadata
        datetime timestamp
    }
```

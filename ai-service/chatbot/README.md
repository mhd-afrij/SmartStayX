# Hotel AI Chatbot (100% free, Python)

What it does: answers guest questions, searches/books/changes/cancels rooms,
takes service requests, gives recommendations, works 24/7.

## How it works (simple picture)
Guest types on website -> widget.js sends it to your Python server (app.py)
-> agent.py asks a FREE AI model -> AI may use tools (tools.py) that read/write
the hotel database (hotel.db) -> answer goes back to the guest.

## Step 1: Install Python
Download Python 3.10+ from python.org. Tick "Add Python to PATH".

## Step 2: Get a FREE AI key (pick one, no credit card)
- Groq: console.groq.com/keys  -> "Create API key"   (easiest, fast)
- Gemini: aistudio.google.com/apikey
- Ollama (offline, no limits): ollama.com -> `ollama pull llama3.1`

## Step 3: Set up the project
    cd hotel-chatbot
    python -m venv venv
    venv\Scripts\activate          (Windows)   |   source venv/bin/activate   (Mac/Linux)
    pip install -r requirements.txt
    copy .env.example .env         (Windows)   |   cp .env.example .env
Open `.env` and paste your key.

## Step 4: Put in YOUR hotel details
Edit `hotel_data.py`: name, phone, rooms and prices, facilities, recommendations.

## Step 5: Run and test
    python app.py
Open http://localhost:8000 and click the chat bubble. Try:
- "What rooms are free from 2026-12-24 to 2026-12-27 for 2 people?"
- then book one, then "cancel my booking" using the reference + phone.

## Step 6: Put it online for free
1. Upload this folder to a GitHub repo.
2. render.com -> New Web Service -> connect the repo.
   Build command: `pip install -r requirements.txt`
   Start command: `gunicorn app:app`
   Add the variables from `.env` under "Environment".
3. You get a URL like https://your-bot.onrender.com
(Free Render sleeps after 15 min idle: first message may take ~30 s. Hugging Face Spaces (Docker) is another free option.)

## Step 7: Add the bubble to your hotel website
Paste before `</body>` on every page:

    <script src="https://your-bot.onrender.com/static/widget.js"></script>

Then in Render set ALLOWED_ORIGIN=https://www.yourhotel.com

## Things to know
- Free AI tiers have daily limits (fine for a small hotel). The app already
  limits 15 messages/min per visitor to protect your quota.
- Render free disk is wiped on restart, so bookings in hotel.db can be lost.
  For real use, point DB to a free Postgres (Neon/Supabase) or keep the app on
  a small always-on PC/VPS. Same for chat memory: it resets on restart.
- Bookings here are simple. If your hotel already has a booking engine,
  change the functions in tools.py to call its API instead.
- Never commit your real `.env` file.

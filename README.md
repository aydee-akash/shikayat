# शिकायत Shikayat

**AI-Powered Civic Complaint System for India**

An intelligent multilingual platform that lets any citizen file civic complaints through natural conversation — in their own language — while giving municipal officers a real-time dashboard to resolve them.

### Live Demo

| | URL |
|---|---|
| Citizen App | [nagrik.shikayat.xyz](https://nagrik.shikayat.xyz) |
| Officer Portal | [gov.shikayat.xyz](https://gov.shikayat.xyz) |
| API | [api.shikayat.xyz](https://api.shikayat.xyz/api/v1/health) |

> **Officer login:** `road.inspector@shikayat.dev` / `shikayat123`

---

## The Problem

India has **4,000+ urban local bodies** serving 500M+ urban residents, yet civic complaint systems remain broken:

- **Language barrier** — Most portals require English; India has 22 official languages and hundreds of dialects
- **Digital literacy gap** — Complex web forms exclude the citizens who need help most
- **Zero transparency** — Complaints vanish into bureaucratic black holes with no tracking
- **No accountability** — Officers have no structured workflow; citizens have no recourse

The result: citizens give up. Problems fester. Trust erodes.

## The Solution

<table>
<tr>
<td width="33%" valign="top">

### For Citizens
- Chat with an AI agent in **7 languages** (Hindi, English, Tamil, Telugu, Bengali, Marathi, Kannada)
- Share **GPS location** — auto-geocoded to a readable address
- Upload **photo evidence** directly from camera
- Track complaint status with a **unique tracking number**
- Real-time **WebSocket notifications** on progress

</td>
<td width="33%" valign="top">

### For Officers
- Auto-categorized complaints land on your **dashboard**
- **Resolution phases** — document each step taken
- **Self-assign** unassigned complaints in your ward
- Real-time updates without page refresh

</td>
<td width="33%" valign="top">

### The AI Agent
- Powered by **GLM-5** via Together AI
- **6 custom tools** — no LangChain, no frameworks
- **12-step investigation flow** — severity, timeline, impact, prior efforts
- Auto-categorizes into **13 categories**
- Auto-assigns to the right **officer by role + ward**

</td>
</tr>
</table>

---

## System Architecture

<p align="center">
  <img src="docs/uml/component_diagram.png" alt="Component Diagram" width="900"/>
</p>

---

## Key Features

- **Multilingual AI Chat** — Conversations in 7 Indian languages with empathetic, structured investigation
- **Tool-Calling Agent** — 6 tools (categorize, geocode, lookup officer, register, request location, request photo) orchestrated in a loop with max 5 rounds
- **Firebase Phone OTP** — Passwordless auth via SMS verification
- **GPS Reverse Geocoding** — OpenStreetMap Nominatim converts coordinates to human-readable addresses
- **Photo Evidence** — Camera capture → MinIO S3 storage → linked to complaint
- **Auto-Assignment** — Officer lookup by category role + ward number with fuzzy fallback
- **WebSocket Notifications** — Redis Pub/Sub pushes status updates to citizens in real-time
- **Complaint Lifecycle** — 6 states (registered → assigned → in_progress → resolved → closed / rejected)
- **13 Complaint Categories** — Roads, water, drainage, electricity, garbage, street lights, sanitation, parks, encroachment, building, noise, stray animals, traffic

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | FastAPI (Python), SQLAlchemy 2.0, Alembic |
| **AI** | GLM-5 (Together AI), custom tool-calling agent |
| **Geocoding** | OpenStreetMap Nominatim (reverse geocoding) |
| **Citizen App** | Next.js (React), Tailwind CSS, PWA |
| **Officer Portal** | Next.js (React), Tailwind CSS |
| **Auth** | Firebase Phone Auth (OTP) |
| **Storage** | PostgreSQL 16, Redis 7, MinIO (S3-compatible) |
| **Infra** | Docker Compose |

---

## UML Diagrams

### Use Case Diagram
All actors and their interactions with the system.

<p align="center">
  <img src="docs/uml/use_case.png" alt="Use Case Diagram" width="850"/>
</p>

### Class Diagram
Domain model with entities, attributes, relationships, and enums.

<p align="center">
  <img src="docs/uml/class_diagram.png" alt="Class Diagram" width="850"/>
</p>

### Sequence Diagram
End-to-end flow from citizen authentication through complaint registration.

<p align="center">
  <img src="docs/uml/sequence_diagram.png" alt="Sequence Diagram" width="900"/>
</p>

### Activity Diagram
Complaint filing workflow with decision points and swimlanes.

<p align="center">
  <img src="docs/uml/activity_diagram.png" alt="Activity Diagram" width="750"/>
</p>

### State Machine Diagram
Complaint lifecycle transitions from registration to resolution.

<p align="center">
  <img src="docs/uml/state_machine.png" alt="State Machine Diagram" width="700"/>
</p>

### Component Diagram
System architecture showing all layers and their connections.

<p align="center">
  <img src="docs/uml/component_diagram.png" alt="Component Diagram" width="900"/>
</p>

---

## Complaint Categories

| # | Category | Hindi | Assigned Officer Role |
|---|----------|-------|-----------------------|
| 1 | Roads | सड़कें | Road Inspector |
| 2 | Water Supply | जल आपूर्ति | Water Supply Engineer |
| 3 | Drainage | नालियां | Sanitation Head |
| 4 | Electricity | बिजली | Electrical Engineer |
| 5 | Garbage | कचरा | Sanitation Head |
| 6 | Street Lights | स्ट्रीट लाइट | Electrical Engineer |
| 7 | Sanitation | स्वच्छता | Sanitation Head |
| 8 | Parks | पार्क | Ward Officer |
| 9 | Encroachment | अतिक्रमण | Ward Officer |
| 10 | Building | भवन | Building Inspector |
| 11 | Noise | शोर | Ward Officer |
| 12 | Stray Animals | आवारा पशु | Ward Officer |
| 13 | Traffic | यातायात | Traffic Officer |

---

## Getting Started

### Prerequisites
- Docker & Docker Compose
- Node.js 18+
- Python 3.11+

### Setup

1. **Clone and configure environment**
   ```bash
   git clone <repo-url> && cd shikayat
   cp .env.example .env
   # Fill in: TOGETHER_API_KEY, Firebase credentials, MinIO keys
   ```

2. **Start infrastructure**
   ```bash
   docker compose up -d   # PostgreSQL, Redis, MinIO
   ```

3. **Start the backend**
   ```bash
   cd server
   pip install -e .
   alembic upgrade head
   python seed.py          # Seed categories, localities, officers
   uvicorn app.main:app --reload --port 8000
   ```

4. **Start the Citizen PWA**
   ```bash
   cd packages/citizen-pwa
   npm install && npm run dev   # → http://localhost:3000
   ```

5. **Start the Officer Portal**
   ```bash
   cd packages/officer-portal
   npm install && npm run dev   # → http://localhost:3001
   ```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/send-otp` | Send OTP to phone number |
| `POST` | `/api/v1/auth/verify-otp` | Verify OTP and get JWT |
| `POST` | `/api/v1/chat/send` | Send message to AI agent |
| `GET` | `/api/v1/complaints` | List user's complaints |
| `GET` | `/api/v1/complaints/{id}` | Get complaint details |
| `GET` | `/api/v1/categories` | List all categories |
| `POST` | `/api/v1/media/upload` | Upload photo evidence |
| `GET` | `/api/v1/officer/complaints` | Officer's assigned complaints |
| `POST` | `/api/v1/officer/complaints/{id}/phases` | Add resolution phase |
| `PATCH` | `/api/v1/officer/complaints/{id}/status` | Update complaint status |
| `WS` | `/api/v1/ws/{user_id}` | Real-time notifications |
| `GET` | `/api/v1/health` | Health check |

---

## Project Structure

```
shikayat/
├── agent/                        # AI Agent
│   └── agent/
│       ├── elevenlabs_prompt.py  # 12-step system prompt
│       └── tools/                # 6 agent tools
│           ├── categorize_complaint.py
│           ├── get_location.py
│           ├── lookup_officer.py
│           └── register_complaint.py
├── server/                       # FastAPI Backend
│   ├── app/
│   │   ├── api/                  # Route handlers
│   │   │   ├── auth.py
│   │   │   ├── chat.py
│   │   │   ├── complaints.py
│   │   │   ├── media.py
│   │   │   ├── officer.py
│   │   │   └── ws.py
│   │   ├── core/                 # Database, Redis, S3, Firebase
│   │   ├── models/               # SQLAlchemy models
│   │   ├── schemas/              # Pydantic schemas
│   │   └── services/             # Business logic
│   │       ├── chat_service.py   # Agent orchestration
│   │       └── notification_service.py
│   ├── alembic/                  # DB migrations
│   └── seed.py                   # Seed data
├── packages/
│   ├── citizen-pwa/              # Next.js Citizen App
│   │   └── src/
│   │       ├── app/              # Pages (auth, chat, complaints)
│   │       ├── components/       # ChatBubble, LocationCard, StatusBadge
│   │       └── lib/              # API client, Firebase, i18n
│   └── officer-portal/           # Next.js Officer Portal
│       └── src/
│           ├── app/              # Pages (dashboard, complaints)
│           ├── components/       # Sidebar, DashboardCharts
│           └── lib/              # API client
├── docs/uml/                     # UML diagrams (6 PNGs)
├── docker-compose.yml            # PostgreSQL, Redis, MinIO
└── .env.example                  # Environment template
```

---

## License

MIT

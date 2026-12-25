<div align="center">

# ⚔️ CASUS BELLI ⚔️
### *An AI-Powered Turn-Based Argument Warfare Strategy Game*

[![Svelte v5](https://img.shields.io/badge/Svelte-v5.0-%23f1413d?style=for-the-badge&logo=svelte&logoColor=white)](https://svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-%233178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Hono](https://img.shields.io/badge/Hono-v4.0-%23e36002?style=for-the-badge&logo=hono&logoColor=white)](https://hono.dev/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-v0.38-%23C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Multi-Provider AI](https://img.shields.io/badge/Powered_by-AI_Gemini_OpenAI_Anthropic-%234285F4?style=for-the-badge&logo=openai&logoColor=white)](#-ai-provider-configuration)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

<p align="center">
  <em>"Jus ad bellum — The Right to Wage War through the Mastery of Logic and Rhetoric."</em><br/>
  In Casus Belli, swords are forged from words, and armies advance upon the validity of reason.
</p>

</div>

---

## 🌟 Executive Summary

**Casus Belli** is a pioneering state-of-the-art **AI-adjudicated turn-based strategy video game** where players engage in intellectual warfare. Rather than commanding troops through numerical click-rates or arbitrary RNG, players formulate structured arguments, philosophical theses, and empirical rebuttals on complex socio-political, technological, and ethical topics.

An advanced multi-provider AI Neural Judge evaluates every decree in real-time across three distinct dimensions—**Logika (Logical Consistency)**, **Retorika (Rhetorical Persuasion)**, and **Fakta (Empirical Accuracy)**—translating intellectual superiority directly into battlefield dominance, artillery bombardments, and territorial conquest.

---

## 🔥 Key Architectural Innovations & Features

| Feature | Technical Implementation | Impact on Gameplay |
| :--- | :--- | :--- |
| **🧠 Neural AI Judge** | Works with **Gemini, OpenAI, Anthropic, and any OpenAI-compatible endpoint** (OpenRouter, Groq, Ollama, DeepSeek, etc.) via structured JSON prompts | Detects logical fallacies (*ad hominem*, *strawman*, *slippery slope*) and computes objective damage metrics. |
| **🎙️ Speech-to-Text Oratory** | Powered by browser **Web Speech API (`webkitSpeechRecognition`)** | Enables players to deliver live vocal orations into their microphone, transcribing speech directly to battle scrolls. |
| **🔊 Majestic Voice AI (TTS)** | Utilizes **Web Speech Synthesis API (`SpeechSynthesisUtterance`)** | Enemy AI monarchs audibly narrate their counter-arguments with royal, commanding medieval cadence. |
| **🗺️ World Conquest Campaign** | State-managed progressive campaign grid stored in Svelte 5 reactive stores | Challenge 5 thematic kingdoms (*Solidaritas*, *Merkantil*, *Tekno*, *Ekologi*, *Suprema*) to earn imperial titles. |
| **⚔️ Dynamic Unit Deployment** | Combat calculation engine routing arguments to Infantry, Cavalry, or Artillery | High logic spawns Infantry; high rhetoric triggers Cavalry flanking; flawless facts unleash massive Artillery sieges. |
| **📜 Treaty of Surrender** | Printable, shareable DOM generation with custom print stylesheets | Defeated enemy monarchs issue signed Treaties of Surrender that players can copy to clipboard or export to PDF. |

---

## 🏗️ System Architecture & Data Flow

Casus Belli is architected for ultra-low latency, serverless scalability, and reactive UI performance using modern full-stack TypeScript paradigms.

```
+-----------------------------------------------------------------------+
|                        FRONTEND (Svelte 5 + Vite)                     |
|                                                                       |
|  +--------------------+   +-------------------+   +----------------+  |
|  |   Command Desk     |   |    BattleMap      |   |   War Room     |  |
|  |  (Speech-to-Text)  |   |  (Widescreen HUD) |   | (Chronicles &  |  |
|  +---------+----------+   +---------+---------+   |  Voice TTS)    |  |
|            |                        ^             +-------+--------+  |
+------------|------------------------|---------------------|-----------+
             | (POST /api/resolveTurn)| (State Mutated)     |
             v                        |                     v
+-----------------------------------------------------------------------+
|                     BACKEND (Hono + TypeScript Node.js)               |
|                                                                       |
|  +--------------------+   +-------------------+   +----------------+  |
|  |  Turn Resolver     |-->|   Combat Engine   |-->| Drizzle ORM    |  |
|  |  (Validation)      |   |  (Damage Formula) |   | (PostgreSQL)   |  |
|  +---------+----------+   +-------------------+   +-------+--------+  |
|            |                                              |           |
|            v                                              v           |
|  +--------------------------------------------+   +----------------+  |
|  |         AI Service Layer                   |   | Neon Serverless|  |
|  |    (Multi-Provider Neural Adjudicator)     |   |   Database     |  |
|  +--------------------------------------------+   +----------------+  |
+-----------------------------------------------------------------------+
```

---

## ⚔️ Combat Engine & Damage Mathematics

Each argument is scored from 0 to 10 on logic, facts, relevance and rhetoric. Damage works as follows:

1. **Unit powers**:
   - Infantry = average(logic, relevance) × 10
   - Cavalry = rhetoric × 10 × 1.5 if the argument counters the previous one
   - Artillery = facts × 15 if facts ≥ 8 and cooldown is 0

2. **Base damage**: weighted average of the unit powers (infantry 50%, cavalry 50%; with artillery: infantry 30%, cavalry 30%, artillery 40%), rounded and clamped to 1–80.

3. **Campaign scaling**: `damage = max(1, round(baseDamage × 1.25 / maxRounds))`. A top argument (base 80) deals `round(100 / maxRounds)` damage per turn, so a game lasts about `maxRounds` rounds. HP is 100.

4. **Territory**: each hit shifts territory by `damage × 0.5` percentage points. A full game of top arguments moves territory at most 50 points. When `maxRounds` is reached with both sides alive, the side with more territory wins.

---

## 🚀 Quick Start & Installation Guide

### Prerequisites
* **Node.js** v18.0.0 or higher
* **npm** v9.0.0 or higher
* **Neon PostgreSQL** Serverless Database URL
* An API key for your AI provider (Gemini, OpenAI, Anthropic, or an OpenAI-compatible endpoint)

### 1. Clone & Repository Setup
```bash
git clone https://github.com/FerrDxD/casus-belli.git
cd casus-belli
```

### 2. Backend Configuration & Database Migration
```bash
cd backend
cp .env.example .env
```
Open `backend/.env` and populate your credentials:
```env
DATABASE_URL="postgresql://user:password@ep-silent-hill-123456.us-east-1.aws.neon.tech/neondb?sslmode=require"
PORT=3001
FRONTEND_URL="http://localhost:5173"

# AI provider: gemini | openai | anthropic | openai-compatible
AI_PROVIDER="gemini"
GEMINI_API_KEY="AIzaSyYourGoogleAIStudioApiKeyHere"
```
Run the Drizzle database migration and start the development server:
```bash
npm install
npm run db:push
npm run dev
```
*The API server will commence listening at `http://localhost:3001`.*

### 3. Frontend Client Setup
In a new terminal window, initialize the Svelte 5 Vite client:
```bash
cd frontend
npm install
npm run dev
```
Copy `frontend/.env.example` to `frontend/.env` if you need to override the backend URL (`VITE_API_URL`).
*Access the royal war room at `http://localhost:5173`.*

### 4. Run Tests & Build
```bash
cd backend && npm test
cd backend && npm run build
```

---

## 🔌 AI Provider Configuration

Casus Belli works with any of these providers. Set the variables in `backend/.env`:

| Provider | `AI_PROVIDER` | API key variable | Default model | Base URL variable |
| :--- | :--- | :--- | :--- | :--- |
| Google Gemini | `gemini` | `GEMINI_API_KEY` | `gemini-2.0-flash` | `AI_BASE_URL` (optional) |
| OpenAI | `openai` | `OPENAI_API_KEY` | `gpt-4o-mini` | `AI_BASE_URL` (optional) |
| Anthropic | `anthropic` | `ANTHROPIC_API_KEY` | `claude-3-5-haiku-latest` | `AI_BASE_URL` (optional) |
| Any OpenAI-compatible endpoint (OpenRouter, Groq, Ollama, LM Studio, DeepSeek, Together, LiteLLM) | `openai-compatible` | `OPENAI_COMPATIBLE_API_KEY` (optional for local) | `AI_MODEL` (required) | `AI_BASE_URL` (required) |

Notes:
* `AI_MODEL` overrides the default model for any provider.
* `AI_API_KEY` overrides the provider-specific key when set.
* If `AI_PROVIDER` is empty, the server auto-detects from whichever key or base URL is set.
* **Separate judge model (optional, recommended):** set `AI_JUDGE_MODEL` to score both players' arguments with a different model than the one that wrote the AI argument. `AI_JUDGE_BASE_URL` and `AI_JUDGE_API_KEY` point the judge at any OpenAI-compatible endpoint (leave the key empty for keyless endpoints); without them the judge uses the main provider and endpoint. Without a separate judge, the AI self-judge score is lowered by 0.9 points, the bias measured against an independent judge model.

Example — OpenAI-compatible endpoint (OpenRouter):
```env
AI_PROVIDER="openai-compatible"
AI_BASE_URL="https://openrouter.ai/api/v1"
AI_MODEL="openai/gpt-4o-mini"
OPENAI_COMPATIBLE_API_KEY="sk-or-..."
```

Example — local Ollama:
```env
AI_PROVIDER="openai-compatible"
AI_BASE_URL="http://localhost:11434/v1"
AI_MODEL="llama3.1"
```

Example — separate judge model (removes self-judge bias):
```env
AI_JUDGE_BASE_URL="https://ai-gateway.kilo.ai/api/v1"
AI_JUDGE_MODEL="upstage/solar-mini-4-5-free"
# AI_JUDGE_API_KEY=""   # leave empty only for keyless endpoints
```

---

## 📖 Complete REST API Reference

| HTTP Method | Endpoint Path | Payload / Query Parameters | Response Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/games` | `{ topic, player1KingdomName, player2KingdomName, ... }` | Initializes a new battle match & kingdom states. |
| `GET` | `/api/games/:id` | `params: { id: string }` | Returns full game state, territory %, and history. |
| `POST` | `/api/judge` | `{ topic, argument, history }` | Invokes the configured AI provider to score Logic, Rhetoric, Facts. |
| `POST` | `/api/resolve-turn` | `{ gameId, playerId, argument? }` | Executes the turn cycle and persists the result. With `argument`, the submitted argument is judged. Without `argument`, only the AI player (player 2 in pvai mode) may skip it: the turn is produced by one AI call that writes the argument and its scores (self-judge, calibrated by −0.9) when no separate judge is configured; with a separate judge (`AI_JUDGE_*`), it uses two calls (argument generation, then judging). Empty AI responses are retried up to 3 times. With `AI_JUDGE_*`, both players' arguments are scored by that judge model; without it, self-judge scores are lowered by 0.9 points. |
| `GET` | `/health` | *None* | Service health probe & uptime diagnostic. |

---

## 🗺️ Project Roadmap & Future Extensions

- [x] **Phase 1: Core Engine** — Svelte 5 Reactive Store, Hono API, Drizzle ORM, Neon DB integration.
- [x] **Phase 2: Neural Adjudication** — Gemini AI Judge with fallacy flagging and dynamic scoring.
- [x] **Phase 3: RPG Immersion** — Medieval War Room UI, Widescreen Battle Arena, Embers, Atmospheric Fog.
- [x] **Phase 4: Oratory & Imperial Campaign** — Web Speech API (STT/TTS), 5 Thematic World Conquest Kingdoms, Treaty of Surrender.
- [ ] **Phase 5: Multiplayer PvP WebSockets** — Real-time 1v1 human debates with spectator voting rooms.
- [ ] **Phase 6: Tactical Guild Cards** — Deployable power-ups (*Ironclad Shield*, *Royal Decree*, *Scout Report*).

---

## 🛡️ Governance & Documentation

We believe in open, secure, and respectful community collaboration. Please review our official governance standards before participating:

* [🤝 **Contributing Guidelines**](./CONTRIBUTING.md) — Learn how to submit pull requests, branching models, and commit conventions.
* [⚖️ **Code of Conduct**](./CODE_OF_CONDUCT.md) — Our community standards for respectful and constructive collaboration.
* [🔒 **Security Policy**](./SECURITY.md) — Instructions for reporting vulnerability disclosures and security patches.
* [📝 **MIT License**](./LICENSE) — Open-source licensing terms and copyright notices.

---

<div align="center">
  <p><strong>Forged with pride for the future of Agentic Coding & AI Gaming.</strong></p>
  <p><em>Casus Belli © 2026. All Rights Reserved.</em></p>
</div>

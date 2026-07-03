<div align="center">

# ⚔️ CASUS BELLI ⚔️
### *An AI-Powered Turn-Based Argument Warfare Strategy Game*

[![Svelte v5](https://img.shields.io/badge/Svelte-v5.0-%23f1413d?style=for-the-badge&logo=svelte&logoColor=white)](https://svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-%233178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Hono](https://img.shields.io/badge/Hono-v4.0-%23e36002?style=for-the-badge&logo=hono&logoColor=white)](https://hono.dev/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-v0.38-%23C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Powered by Gemini](https://img.shields.io/badge/Powered_by-Gemini_AI-%234285F4?style=for-the-badge&logo=google&logoColor=white)](https://aistudio.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

<p align="center">
  <em>"Jus ad bellum — The Right to Wage War through the Mastery of Logic and Rhetoric."</em><br/>
  In Casus Belli, swords are forged from words, and armies advance upon the validity of reason.
</p>

</div>

---

## 🌟 Executive Summary

**Casus Belli** is a pioneering state-of-the-art **AI-adjudicated turn-based strategy video game** where players engage in intellectual warfare. Rather than commanding troops through numerical click-rates or arbitrary RNG, players formulate structured arguments, philosophical theses, and empirical rebuttals on complex socio-political, technological, and ethical topics.

An advanced Google Gemini AI Neural Judge evaluates every decree in real-time across three distinct dimensions—**Logika (Logical Consistency)**, **Retorika (Rhetorical Persuasion)**, and **Fakta (Empirical Accuracy)**—translating intellectual superiority directly into battlefield dominance, artillery bombardments, and territorial conquest.

---

## 🔥 Key Architectural Innovations & Features

| Feature | Technical Implementation | Impact on Gameplay |
| :--- | :--- | :--- |
| **🧠 Neural AI Judge** | Integrated with **Google Gemini 1.5/2.0 Flash** via structured JSON schema prompts | Detects logical fallacies (*ad hominem*, *strawman*, *slippery slope*) and computes objective damage metrics. |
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
|  |   (Google Gemini 2.0 Neural Adjudicator)   |   |   Database     |  |
|  +--------------------------------------------+   +----------------+  |
+-----------------------------------------------------------------------+
```

---

## ⚔️ Combat Engine & Damage Mathematics

When an argument is submitted, the backend evaluates the scores ($S_L, S_R, S_F \in [0, 100]$ for Logic, Rhetoric, and Facts) and applies the following combat rules:

1. **Unit Trigger Determination**:
   $$\text{Unit} = \begin{cases} \text{Artillery} & \text{if } S_F \ge 85 \text{ and Cooldown} == 0 \\ \text{Cavalry} & \text{if } S_R > S_L \text{ and } S_R > S_F \\ \text{Infantry} & \text{otherwise} \end{cases}$$

2. **Damage Computation**:
   $$\text{BaseDamage} = (0.4 \times S_L) + (0.35 \times S_R) + (0.25 \times S_F)$$
   $$\text{TotalDamage} = \text{BaseDamage} \times \text{Multiplier}(\text{Unit}) \times \text{FallacyPenalty}$$
   *(Where FallacyPenalty = $0.5$ if an informal fallacy is flagged by the AI Judge, otherwise $1.0$).*

---

## 🚀 Quick Start & Installation Guide

### Prerequisites
* **Node.js** v18.0.0 or higher
* **npm** v9.0.0 or higher
* **Neon PostgreSQL** Serverless Database URL
* **Google AI Studio** Gemini API Key (`GEMINI_API_KEY`)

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
GEMINI_API_KEY="AIzaSyYourGoogleAIStudioApiKeyHere"
PORT=3001
FRONTEND_URL="http://localhost:5173"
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
*Access the royal war room at `http://localhost:5173`.*

---

## 📖 Complete REST API Reference

| HTTP Method | Endpoint Path | Payload / Query Parameters | Response Description |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/games` | `{ topic, player1KingdomName, player2KingdomName, ... }` | Initializes a new battle match & kingdom states. |
| `GET` | `/api/games/:id` | `params: { id: string }` | Returns full game state, territory %, and history. |
| `POST` | `/api/judge` | `{ topic, argument, history }` | Invokes Gemini AI to score Logic, Rhetoric, Facts. |
| `POST` | `/api/opponent` | `{ topic, opponentArgument, history }` | Generates AI enemy kingdom counter-argument. |
| `POST` | `/api/resolve-turn` | `{ gameId, playerId, argument }` | Executes complete turn cycle, computes combat damage. |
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

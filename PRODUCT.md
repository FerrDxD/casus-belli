# Casus Belli — Product Context

## Product Overview

**Casus Belli** is an AI-adjudicated turn-based strategy game where intellectual superiority determines military victory. Players formulate structured arguments on socio-political topics, and AI judges score them across Logic, Rhetoric, and Facts dimensions, translating scores into battlefield dominance.

## Core Value Proposition

> "Swords are forged from words, armies advance upon the validity of reason."

## Target Audience

- Strategy game enthusiasts who enjoy thought-provoking, non-violent combat
- Players interested in debating, philosophy, politics, and ethics
- Fans of AI-powered gaming experiences

## Native Platform

- **Web**: Svelte 5 + Hono backend (serverless, ultra-low latency)

## Visual World

### Aesthetic Direction
- **Style**: Dark fantasy RPG / Medieval warfare aesthetic
- **Era**: "Philosophical medievalism" - castles and armies as metaphors for ideas
- **Mood**: Atmospheric, epic, contemplative warfare
- **Inspirations**: Game of Thrones meets debate club; medieval manuscripts with digital glow

### Color Palette
- **Primary**: Deep midnight blues (#080810, #141422) - void of knowledge
- **Accent**: Warm goldenrod (#f5c842, #d4a017) - the light of reason
- **Secondary**: Rich burgundy (#e74c3c) - the blood of wrong arguments
- **Secondary**: Deep sapphire (#3498db) - the cool logic of AI
- **Parchment**: Warm parchment (#e8d5a3) - the scroll of debate

### Typography
- **Titles/Frames**: Cinzel (serif, medieval-weight) - strong, authoritative, carved from stone
- **Body**: Inter (sans-serif) - clean, readable, modern contrast
- **Lore/Italic**: Georgia serif - traditional parchment feel for debate quotes

### UI Patterns
- **Decree Scrolls**: Topic display with parchment-style frames
- **War Room**: Split-pane command console with chronicle history
- **Battlefield**: Wide-screen SVG map showing territory control as a moving frontline
- **Kingdom Cards**: Card-based kingdom selection with flag SVGs and color customization
- **Victory Conditions**: Territory percentage, HP reduction, round caps

## Interaction Modes

### Persuade Mode
- Landing page with hero title, lore description, dual CTAs (Quick Match vs Campaign)
- Scroll-style form for game creation with topic suggestions
- Kingdom color swatches with contrast checking

### Operate Mode
- Turn-based command console with argument input and AI response display
- War Chronicles panel showing argument history with judge reasoning and fallacy flags
- Battlefield map showing territory shifts in real-time
- HP bars for both kingdoms with mini-bars in HUD

### Experience Mode
- Campaign map showing conquered kingdoms with progress bar to "Supreme Ruler" title
- Five themed kingdoms with unique topics (Solidaritas, Merkantil, Tekno, Ekologi, Suprema)
- Treaty of Surrender screens with shareable/printable DOM generation

## Key User Flows

1. **First-Time Visitor**: Lands on cinematic Home page → Clicks Quick Match → Types topic → Clicks "Mulai Perang!" → Enters Game
2. **Returning Player**: Lands on Home → Clicks Campaign → Sees progress → Clicks kingdom card → Battles
3. **During Battle**: Writes argument → AI Judge scores → Damage calculated → Territory shifts → History updates

## Technical Architecture

- **Frontend**: Svelte 5 runes (reactive primitives), TypeScript, Vite
- **Backend**: Hono (TypeScript Node.js), Drizzle ORM, Neon PostgreSQL
- **AI Integration**: Multi-provider (Gemini/OpenAI/Anthropic/OpenRouter/Ollama) with structured JSON prompts
- **Speech**: Web Speech API for speech-to-text and text-to-speech
- **Deployment**: Vercel serverless functions

## Constraints

- Max 20 rounds per base game (balanced for engagement)
- Territory moves max 50 points per full game
- Artillery requires facts ≥8 and cooldown reset
- Cavalry gets 1.5x damage bonus for countering previous argument
- Game auto-detects AI provider from available credentials

## Internationalization

- **Primary**: Indonesian (all UI text, lore, combat descriptions)
- **Technical**: English for API responses, judge scoring

## Accessibility Notes

- `prefers-reduced-motion` respected for all animations
- Semantic HTML with proper aria labels
- Color-blind safe: territory colors (green, gold, red, blue) have textural contrast via HP bars
- Sufficient contrast ratios maintained per WCAG guidelines
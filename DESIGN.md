# DESIGN.md — Casus Belli Design System

## Design Philosophy

**Persuasion over Destruction**: The UI transforms intellectual debate into a visual representation of warfare. Every combat unit, territory shift, and score reveal serves the core fantasy that ideas are weapons.

## Visual Hierarchy

### 1. Surface-Level Experience
The game operates in three primary views:

| Surface | Route | Mode | Primary CTA |
|---------|-------|------|-------------|
| Landing/Home | `/` | Persuade | Quick Match / Campaign |
| Game/Battlefield | `/game/[id]` | Operate | Submit argument → Read score → Conquer territory |
| Campaign Map | `/campaign` | Operate | Attack kingdom → Earn title |

### 2. Component Architecture

#### Core Components
- `BattleMap` — Dynamic SVG battlefield with territory segments, army silhouettes, unit charge animations
- `ArgumentInput` — Debate scroll input with character counter, auto-focus, speech integration
- `TurnIndicator` — Crown banner showing round number, max rounds, whose turn, AI thinking state
- `ScoreReveal` — Post-combat modal showing judge scores (Logika/Retorika/Fakta), reasoning, fallacy flags
- `ChroniclesColumn` — Scroll history panel with player/AI badges, unit badges, damage tags

#### UI Patterns
- **Eyebrow Headers**: "A Game of Argument & War", "DEKRET MEDAN PERANG", etc.
- **Gold Divider**: Shimmering `───── ● ─────` with gradient opacity
- **Glow Effects**: Radial gold glows on CTAs, kingdom badges, clash frontline
- **Shimmer Text**: Animated gradient for titles and important values
- **Ember Particles**: Warm gold/red particles floating up from bottom for RPG atmosphere
- **Fog Layers**: Multi-layer parallax fog for depth (back/mid/vignette/scanlines)

### 3. Kingdom System

Five thematic kingdoms with distinct colors and topics:

| Kingdom | Color | Topic | Style |
|---------|-------|-------|-------|
| Benteng Solidaritas | #2ecc71 (Emerald) | Social media harm vs benefit | Traditional green |
| Pusat Perdagangan Emas | #f39c12 (Amber) | Cryptocurrency replacing fiat | Warm gold/amber |
| Benteng Masa Depan | #3498db (Cobalt) | AI replacing jobs | Cool blue |
| Suaka Alam Liar | #16a085 (Teal) | Nuclear energy as climate solution | Forest green |
| Istana Hukum Mutlak | #9b59b6 (Amethyst) | Formal education obsolete | Royal purple |

## Design Tokens

### Colors
```css
--gold-bright: #f5c842;      /* Judge highlight, UI gleam */
--gold-warm: #d4a017;        /* Secondary gold, button gradients */
--gold-dim: #8a6a0a;         /* Dimmed text, dividers */
--parchment: #e8d5a3;        /* Primary text */
--parchment-dark: #c4a96b;   /* Subtle text */
--red: #e74c3c;              /* Player damage, errors */
--blue: #3498db;             /* AI damage, thinking state */
--green: #2ecc71;            /* Victory, HP */
```

### Spacing Scale
```
--space-xs: 4px    (badge padding, icon buttons)
--space-sm: 8px    (section gaps)
--space-md: 16px   (card padding)
--space-lg: 24px   (form field margins)
--space-xl: 40px   (page padding)
--space-2xl: 64px  (hero spacing)
```

### Border Radii
```
--radius-sm: 6px    (inputs, chips)
--radius-md: 12px   (cards, buttons)
--radius-lg: 20px   (scroll container corners)
--radius-xl: 32px   (future use)
```

### Typography Scale
| Element | Mobile | Desktop | Font |
|---------|--------|---------|------|
| Title (Home) | 4.5rem | 10rem | Cinzel, letter-spaced |
| Page Headers | 2rem | 3.2rem | Cinzel |
| Section Titles | 1.4rem | 2rem | Cinzel |
| Labels | 0.65rem | 0.85rem | Inter |
| Body | 0.95rem | 1.05rem | Inter |
| Lore/Italic | 0.85rem | 1.15rem | Georgia (italic) |

## Key Screens

### Home Page
- **Hero Typography**: "CASUS ✦ BELLI" with gold gradient text, breathe animation
- **Lore Text**: Latin tagline "Jus ad bellum — Hak untuk berperang" in italic parchment
- **Battlefield SVG**: Silhouetted castles, armies, sky glow, ember particles
- **CTA Buttons**: Dual-gradient gold buttons with glow pulse, hover lift, arrow animation

### Game Screen
- **Royal Header**: Back palace button, turn indicator banner
- **Decree Banner**: Topic scroll with 📜 icon, centered in gold divider lines
- **Battle Map**: Wide SVG showing:
  - Territory control as colored beams from each side
  - Moving frontline with gold clash indicator
  - Castle emblems on each end, flags waving
  - Ground army silhouettes
  - Unit charge animations (infantry x3, cavalry x2, artillery x1)
- **Command Console (Bottom)**:
  - Left: Argument input area with text area, character guidance
  - Right: Chronicles card with history, judge notes, fallacy warnings
- **Score Reveal**: Modal overlay showing Logika/Retorika/Fakta scores, combat result, damage

### Campaign Map
- **Header**: World map title with shimmer, progress banner showing "1/5 Kerajaan"
- **Kingdom Cards**: Grid of 5 cards with:
  - Number badge (01-05)
  - Conquered vs unconquered status
  - Kingdom name in theme color
  - War topic as quote block
  - Attack button or "Revisit" button
- **Progress**: Golden title badge "GELAR SUPREMA: KAISAR RETORIKA ABADI" when complete

### Create Game
- **Scroll Container**: Dark parchment panel with gold border
- **Topic Input**: Textarea with suggestion chips below
- **VS Kingdom Setup**: Three-column layout with:
  - Player Kingdom card: Crown, name input, color swatches
  - VS Divider: Lightning bolts, spinning "VS" circle
  - AI Kingdom card: Robot, name input (locked in campaign), color swatches
- **Rounds Slider**: Number display with style descriptor (Blitzkrieg/Epic/War of Attrition)
- **Start Button**: Gold war button with spinner/loading state

## Animation Principles

1. **Subtle is Majestic**: Ember particles are modest (16 elements, low opacity) to avoid phone jank
2. **Meaningful Motion**: Unit charges show attack vectors; territory shifts show progress
3. **Breathing Consistency**: Gold elements pulse gently; title breathes slowly
4. **Respect User Comfort**: All animations respect `prefers-reduced-motion`

## Voice & Copy

All UI text is in Indonesian, with English technical terms where appropriate:

| English | Indonesian | Context |
|---------|------------|---------|
| War Room | Kamar Perang | Page title |
| Argument | Argumen | Input placeholder |
| Debate | Debat | Page description |
| Victory | Kemenangan | Win condition |
| Territory | Wilayah/Teritori | Map control |
| HP | HP | Health points |
| Ronde | Ronde | Game rounds |
| Tuan Rumah | Home | Player badge |
| Musuh AI | Enemy AI | AI badge |
| Menunggu penilaian hakim... | Waiting for judge to score... | Pending state |

## Production Checklist

Before shipping, verify:
- [ ] All text is Indonesian (no English placeholders)
- [ ] Color palette matches kingdom themes consistently
- [ ] Territory segments animate on change
- [ ] Score reveal shows Logika/Retorika/Fakta breakdown
- [ ] Fallacy warnings appear for flagged arguments
- [ ] Treaty PDF generation works
- [ ] Reduced motion mode disables all animations
- [ ] Mobile viewport: 375px width, touch targets 44px minimum
# School of Phish — Design System

Extracted from the reference dashboard design (`rough_dashboard_design.html`).
All implementation should use these tokens via Tailwind CSS custom theme values.

## Aesthetic

Warm, editorial, trust-building. The product deals with a scary topic (scams, personal data exposure) but the design should feel **calming and empowering**, not alarmist. Think "premium privacy concierge," not "security alert dashboard."

Key references: Apple Health (calm data presentation), Calm app (soft gradients, breathing animations), editorial magazines (serif headings, generous whitespace).

**Anti-patterns to avoid:**
- Red/orange danger colors for exposure data (use purple accent instead)
- Dense security dashboards with charts and metrics
- Generic SaaS card grids
- Fear-based copy ("WARNING", "DANGER", "YOUR DATA IS AT RISK")

## Typography

| Role | Font | Weight | Usage |
|------|------|--------|-------|
| Headings | Newsreader (serif) | 400-500 | Page greetings, large display text, live transcript |
| Body | Inter (sans-serif) | 400-600 | UI labels, data values, buttons, navigation |

- Base font size: 18px
- Line height: 1.5
- Letter spacing: -0.02em on large headings
- Greeting headings use italic serif for the secondary line ("here is what we found today")

Load via Google Fonts:
```
Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400
Inter:wght@400;500;600
```

## Colors

### Core Palette

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-canvas` | `#F8F7FA` | Page background (warm off-white) |
| `--bg-card` | `#FFFFFF` | Card backgrounds |
| `--bg-dark-pill` | `#1A1A1C` | Audio controls, dark UI elements |
| `--text-primary` | `#1C1C1E` | Primary text |
| `--text-secondary` | `#8E8E93` | Labels, subtitles, secondary text |
| `--text-on-dark` | `#FFFFFF` | Text on dark backgrounds |
| `--accent-purple` | `#8A63D2` | Highlighted data, warnings, active word in transcript |

### Gradients

| Token | Value | Usage |
|-------|-------|-------|
| `--gradient-soft-purple` | `135deg, #F3E8FF → #E8E0F5` | Active nav item, badges |
| `--gradient-orb` | `radial: #FFFFFF → #F0E6FF → #DABCF7 → #B9C6FF` | Breathing orb during calls |

### Status Colors

| Status | Display | Color approach |
|--------|---------|----------------|
| Successfully avoided | Green-tinted badge | `#E8F5E9` bg, `#2E7D32` text |
| Failed the phishing attempt | Purple accent badge | `#F3E8FF` bg, `#8A63D2` text |
| Call in progress | Animated orb | Gradient orb with breathing animation |
| Awaiting consent | Muted badge | `#F5F5F5` bg, `#8E8E93` text |

Note: "Failed" uses purple, not red. This product avoids shame-based feedback — failure is a learning moment, not a judgment.

## Spacing

| Token | Value |
|-------|-------|
| `--space-xs` | 8px |
| `--space-sm` | 16px |
| `--space-md` | 24px |
| `--space-lg` | 32px |
| `--space-xl` | 48px |

## Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-card` | 28px | Cards, panels |
| `--radius-pill` | 999px | Buttons, badges, avatars |
| `--radius-sm` | 16px | Nav items, smaller interactive elements |

## Shadows

| Token | Value | Usage |
|-------|-------|-------|
| `--shadow-soft` | `0 8px 30px rgba(0,0,0,0.03), 0 4px 10px rgba(0,0,0,0.02)` | Cards |
| `--shadow-orb` | `0 10px 40px rgba(200,180,255,0.4)` | Breathing orb |

## Layout

- Max content width: 1600px, centered
- Sidebar: 320px fixed width, left side
- Main content: flexible, padding `--space-xl`
- Dashboard grid: exposure data full-width top, then two-column below (call history left, live demo right)

## Components

### Breathing Orb
- 140px circle with gradient fill
- Blur: 4px → 8px (breathing)
- Animation: 4s ease-in-out infinite alternate, scale 0.95 → 1.05
- Three states: gentle (idle/ready), intense (active call), still (review/post-call)

### Audio Controls Pill
- Dark background (`--bg-dark-pill`)
- Pill shape (`--radius-pill`)
- Contains: wave indicator bars (animated), status text, pause button
- Wave bars: 5 bars, 3px wide, staggered animation

### Data Item
- Label: uppercase, 0.05em letter-spacing, `--text-secondary`, 500 weight
- Value: 1.1rem, `--text-primary`
- Warning values: `--accent-purple`, 500 weight
- Separated by 1px border `rgba(0,0,0,0.04)`

### Avatar
- 48px circle, `--bg-card` background
- Initials: 1.1rem, 600 weight
- Soft shadow: `0 2px 8px rgba(0,0,0,0.04)`

### Badge
- Soft purple gradient background
- Pill shape, 6px 12px padding
- 0.85rem, 600 weight

## Animation Principles

- Transitions: 0.2s ease for hover states
- Orb breathing: 4s ease-in-out (slow, calming)
- Wave bars: 1s ease-in-out with staggered delays
- Page transitions: fade, not slide (calm, not frenetic)
- Call panel transition (history ↔ live): smooth collapse/expand, ~300ms

## Responsive Breakpoints

### Desktop (≥1024px)
- Sidebar (320px) + main content
- Exposure data: full width
- Call history + live demo: two columns side by side

### Tablet (768px–1023px)
- Sidebar collapses to a horizontal top bar with avatar pills (scrollable)
- Exposure data: full width
- Call history + live demo: two columns (narrower)

### Mobile (≤767px)
- Top bar: app logo + hamburger menu for family member selection
- Exposure data: full width, card stacks vertically
- Call history + live demo: stacked vertically (history on top, demo below)
- Orb scales down to 100px
- Transcript text: 1.5rem (down from 2.25rem)
- Audio controls pill: full width

### Touch Targets
- All interactive elements: minimum 44px touch target
- Nav items: full-width tap area on mobile
- "Call Now" button: 48px height minimum

## Accessibility

- Color contrast: all text meets WCAG AA (4.5:1 for body, 3:1 for large text)
- Purple accent (#8A63D2) on white (#FFFFFF) = 4.6:1 ratio (passes AA)
- Keyboard navigation: all interactive elements focusable with visible focus ring
- Screen reader: live transcript region uses `aria-live="polite"` for streaming updates
- Orb animation: respects `prefers-reduced-motion` (static orb, no breathing)
- Call status changes announced via `aria-live` region
- Semantic HTML: nav, main, aside landmarks

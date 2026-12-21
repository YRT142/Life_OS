# IMPLEMENTATION_PLAN.md — Not Another Planner: Life OS 2.0

## 1. Phase 1 Audit Summary

**Source Prototype Audited:** `not_another_planner_life_os.html` (2,477 lines, single-file HTML/CSS/JS using Tailwind CDN, Lucide UMD, and `localStorage` key `nap_lifeos_v1`).

> **Note:** The prompt references `index.html` and `nap_life_os_v2`. The workspace contains `not_another_planner_life_os.html` using `nap_lifeos_v1`. The migration layer in Life OS 2.0 will detect and migrate **both** `nap_life_os_v2` and `nap_lifeos_v1` automatically with zero data loss, then store canonical versioned state under `nap_life_os_v2` (`schemaVersion: 2`).

### Visual Design Tokens Preserved
| Token | Value | Usage |
| :--- | :--- | :--- |
| Canvas Background | `#090C12` | App shell, inset inputs, dark modals |
| Card Surface | `#11151E` | Bento cards (`border: 1px solid rgba(255,255,255,0.08)`, `radius: 16px`) |
| Card Hover | `#151A25` / `border rgba(255,255,255,0.14)` | Interactive bento card hover state |
| Primary Accent | `#3B82F6` | Active nav, CTAs, deep work blocks, radar stroke |
| Accent Glow | `#60A5FA` | Slider thumbs, radar vertices, focus glow shadows |
| Muted Text | `#8B95A5` | Secondary labels, timestamps, placeholders |
| Semantic Palette | Emerald `#10B981`, Cyan `#22D3EE`, Indigo `#818CF8`, Amber `#F59E0B`, Rose `#F43F5E` | Health/Habits, Water, Sleep, Reading/Personal, Admin/Streaks |
| Typography | `Inter` (UI) + `JetBrains Mono` (`tabular-nums` for dates, timers, metrics) | Global font system |
| Custom Effects | `.glow-blue`, `.glow-blue-strong`, `.dot-grid`, glassmorphic sticky header, animated strikethrough, custom dark scrollbars, toast slide-up animation | Preserved in `src/index.css` |

### Complete Feature Inventory (100% Parity + Life OS 2.0 Upgrades)

#### Workspace 1 — Today (`1`)
- **Hero & 2027 Countdown:** Greeting with display name, live date (`DEC 21`), "Next Up" uncompleted plan item, year progress bar & countdown to 2027.
- **Triple Activity Rings & Daily Pulse:** Concentric glowing SVG rings (Tasks, Habits, Health/Vitals) wrapping live composite completion percentage and status readout (`Fresh Start` → `Building Momentum` → `On Track` → `Crushing It`).
- **Clear Your Head (NLP Brain Dump):** Parses days (`mon–sun`), times (`4pm`, `9:30am`), and durations (`2h`, `45m`) to auto-sort into Week Calendar, Today's Plan, or The List with toast summary.
- **Top 3 Priorities:** Editable inline priority slots with completion toggle and `ALL 3 DONE` badge.
- **Today's Plan:** Chronological time-blocked list, NLP quick-add form, check-off, delete, and one-click Launch Focus Timer.
- **Signature 3D SVG Water Tracker:** Tapered glass with refraction rim & specular highlight, animated dual-layer sine waves, rising bubbles, slosh physics pulse on interaction, add/undo/reset buttons, celebratory burst particles at 100% goal, hydration streak badge, and collapsible timestamped intake log.
- **Sleep Tracker:** 7-day interactive vertical bar chart, clickable day selection, `±0.5h` controls, live 7-day average.
- **Move Activity Ring:** Circular progress SVG with `-10 / -5 / +5 / +10` minute quick adjustments and dynamic goal readout.
- **Habits:** Checkable daily habits with 7-day dot streak matrix, add/delete habit, live completion percentage.
- **Reading Tracker:** Editable book title, daily page target progress bar, `+1p / +5p / +10p` quick log, weekly page total.
- **Daily Check-In:** 1–5 Mood (`Rough`–`Great`) and Energy (`Empty`–`Full`) selector with live labels.
- **2027 North Star Anchor Card:** Synced uppercase Theme Word & North Star statement with link to 2027 workspace.
- **The List (Unscheduled To-Dos):** Add/toggle/delete unscheduled tasks, one-click `Schedule →` directly into Today's Plan.
- **Streaks (Days Since):** Milestone progress bar, `+1d` increment, `Slipped` reset with toast, add/delete custom streak.
- **One Line a Day:** Micro-journal quick capture with timestamped feed.

#### Workspace 2 — Tasks: 5-View Task Builder (`2`)
- Unified task database synchronized with "The List" and accessible across 5 distinct views:
  1. **List View:** Groupable/filterable rows with inline subtask expansion, priority, tags, due date, estimate.
  2. **Kanban Board:** Drag-and-drop columns (`Backlog`, `To Do`, `In Progress`, `Done`) + touch-friendly status mover.
  3. **Eisenhower Matrix:** 2x2 drag-and-drop quadrants (`Urgent & Important`, `Schedule`, `Delegate`, `Eliminate`).
  4. **Timeline / Due View:** Organized by `Overdue`, `Today`, `This Week`, `Later`, `No Date`.
  5. **Focus Queue:** High-priority streamlined checklist with one-click Launch Focus Timer.
- Full task creation/editing modal with subtasks (add/toggle/delete), category, priority, quadrant, status, tags, estimate, and due date.

#### Workspace 3 — Week: Resizable Time-Blocking Planner (`3`)
- Mon–Fri / Mon–Sun toggle, collapsible Unscheduled sidebar (reads open tasks from `today.list` / `tasks`).
- Drag-and-drop blocks across day/hour slots & drag unscheduled tasks onto the grid (plus click-to-schedule touch fallback).
- **Bottom-edge drag resize handle** adjusting duration in `0.5h` increments (`0.5h`–`6h`).
- **Real-time Conflict Detection:** Detects overlapping blocks on the same day, flags them with amber warning border + badge and conflict count pill in header.
- Current-time horizontal indicator line, click empty slot to create, modal to edit/toggle done/delete.

#### Workspace 4 — 2027: Life Wheel, Goal Cascade & Year in Pixels (`4`)
- 7-axis interactive Life Wheel sliders (`Mind`, `Money`, `Family`, `Growth`, `Body`, `Work`, `Love`) driving a glowing SVG Radar Chart with live average badge.
- Automatic lowest-pillar callout with concrete action input.
- Editable 2027 Theme Word & North Star.
- **Goal Cascade:** Hierarchical rollup `Annual Theme → Quarterly Milestones (Q1–Q4) → Linked Action Items` with add/toggle/delete controls and progress percentages.
- **Year in Pixels (365-Day Heatmap):** Interactive 7-row scrollable heatmap; click to cycle levels 0–4, hover tooltip with date & level, summary stats.

#### Workspace 5 — Maps: Infinite Pan/Zoom Mind Map (`5`)
- Smooth mouse-wheel zoom, drag-to-pan canvas (with touch support), zoom buttons (`-`, `% reset`, `+`).
- Radial curved-bezier layout around the focused node with breadcrumb drill-down navigation.
- Node hover/tap actions: Toggle Done, Edit, Delete, Add Child; double-click/click drills down.
- Drag-free-reposition offset support + Re-center/Auto-layout button.

#### Workspace 6 — Me: Profile, Real-Data Analytics, Account & Data (`6`)
- **Real-Data Analytics:** Derived strictly from live user state (zero fake history for fresh users):
  - Summary KPI cards (Tasks Completed, Active Habits, Best Streak, Mood & Energy, Focus Logged, Hydration Goal Hit Rate).
  - Weekly Task & Category breakdown bar visualization (SVG).
  - Sleep & Habit consistency mini-charts.
  - Check-in history / Mood & Energy trend sparkline.
- **Profile & Daily Targets:** Display name, Water, Reading, Move, Sleep daily targets.
- **Account & Sync Management:** Auth status, Google/Email/Magic Link sign-in trigger, guest-to-cloud merge prompt, manual Sync Now, Load Sample Template toggle, JSON Export / Import, Reset Data (clean slate or sample template), Delete Cloud Account Data.

#### Global Systems
- **`Ctrl+K` / `Cmd+K` Command Palette:** Fuzzy navigation, quick actions, task/habit/map search, NLP capture, focus launcher, Zen Mode toggle, sync/export triggers, keyboard arrow nav & focus trap.
- **Focus Engine + Zen Mode + Web Audio Brown Noise:** Floating mini timer (25m / 50m / 90m / custom) + expandable fullscreen **Zen Mode** with pulsing SVG breathing ring, active task binding, optional Web Audio synthesized Brown Noise generator (volume + mute), logs completed sessions into `profile.focusMinutes` and `focusHistory`.
- **Keyboard Shortcuts:** `1–6` switch workspaces, `Ctrl+K` / `Cmd+K` command palette, `Esc` close overlays/modals, `Space` play/pause timer inside Zen Mode.
- **Toasts:** Accessible non-blocking status toast stack.

---

## 2. Production Architecture & Folder Structure

```text
d:/projects/LIFE OS/
├── index.html                        # Entry HTML with SEO/OG meta, dark theme, SVG favicon
├── package.json
├── vite.config.ts                    # Vite + React + vite-plugin-pwa configuration
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.js
├── vercel.json                       # SPA fallback + security headers
├── netlify.toml                      # SPA fallback + security headers
├── .env.example                      # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
├── .gitignore
├── IMPLEMENTATION_PLAN.md            # This document
├── DEPLOYMENT.md                     # Step-by-step beginner deployment guide
├── supabase/
│   └── schema.sql                    # Tables, RLS policies, triggers
├── public/
│   ├── favicon.svg
│   ├── pwa-192x192.svg
│   └── pwa-512x512.svg
└── src/
    ├── main.tsx
    ├── index.css                     # Design tokens, animations, keyframes, utilities
    ├── App.tsx                       # Providers, shell, lazy workspaces, error boundaries
    ├── types/
    │   └── lifeos.ts                 # Strict TypeScript schema (zero `any`)
    ├── lib/
    │   ├── supabase.ts               # Safe Supabase client (graceful null fallback)
    │   ├── defaults.ts               # Clean-slate state + optional Sample Template generator
    │   ├── migration.ts              # Migrates nap_lifeos_v1 & nap_life_os_v2 -> v2 schema
    │   ├── nlp.ts                    # Smart NLP parser for Brain Dump & Plan quick-add
    │   ├── analytics.ts              # Real-data metric & trend selectors
    │   ├── audio.ts                  # Web Audio API Brown Noise synthesizer
    │   ├── conflicts.ts              # Calendar block overlap/conflict detector
    │   └── utils.ts                  # Safe ID gen, date helpers, CSV/JSON helpers, class merge
    ├── store/
    │   ├── LifeOSContext.tsx         # Central reducer store + instant localStorage persistence
    │   └── SyncContext.tsx           # Supabase Auth, Guest Merge, offline-first debounced sync
    ├── components/
    │   ├── layout/
    │   │   ├── Header.tsx            # Sticky glassmorphic top bar + Sync Status Indicator
    │   │   ├── MobileNav.tsx         # Touch-friendly bottom navigation bar
    │   │   ├── ErrorBoundary.tsx     # Per-workspace React Error Boundary
    │   │   └── Skeleton.tsx          # Sleek dark loading skeletons for lazy views
    │   ├── ui/
    │   │   ├── Modal.tsx             # Accessible modal with focus trap & Esc close
    │   │   ├── ToastContainer.tsx    # Toast notifications
    │   │   ├── SyncBadge.tsx         # Synced / Saving / Offline / Guest pill + Sync Now
    │   │   ├── CommandPalette.tsx    # Ctrl+K fuzzy palette
    │   │   ├── FocusTimer.tsx        # Floating Focus Engine + Zen Mode + Brown Noise
    │   │   └── WaterTracker3D.tsx    # Signature 3D SVG wave/bubble/slosh/particle tracker
    │   ├── auth/
    │   │   ├── OnboardingModal.tsx   # Guest vs Sign In/Create Account + Sample Template option
    │   │   └── MergeDataModal.tsx    # Seamless Guest-to-Account merge confirmation
    │   └── workspaces/
    │       ├── TodayView.tsx         # Bento dashboard (all 15 widgets + Triple Rings)
    │       ├── TasksView.tsx         # 5-View Task Builder (List/Kanban/Matrix/Timeline/Focus)
    │       ├── WeekView.tsx          # Resizable Time-Blocking Planner + Conflict Detection
    │       ├── Year2027View.tsx      # Life Wheel Radar + Goal Cascade + Year in Pixels
    │       ├── MapsView.tsx          # Infinite Pan/Zoom Mind Map
    │       └── MeView.tsx            # Profile, Real-Data Analytics, Account & Data Management
    └── hooks/
        ├── useKeyboardShortcuts.ts
        ├── useOnlineStatus.ts
        └── useFocusTrap.ts
```

---

## 3. Database Schema & Security (`supabase/schema.sql`)

- **`public.profiles`**
  - `id uuid primary key references auth.users(id) on delete cascade`
  - `display_name text not null default 'Explorer'`
  - `avatar_url text`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
- **`public.user_life_os_state`**
  - `user_id uuid primary key references auth.users(id) on delete cascade`
  - `state jsonb not null` (strictly versioned `LifeOSState` document)
  - `schema_version integer not null default 2`
  - `client_updated_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
- **Row-Level Security (RLS):** Enabled on both tables. Strict `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies enforcing `auth.uid() = id` (`profiles`) and `auth.uid() = user_id` (`user_life_os_state`).
- **Triggers:**
  - `set_updated_at()` auto-updates `updated_at` on every `UPDATE`.
  - `handle_new_user()` automatically creates a `public.profiles` row when a user signs up via `auth.users`.
- **Optional RPC:** `delete_my_data()` safely wipes the authenticated user's `user_life_os_state` row without elevated client privileges.

---

## 4. Offline-First Sync & Migration Strategy

1. **Instant Local Write:** Every dispatch updates React state synchronously and persists immediately to `localStorage` (`nap_life_os_v2`) with an updated ISO `meta.updatedAt` timestamp.
2. **Legacy Migration:** On boot, checks `nap_life_os_v2` first, then falls back to `nap_lifeos_v1` (converting v1 shape seamlessly into v2 with full subtasks/tasks array, water log, triple-ring data, and goal cascade defaults).
3. **Clean Slate for Real Users:** New visitors start with clean, honest empty metrics (zero fake streaks or 365-day simulated pixels). Onboarding offers a 1-click **"Load Sample Template"** toggle inside onboarding and inside `Me` settings.
4. **Debounced Cloud Push:** Authenticated online edits debounce for `1200ms` before upserting to `public.user_life_os_state`. Pending edits flush immediately on `visibilitychange` (hidden) and `beforeunload`.
5. **Offline Queueing:** When `!navigator.onLine` or a network error occurs, `syncStatus` switches to `offline` and marks `dirty = true`. When the browser fires `online`, the engine automatically pushes the queued state.
6. **Conflict Resolution:** Last-write-wins using `updatedAt` timestamps on pull, with safe fallback to guest-merge modal when signing into a cloud account from a browser that already holds local Guest edits.
7. **Missing Env Fallback:** If `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` are absent, the app runs seamlessly in Local/Guest Mode with a subtle, non-blocking notice in Account settings.

---

## 5. Verification Plan

1. `npm install`
2. `npx tsc --noEmit` (zero errors)
3. `npm run build` (clean production + PWA bundle)
4. Browser verification across **Desktop (1440px)** and **Mobile (390px)** viewports:
   - Zero console errors, zero broken assets
   - Guest Mode works cleanly without Supabase keys
   - All 6 workspaces render & switch via tabs, mobile bottom nav, `1–6` keys, and `Ctrl+K` palette
   - Water Tracker SVG waves, add/undo/reset, particles, and timestamped logs
   - Task creation, subtasks, Kanban/Matrix drag-and-drop, Week planner resizing & conflict detection
   - Focus timer, Zen Mode, and Web Audio Brown Noise toggle
   - Refresh persistence & JSON export/import integrity

# ARCHITECTURE.md — Not Another Planner (Life OS 2.0)

> Master technical reference grounded strictly in the current codebase of `d:\projects\LIFE OS`. Covers frontend UI & engines, Vercel Node.js ESM serverless functions, Supabase PostgreSQL schema & Row-Level Security (RLS), Razorpay payment/webhook licensing, AI Co-Pilot, PWA offline rules, and extension touchpoints.

---

## 1. System Overview & High-Level Architecture Diagram

**Not Another Planner — Life OS** (`package.json` version `2.0.0`) is a paid-only, offline-first personal productivity web application and installable Android/Desktop Progressive Web App (PWA) deployed statically + serverlessly on Vercel.

- **Deployment Model:** Vite SPA (`dist/`) + Vercel Node.js ESM serverless functions (`/api/*`), backed by Supabase (PostgreSQL + Auth + RLS), Razorpay (one-time INR checkout + webhook verification), Google Gemini REST API (`ai-copilot`), and optional Meta Ads Pixel telemetry.
- **Commercial Gate:** Logged-out visitors on `/` render `SalesLanding`; logged-in users without an active row in `public.paid_licenses` remain locked on `PaywallGate`; authenticated licensed users unlock the 8 lazy-loaded Life OS workspaces. Public Razorpay KYC routes (`/pricing`, `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`, `/shipping-policy`) stay accessible without authentication.
- **Android PWA Readiness:** Configured via `vite-plugin-pwa` with `standalone` display mode, separate `any` + `maskable` icons, Android `popstate` hardware/gesture Back-button modal dismissal, `NetworkOnly` Workbox exclusions for `/api/*` and `*.supabase.co/*`, and TWA Digital Asset Links (`public/.well-known/assetlinks.json`).

```mermaid
flowchart TD
    User["User Browser / Android PWA (React + Vite + Tailwind + Framer Motion)"]
    LocalStorage["localStorage (nap_life_os_v2, nap_lifeos_sound_muted)"]
    VercelStatic["Vercel Static CDN (dist/index.html, SW PWA shell, /.well-known/*)"]
    VercelAPI["Vercel Node.js ESM Functions (/api/*.ts -> *.js)"]
    SupabaseAuth["Supabase Auth (Google OAuth, Email/Password, Magic Link, Recovery)"]
    SupabaseDB["Supabase PostgreSQL + RLS (profiles, paid_licenses, user_life_os_state)"]
    Razorpay["Razorpay (Orders API, Checkout Modal, Webhooks)"]
    Gemini["Google Gemini REST API (generativelanguage.googleapis.com)"]
    MetaPixel["Meta Ads Pixel (connect.facebook.net/en_US/fbevents.js)"]

    User <-->|"0ms local persistence"| LocalStorage
    User -->|"Static routes & assets"| VercelStatic
    User -->|"Auth & license check"| SupabaseAuth
    User <-->|"Debounced 1200ms state sync + RLS"| SupabaseDB
    User -->|"PageView / ViewContent / InitiateCheckout / Purchase"| MetaPixel

    User -->|"POST /api/create-order"| VercelAPI
    User -->|"Razorpay Checkout Modal"| Razorpay
    User -->|"POST /api/verify-payment (HMAC SHA-256)"| VercelAPI
    User -->|"POST /api/redeem-license /register-session /ai-copilot (Bearer JWT)"| VercelAPI

    Razorpay -->|"POST /api/razorpay-webhook (x-razorpay-signature)"| VercelAPI
    VercelAPI -->|"HTTPS Basic Auth Orders API"| Razorpay
    VercelAPI -->|"service_role upsert paid_licenses & Auth lookup"| SupabaseDB
    VercelAPI -->|"JSON Schema Structured Output"| Gemini
```

---

## 2. Complete Tech Stack & External Services Inventory

### Production & Development Dependencies (`package.json`)

| Package | Version | Category | Where & Why Used |
| --- | --- | --- | --- |
| `react` | `^18.3.1` | Runtime UI | Core UI library across `src/` |
| `react-dom` | `^18.3.1` | Runtime UI | Browser DOM mounting in `src/main.tsx` |
| `framer-motion` | `^15.0.3` | Motion / Physics | `useScroll`, `useSpring`, `AnimatePresence`, layout springs in `SalesLanding.tsx`, `LifeIsland.tsx`, `QuickCapturePill.tsx`, `RollingNumber.tsx`, `TactileCheckbox.tsx`, `Header.tsx`, `TodayView.tsx`, `TasksView.tsx`, `App.tsx` |
| `lucide-react` | `^0.475.0` | Iconography | Uniform `1.5px`-stroke vector icons across all UI chrome and workspaces (replaces emojis) |
| `@supabase/supabase-js` | `^2.49.1` | Auth & Database SDK | Browser client in `src/lib/supabase.ts` and server admin client (`service_role`) in `api/_lib/supabaseAdmin.ts` |
| `@dnd-kit/core` | `^6.3.1` | Drag & Drop | Touch + Pointer sensors (`PointerSensor`, `TouchSensor`) for mobile/desktop drag-and-drop in `TodayView.tsx` and `TasksView.tsx` |
| `@dnd-kit/sortable` | `^10.0.0` | Sortable Lists | Drag-reorderable Top 3 priorities (`SortableContext`, `useSortable`) in `TodayView.tsx` |
| `@dnd-kit/utilities` | `^3.2.2` | DnD Helpers | CSS transform utility (`CSS.Transform.toString`) in `TodayView.tsx` and `TasksView.tsx` |
| `vite` | `^6.1.0` | Build Tool | Dev server (`npm run dev`), production bundler (`npm run build`), preview server |
| `@vitejs/plugin-react` | `^4.3.4` | Vite Plugin | Fast Refresh & JSX transform in `vite.config.ts` |
| `vite-plugin-pwa` | `^0.21.1` | PWA Generator | Generates `dist/manifest.webmanifest` and Workbox service worker (`dist/sw.js`) in `vite.config.ts` |
| `typescript` | `^5.7.3` | Typechecker | Strict TS checks via `tsconfig.json` (`src/`) and `tsconfig.api.json` (`api/`) |
| `tailwindcss` | `^3.4.17` | Styling | Utility CSS + theme customization via `tailwind.config.ts` and `src/index.css` |
| `autoprefixer` | `^10.4.20` | PostCSS | Vendor prefixing during build (`postcss.config.js`) |
| `postcss` | `^8.5.3` | CSS Pipeline | Tailwind & Autoprefixer runner (`postcss.config.js`) |
| `@types/react` | `^18.3.18` | Type Defs | React 18 TypeScript definitions |
| `@types/react-dom` | `^18.3.5` | Type Defs | ReactDOM TypeScript definitions |

### External Platforms & Services

| Service | Ownership & Responsibilities |
| --- | --- |
| **Vercel** | Static frontend hosting (`dist/`), SPA fallback rewrites excluding `/api/*` & `/.well-known/*`, security response headers (`vercel.json`), and Node.js ESM execution of `api/*.ts` serverless endpoints |
| **Supabase** | PostgreSQL persistence (`user_life_os_state`, `paid_licenses`, `profiles`), Row-Level Security enforcement via `has_active_license()`, Auth JWT issuance, and database triggers (`handle_new_user`, `set_updated_at`, email lowercasing) |
| **Google Auth Platform** | OAuth 2.0 consent & redirect provider integrated into Supabase Auth for `"Continue with Google"` sign-in |
| **Razorpay** | INR Order creation (`api/create-order.ts`), hosted UPI/GPay/PhonePe/Card/Netbanking modal (`src/lib/razorpay.ts`), HMAC signature verification (`api/verify-payment.ts`), and asynchronous payment/refund webhooks (`api/razorpay-webhook.ts`) |
| **Google Gemini API** | `generativelanguage.googleapis.com` Structured Outputs JSON endpoint powering Daily Co-Pilot auto-sorting & Natural-Language-to-Blueprint conversion (`api/ai-copilot.ts`, default `gemini-3.8-flash`) |
| **Meta Pixel** | Optional client conversion telemetry (`PageView`, `ViewContent`, `InitiateCheckout`, and deduplicated `Purchase` via `eventID: razorpay_order_id`) loaded lazily from `fbevents.js` in `src/lib/metaPixel.ts` |

---

## 3. Complete Repository File Tree

```text
.
├── .env                               # Local environment secrets/vars (gitignored)
├── .gitignore                         # Ignores node_modules, dist, .env*, logs, OS files
├── DEPLOYMENT.md                      # Step-by-step Supabase, Vercel, Razorpay, Meta Pixel, Gemini guide
├── IMPLEMENTATION_PLAN.md             # Original Phase 1 migration & feature parity blueprint
├── index.html                         # HTML shell, Google Fonts (Inter + JetBrains Mono), PWA/OG meta
├── netlify.toml                       # Optional Netlify SPA fallback + security headers config
├── not_another_planner_life_os.html   # Legacy single-file prototype preserved for reference
├── package.json                       # ESM project ("type": "module"), scripts, deps
├── package-lock.json                  # Exact dependency lockfile
├── postcss.config.js                  # Tailwind + Autoprefixer PostCSS plugin config
├── skills-lock.json                   # Workspace AI skill lockfile (UI craft tools)
├── tailwind.config.ts                 # Dark mode, Inter/JetBrains Mono fonts, Obsidian CSS var colors
├── tsconfig.api.json                  # Strict NodeNext TS config for api/**/*.ts (.js extension check)
├── tsconfig.json                      # Bundler-mode strict TS config for src/
├── vercel.json                        # SPA rewrite excluding /api/* and /.well-known/* + security headers
├── vite.config.ts                     # Vite + VitePWA manifest, icon precache, NetworkOnly rules
│
├── api/                               # Vercel Node.js ESM Serverless Functions
│   ├── ai-copilot.ts                  # Authenticated + licensed Gemini Daily Co-Pilot & Full Blueprint endpoint
│   ├── create-order.ts                # Creates Razorpay INR order using server-enforced LIFEOS_PRICE_PAISE
│   ├── razorpay-webhook.ts            # Raw-body webhook verifier handling payments & refunds -> paid_licenses
│   ├── redeem-license.ts              # Atomically claims one-time LIFEOS-XXXX-XXXX license keys
│   ├── register-session.ts            # Tracks/validates max concurrent device sessions on paid_licenses
│   ├── verify-payment.ts              # Verifies Razorpay HMAC-SHA256 & unlocks paid_licenses immediately
│   └── _lib/                          # Shared internal server modules (strict .js imports only)
│       ├── blueprint.ts               # Self-contained Copilot/Blueprint TS interfaces & normalizeBlueprintObject
│       ├── crypto.ts                  # Web Crypto SubtleCrypto HMAC-SHA256 & constant-time hex comparison
│       └── supabaseAdmin.ts           # Strict env validation, Supabase service_role client & auth user helpers
│
├── public/
│   ├── .well-known/
│   │   └── assetlinks.json            # Android TWA Digital Asset Links verification manifest
│   ├── icons/                         # Standard & maskable Android PWA launcher icons (192px & 512px PNG)
│   ├── favicon.svg                    # App vector favicon
│   ├── hairline-cadence.html          # Standalone Hairline isometric figure reference page
│   ├── pwa-192x192.svg                # Legacy SVG icon asset
│   └── pwa-512x512.svg                # Legacy SVG icon asset
│
├── supabase/
│   ├── paywall_migration.sql          # paid_licenses table, email normalizer trigger, has_active_license(), RLS locks
│   └── schema.sql                     # profiles & user_life_os_state tables, auth user trigger, base RLS policies
│
└── src/
    ├── App.tsx                        # Root AppShell routing (Legal -> Auth -> PaywallGate -> Dashboard)
    ├── index.css                      # Obsidian & Emerald design tokens, scroll rules, spotlight, keyframes
    ├── main.tsx                       # React 18 root mount
    ├── config/
    │   └── business.ts                # Centralized branding, legal name, support email, INR price & paise
    ├── hooks/
    │   ├── useAndroidBackButton.ts    # History pushState / popstate handler for mobile back modal dismissal
    │   ├── useDailyRollover.ts        # Mount, hydration, visibility, focus & 60s midnight rollover watcher
    │   ├── useFocusTrap.ts            # Accessible Tab/Shift+Tab trapping & Escape handling without stealing keystrokes
    │   ├── useKeyboardShortcuts.ts    # Global Ctrl+K, Ctrl+J, and input-guarded 1–6 workspace shortcuts
    │   ├── useOnlineStatus.ts         # navigator.onLine event listener hook
    │   └── usePWAInstall.ts           # Captures beforeinstallprompt + banner dismissal persistence
    ├── lib/
    │   ├── analytics.ts               # Real-data ring scores, category split, hydration 7d, weekly review, audit prompt
    │   ├── audio.ts                   # Web Audio API looping brown noise generator (380Hz lowpass)
    │   ├── conflicts.ts               # Same-day CalendarBlock time-overlap conflict detector
    │   ├── defaults.ts                # Clean-slate & sample LifeOSState generators, STORAGE_KEY, SCHEMA_VERSION
    │   ├── metaPixel.ts               # Lazy Facebook Pixel script loader & PageView/ViewContent/Checkout/Purchase events
    │   ├── migration.ts               # V1/V2 localStorage & state schema normalizer preserving lastActiveDate
    │   ├── nlp.ts                     # Deterministic Brain Dump parser, single plan parser & Quick Capture token parser
    │   ├── razorpay.ts                # Dynamic checkout.js loader, order init, UPI-first modal, verification caller
    │   ├── supabase.ts                # Client Supabase SDK instance (null if Vite env vars absent)
    │   └── utils.ts                   # ID generator, local YYYY-MM-DD formatter, hour labels, cn, clamp, date diff
    ├── pages/
    │   └── LegalPages.tsx             # 7 public Razorpay KYC policy routes (/pricing, /about, /contact, etc.)
    ├── store/
    │   ├── LifeOSContext.tsx          # Centralized useReducer store, localStorage save, UI/toast/Island triggers
    │   └── SyncContext.tsx            # Supabase Auth/License gate, 1200ms debounced sync, merge modal & device guard
    ├── types/
    │   ├── blueprint.ts               # Client LifeOSBlueprintV1 schema, normalizer & marker/fence/comma-repair parser
    │   ├── copilot.ts                 # Daily AI Co-Pilot context, structured response & alternative schemas
    │   └── lifeos.ts                  # Complete TypeScript state model, domain types & category styles
    ├── utils/
    │   ├── dailyRollover.ts           # Deterministic local-date rollover, snapshot archiver & weekly auto-fill
    │   ├── masterPrompt.ts            # Guided Interview & Quick Brain-Dump external AI Master Prompt generator
    │   ├── progressionEngine.ts       # Idempotent xpLedger, Skill leveling, 21d Habit Strength, Goal/Project/Pillar math
    │   └── soundEffects.ts            # Web Audio UI micro-sound synthesizer + Android haptic vibration controller
    └── components/
        ├── AICopilot.tsx              # Slide-over drawer housing Daily Co-Pilot chat/voice & Year Blueprint tabs
        ├── AICoreOrb.tsx              # SVG reactive AI status orb (idle, listening wave, thinking scan, ready)
        ├── BlueprintImporter.tsx      # 3-step BYO-AI Master Prompt -> JSON/AI Parse -> Sectioned Blueprint Preview/Apply
        ├── ChaosVsClaritySlider.tsx   # Pointer + keyboard draggable before/after chaos-vs-clarity slider
        ├── HairlineCadence.tsx        # Self-contained React Hairline isometric cadence figure (not mounted in routes)
        ├── LifeIsland.tsx             # Morphing top Dynamic Island pill (idle telemetry, water, AI, focus, toasts)
        ├── PaywallGate.tsx            # Unlicensed user gate with Razorpay checkout, license key redemption & switch account
        ├── ReactiveDotBackground.tsx  # HiDPI pointer-tracking dot-matrix canvas (landing & calm app variants)
        ├── RollingNumber.tsx          # Tabular monospace mechanical digit odometer component
        ├── SalesLanding.tsx           # Full mobile-first dark conversion landing page & live sandbox previews
        ├── SpotlightCard.tsx          # Zero-rerender CSS-variable emerald pointer spotlight + optional 3D micro-tilt
        ├── WaterVessel.tsx            # Animated 3D SVG water glass + tilting carafe pour stream, splash & 100% burst
        ├── auth/
        │   ├── MergeDataModal.tsx     # Local-vs-Saved state conflict resolver dialog
        │   ├── OnboardingModal.tsx    # Sign In / Sign Up / Magic Link / Forgot Password / Google OAuth modal
        │   └── PasswordRecoveryModal.tsx # Recovery-link new password dialog triggered on passwordRecoveryOpen
        ├── layout/
        │   ├── ErrorBoundary.tsx      # Per-workspace React error isolation boundary with reset trigger
        │   ├── Header.tsx             # Sticky bar with scroll hairline, mini rings, LifeIsland, Co-Pilot, SyncBadge
        │   ├── MobileNav.tsx          # < 768px 5-tab bottom bar, More sheet & floating + quick-action FAB
        │   ├── SidebarRail.tsx        # >= 1024px collapsible workspace rail grouping Daily & Architecture views
        │   └── Skeleton.tsx           # Dark shimmer skeleton shown during React.lazy Suspense loads
        ├── ui/
        │   ├── CommandPalette.tsx     # Ctrl+K searchable actions, workspaces, tasks, mind-map nodes & quick create
        │   ├── FocusTimer.tsx         # Floating focus widget & fullscreen Zen Focus Room with brown noise & tomorrow capture
        │   ├── Modal.tsx              # Reusable accessible bottom-sheet/dialog wrapper with focus trap & back handling
        │   ├── QuickCapturePill.tsx   # Morphing floating + pill with live NLP token badges (#cat, !pri, date, time, dur)
        │   ├── SyncBadge.tsx          # Live save status indicator pill (Saved, Saving..., Offline, Retry Save)
        │   ├── TactileCheckbox.tsx    # Spring SVG checkmark with emerald particle spark burst & audio feedback
        │   ├── ToastContainer.tsx     # Bottom-center toast stack with optional Undo action buttons
        │   └── WaterTracker3D.tsx     # Hydration dashboard module combining WaterVessel, +/-/Undo controls & logs
        └── workspaces/
            ├── AnalyticsView.tsx      # Weekly Performance Review, KPIs, 7d Hydration Trend, Rollover Detector, Skill Ledger
            ├── FocusView.tsx          # Dedicated workspace view for Focus Room timer, subtasks, playlist & time accuracy
            ├── MapsView.tsx           # Infinite pan/pinch-zoom/wheel-zoom Mind Map SVG + node cards
            ├── MeView.tsx             # Profile/Target editors, password update, PWA install, sample/export/import, diagnostics
            ├── TasksView.tsx          # 6-view Task Builder (List, Kanban, Eisenhower, DRIP, Calendar, Focus Queue) + WIP guardrail
            ├── TodayView.tsx          # 3-Stage Daily Rhythm (Morning Startup, Command Center Bento, Evening Shutdown)
            ├── WeekView.tsx           # 6am–10pm weekly/mobile-day time-blocker with conflict detection, DnD & resize
            └── Year2027View.tsx       # 7-axis Life Wheel Radar, Quarterly Cascade, 2027 Goals Velocity, Skill Tree & 365-day Pixels
```

---

## 4. Frontend Architecture & Complete Component Registry

### A. App Shell, Routing & Access Guards

| Component Name | File Path | Role / What It Does | Key Props / State | Used Inside |
| --- | --- | --- | --- | --- |
| `App` / `AppShell` | `src/App.tsx` | Wraps providers (`LifeOSProvider`, `SyncProvider`) and gates rendering across Public Legal -> Loading -> SalesLanding -> PaywallGate -> Active Dashboard | `pathname`, `timerLabel`, `timerRunning`, `sidebarCollapsed`, lazy workspaces | `src/main.tsx` |
| `Header` | `src/components/layout/Header.tsx` | Top sticky bar with scroll progress hairline, view crumb, scroll-triggered mini rings, `LifeIsland`, AI Co-Pilot (`Ctrl+J`), `Ctrl+K`, `SyncBadge`, Focus Timer toggle | Props: `{ timerLabel, timerRunning }`; State: `scrolled` | `App.tsx` |
| `SidebarRail` | `src/components/layout/SidebarRail.tsx` | Desktop collapsible navigation rail grouping **Daily Execution** (`Today`, `Focus Room`, `Tasks`, `Week`) and **Long-Term Architecture** (`2027 Vision`, `Mind Maps`, `Analytics`, `System / Me`) | Props: `{ collapsed, onToggleCollapse }` | `App.tsx` |
| `MobileNav` | `src/components/layout/MobileNav.tsx` | Mobile (`< md`) 5-button bottom nav (`Today`, `Tasks`, `Week`, `2027`, `More`), floating `+` action FAB, More bottom-sheet, Quick Task modal | State: `moreOpen`, `fabOpen`, `quickTaskOpen`, `quickTitle` | `App.tsx` |
| `ErrorBoundary` | `src/components/layout/ErrorBoundary.tsx` | React class error boundary isolating crashes per workspace so an error in one tab cannot bring down the whole shell | Props: `{ workspaceName, children }`; State: `{ hasError, errorMessage }` | `App.tsx` |
| `WorkspaceSkeleton` | `src/components/layout/Skeleton.tsx` | Shimmer dark skeleton grid displayed while lazy workspace chunks resolve | Stateless (`aria-busy="true"`) | `App.tsx` (`Suspense`) |
| `OnboardingModal` | `src/components/auth/OnboardingModal.tsx` | Email/Password Sign In & Sign Up, Magic Link OTP, Password Reset, and Google OAuth modal | Props: `{ open, onClose }`; State: `mode`, `displayName`, `email`, `password`, `busy`, `feedback` | `App.tsx` |
| `PasswordRecoveryModal` | `src/components/auth/PasswordRecoveryModal.tsx` | Allows users arriving with Supabase `type=recovery` link to set a new password directly | Controlled by `passwordRecoveryOpen`; State: `newPassword`, `confirmPassword`, `busy`, `errorMsg`, `saved` | `App.tsx` |
| `MergeDataModal` | `src/components/auth/MergeDataModal.tsx` | Resolves local-vs-account data divergence when `pendingMerge` is set after sign-in (`merge`, `use_cloud`, `use_local`) | Reads `pendingMerge`, `resolveMerge` from `useSync()` | `App.tsx` |
| `PaywallGate` | `src/components/PaywallGate.tsx` | Hard barrier for signed-in users lacking an `active` `paid_licenses` row; offers Razorpay purchase, `LIFEOS-XXXX-XXXX` key redemption, manual refresh, sign out | State: `paying`, `refreshing`, `licenseKey`, `redeeming`, `errorMsg` | `App.tsx` |

### B. Interactive & Tactile UI Primitives

| Component Name | File Path | Role / What It Does | Key Props / State | Used Inside |
| --- | --- | --- | --- | --- |
| `ReactiveDotBackground` | `src/components/ReactiveDotBackground.tsx` | Fixed HiDPI `<canvas>` (`pointer-events-none`) rendering interactive 28px dot matrix with pointer inertia, emerald halo/displacement, and click ripple rings; idles cleanly when static | Props: `{ variant?: 'landing' | 'app' }` | `App.tsx`, `SalesLanding.tsx`, `LegalPages.tsx`, `PaywallGate.tsx` |
| `LifeIsland` | `src/components/LifeIsland.tsx` | Morphing top pill prioritizing active Water pour -> AI Listening/Thinking -> Toast/Undo -> Focus Timer -> Idle pulse dot & clock, with click-to-expand quick-control popover | State: `clock`, `expanded`, `muted` | `Header.tsx` |
| `WaterVessel` | `src/components/WaterVessel.tsx` | Interactive SVG tapered glass vessel with dual sine waves, rising bubbles, animated tilting carafe pour stream, splash droplets/ring, and 100% hydration goal burst | Props: `{ current, goal, mlPerGlass?, compact?, pourTrigger }`; State: `pouring`, `impactKey`, `sloshKey`, `goalRingKey`, `showGoalBurst` | `WaterTracker3D.tsx`, `SalesLanding.tsx` |
| `WaterTracker3D` | `src/components/ui/WaterTracker3D.tsx` | Hydration card wrapping `WaterVessel`, streak counter, ml `RollingNumber`, `-1` / `+ml` / Undo / History log drawer controls | State: `pourNonce`, `showHistory` | `TodayView.tsx` |
| `SpotlightCard` | `src/components/SpotlightCard.tsx` | Pointer-tracking interior sheen & 1px masked emerald border highlight via direct DOM CSS variables (zero React re-renders), optional subtle 3D tilt | Props: `{ liftOnHover?, tilt?, spotlightColor?, borderGlowColor?, className? }` | `SalesLanding.tsx`, `TodayView.tsx`, `AnalyticsView.tsx` |
| `RollingNumber` | `src/components/RollingNumber.tsx` | Odometer-style spring vertical digit roller (`JetBrains Mono tabular-nums`) | Props: `{ value, format?, className? }` | `LifeIsland.tsx`, `WaterVessel.tsx`, `WaterTracker3D.tsx`, `FocusTimer.tsx`, `SalesLanding.tsx`, `TodayView.tsx`, `FocusView.tsx`, `Year2027View.tsx`, `AnalyticsView.tsx` |
| `AICoreOrb` | `src/components/AICoreOrb.tsx` | Reactive SVG core orb showing `idle`, pulsing `listening` wave rings, scanning `thinking` arc, and `ready` badge | Props: `{ status, speechPulse?, size? }`; State: `pointerOffset`, `stepIdx` | `AICopilot.tsx` |
| `ChaosVsClaritySlider` | `src/components/ChaosVsClaritySlider.tsx` | Interactive horizontal drag/keyboard comparison slider revealing "Scattered 6-App Chaos" vs "Obsidian Command Center" | State: `splitPct` (`8..92`), `dragging` | `SalesLanding.tsx` |
| `HairlineCadence` | `src/components/HairlineCadence.tsx` | Self-contained React isometric `7x3` cadence visualization on Hairline geometry/spring physics *(currently standalone/unmounted across routes)* | State: `radiusFactor`, `readout`, `frameTick` | Standalone reference module |
| `TactileCheckbox` | `src/components/ui/TactileCheckbox.tsx` | Spring animated SVG checkmark (`pathLength`) with particle sparks, audio chime & haptic pulse | Props: `{ checked, onToggle, ariaLabel, variant?, size? }` | `TodayView.tsx`, `TasksView.tsx`, `FocusView.tsx`, `SalesLanding.tsx` |
| `CommandPalette` | `src/components/ui/CommandPalette.tsx` | `Ctrl+K` modal indexing workspaces, global actions, tasks (focus launch), mind-map nodes, and quick task capture | State: `query`, `activeIndex` (`useFocusTrap`, `useAndroidBackButton`) | `App.tsx` |
| `FocusTimer` | `src/components/ui/FocusTimer.tsx` | Floating Pomodoro timer widget + fullscreen Zen Focus Room with `brownNoise` toggle, progress ring, session logging & "Capture for tomorrow" | Props: `{ onTimerUpdate }`; State: `totalSec`, `remainingSec`, `running`, `zenMode`, `noiseEnabled`, `noiseVolume` | `App.tsx` |
| `Modal` | `src/components/ui/Modal.tsx` | Accessible dialog / mobile bottom sheet (`max-h-[90dvh]`) with backdrop close, focus trap, and Android Back dismissal | Props: `{ open, onClose, title, subtitle?, maxWidthClass?, children }` | `MobileNav.tsx`, `MergeDataModal.tsx`, `OnboardingModal.tsx`, `PasswordRecoveryModal.tsx`, `MapsView.tsx`, `MeView.tsx`, `TasksView.tsx`, `WeekView.tsx` |
| `QuickCapturePill` | `src/components/ui/QuickCapturePill.tsx` | Floating bottom-right `+` trigger that morphs (`layoutId="nap-quick-capture"`) into an NLP input highlighting live `#cat`, `!priority`, date, time & duration chips | State: `open`, `text` | `App.tsx` |
| `SyncBadge` | `src/components/ui/SyncBadge.tsx` | Top-bar save-state badge (`Saved`, `Saving...`, `Offline — Saved on Device`, `Retry Save`) triggering manual `syncNow()` | Reads `useSync()` | `Header.tsx` |
| `ToastContainer` | `src/components/ui/ToastContainer.tsx` | Bottom-center `aria-live="polite"` toast notifications with optional Undo/action buttons | Reads `toasts`, `dismissToast` from `useLifeOS()` | `App.tsx` |

### C. Authenticated Workspaces & AI Co-Pilot

| Component Name | File Path | Role / What It Does | Key Props / State | Used Inside |
| --- | --- | --- | --- | --- |
| `TodayView` | `src/components/workspaces/TodayView.tsx` | 3-Stage Daily Rhythm (`Morning Startup`, `Command Center` Bento, `Evening Shutdown`): Activity Rings, `WaterTracker3D`, drag-sortable Top 3 (`@dnd-kit`), Today Plan, NLP Brain Dump, Goal/Skill-linked Habits (`behaviorStrength%`, `"Never miss twice"`), Sleep, Move, Reading, Mood/Energy Check-in, Streaks, One Line a Day, Open Loop shutdown & Tomorrow Top 3 lock | State: `brainDump`, inputs, habit link drawer (`habitFreq`, `habitGoalId`, `habitSkillId`, `habitIdentity`), shutdown scores/drafts | `App.tsx` (`activeView === 'today'`) |
| `FocusView` | `src/components/workspaces/FocusView.tsx` | Dedicated fullscreen-style Focus Room workspace: open task selector, live countdown gauge, estimated-vs-actual Time Accuracy %, subtask checklist, Web Audio brown noise, custom focus playlist link, 1-tap "Capture for Tomorrow" | State: `selectedTaskId`, `customTitle`, `totalSec`, `remainingSec`, `running`, `noiseEnabled`, `noiseVolume`, `captureText`, `playlistInput` | `App.tsx` (`activeView === 'focus'`) |
| `TasksView` | `src/components/workspaces/TasksView.tsx` | 6-view Task Builder (`List`, `Kanban`, `Eisenhower`, `DRIP Matrix`, `Calendar`, `Focus Queue`), touch/pointer DnD, swipe Complete/Tomorrow gestures, 3-Active-Projects WIP indicator + live project %, Goal/Skill/Recurrence modal fields & `"From Yesterday"` tags | State: `mode`, `search`, `catFilter`, `modalOpen`, `editing`, modal fields (`fRecurrence`, `fGoalId`, `fSkillId`, etc.) | `App.tsx` (`activeView === 'tasks'`) |
| `WeekView` | `src/components/workspaces/WeekView.tsx` | `6am–10pm` weekly time-blocking grid (auto Day View on `< 768px` with touch swipe), HTML5 DnD + pointer vertical resizing (`0.5h` steps), `detectBlockConflicts` overlap amber alerts, unscheduled task sidebar | State: `viewLayout`, `activeDay`, `dragOverSlot`, `modalOpen`, `editId`, block form state | `App.tsx` (`activeView === 'week'`) |
| `Year2027View` | `src/components/workspaces/Year2027View.tsx` | 7-axis Life Wheel Radar SVG + sliders (with 7d pillar momentum %), Theme/North Star, Q1–Q4 cascade milestones/actions, **2027 Goals & Live Velocity**, **Skill Tree & Habit Behavior**, and interactive 365-day **Year in Pixels** enriched from `dailyLogs` | State: `newGoal*`, `newSkill*`, `newQuarterText`, `newActionText`, `expandedItem`, `hoveredPixelIdx` | `App.tsx` (`activeView === 'year2027'`) |
| `MapsView` | `src/components/workspaces/MapsView.tsx` | Infinite pan, mouse-wheel zoom (`0.4–2.2` scoped to canvas ref), and 2-finger pinch-zoom SVG Mind Map with Bezier curves, draggable child offsets, breadcrumb focus drill-down & mobile zoom bar | State: `hoveredChildId`, `size`, `panState`, `dragNode`, `modalMode`, `targetNodeId`, `nodeLabel` | `App.tsx` (`activeView === 'maps'`) |
| `AnalyticsView` | `src/components/workspaces/AnalyticsView.tsx` | Strict real-data **Weekly Performance Review**: Habit Consistency, Execution Score, Emotional Wave, Time Accuracy, Charging vs Draining split, Category hours, **Chronic Rollover Detector**, **7-Day Hydration Trend**, **Skill Tree & System Ledger**, and AI Weekly Audit export | State: `copiedPrompt`; Computed: `getWeeklyPerformanceReview`, `get7DayHydrationSeries` | `App.tsx` (`activeView === 'analytics'`) |
| `MeView` | `src/components/workspaces/MeView.tsx` | Profile display name & daily target editors, account status + password change form, PWA Install button, Load Sample Template, JSON Backup Export/Import, Reset Clean, Delete All Account Data, and collapsible **System Diagnostics & Rollover Test** | State: `resetOpen`, `deleteOpen`, `diagnosticsOpen`, `newPassword`, `updatingPass` | `App.tsx` (`activeView === 'me'`) |
| `AICopilot` | `src/components/AICopilot.tsx` | Slide-over drawer hosting **Daily Co-Pilot** (voice microphone `SpeechRecognition`, multi-turn Gemini chat, overload/sleep warning, Original vs AI Balanced plan switcher, selectable checkboxes, Undo snapshot) and **Architect Year & Week** (`BlueprintImporter`) | State: `input`, `loading`, `listening`, `speechPulse`, `turns`, `planTab`, selection maps | `App.tsx` |
| `BlueprintImporter` | `src/components/BlueprintImporter.tsx` | 3-step Whole-Year system builder: (1) Guided/Quick Master Prompt generator (`masterPrompt.ts`), (2) Zero-cost client JSON parser (`parseLifeOSBlueprint`) or Gemini `mode: 'full_blueprint'` fallback, (3) 6-tab visual preview, selective modules, Merge vs Fresh Rebuild & Undo toast | State: `promptMode`, `pasteInput`, `busyAi`, `parseSource`, `blueprint`, `previewTab`, `rebuildMode`, `sections`, `burstKey` | `AICopilot.tsx` |

### D. Public Sales Landing, Config & Legal Pages

| Component / Module | File Path | Role / What It Does | Key Props / State | Used Inside |
| --- | --- | --- | --- | --- |
| `SalesLanding` | `src/components/SalesLanding.tsx` | Conversion landing page: scroll-perspective interactive 4-tab hero preview (`WaterVessel`, 3-Stage Rhythm, DRIP, 2027 Radar), Kinetic Manifesto, 4 count-up metric cards, 6 agitation cards + `ChaosVsClaritySlider`, 6 outcome cards, scroll-filling 4 Cascading Loops spine, 6 dotted-leader Proven Systems cards, Lifetime Razorpay Checkout card (`#pricing`), FAQ accordion, sticky mobile CTA bar, and KYC footer | State: interactive preview sandbox states, `email`, `paying`, `checkoutError`, `paidSuccessEmail`, `openFaq`, `showStickyMobileCta` | `App.tsx` |
| `LegalPages` | `src/pages/LegalPages.tsx` | Public unauthenticated compliance & checkout policy pages (`/pricing`, `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`, `/shipping-policy`), plus SPA helper `navigateTo()` | Props: `{ path: LegalPath, onBuyClick?: () => void }` | `App.tsx` |
| `BUSINESS_CONFIG` | `src/config/business.ts` | Single source of truth for `brandName`, `legalName`, `supportEmail`, `operationalAddress`, `priceInr`, `originalPriceInr`, `pricePaise`, and `currency` | Reads `VITE_DISPLAY_PRICE_INR` & `VITE_ORIGINAL_PRICE_INR` | `SalesLanding.tsx`, `PaywallGate.tsx`, `LegalPages.tsx`, `razorpay.ts` |

### E. Custom Hooks Inventory (`src/hooks/`)

- `useDailyRollover(enabled)`: Monitors `state.lastActiveDate` vs local `getLocalDateKey()` on mount, state hydration, `visibilitychange`, `window` focus, and 60s `setInterval`; triggers `RUN_ROLLOVER` cleanly when crossing midnight or reopening days later.
- `useFocusTrap(containerRef, active, onClose)`: Traps `Tab`/`Shift+Tab` inside dialogs/drawers, prefers focusing the first form input rather than close buttons, never calls `.focus()` on typing keys, and triggers `onClose` on `Escape`.
- `useKeyboardShortcuts({ onSwitchView, onToggleCommandPalette, onToggleCopilot, disabled })`: Binds `Ctrl/Cmd+K` and `Ctrl/Cmd+J` globally and `1–6` view navigation when focus is not inside form inputs or modals.
- `useAndroidBackButton(open, onClose)`: Appends a synthetic history entry while modals/drawers are open so Android gesture/hardware Back closes the overlay rather than exiting the PWA.
- `usePWAInstall()`: Captures `beforeinstallprompt` / `appinstalled` and remembers `"nap_pwa_banner_dismissed"`.
- `useOnlineStatus()`: Reactive `navigator.onLine` listener consumed by `SyncContext.tsx`.

---

## 5. Core Application Engines & State Architecture

### A. Root State Shape (`src/types/lifeos.ts` — `LifeOSState`)

| Slice | Type | Purpose & Key Contents |
| --- | --- | --- |
| `meta` | `LifeOSMeta` | `schemaVersion` (`2`), `updatedAt` (ISO), `onboarded`, `isSampleData`, `lastSyncedAt` |
| `lastActiveDate` | `string` | Canonical local calendar date `YYYY-MM-DD` used by rollover engine |
| `activeView` | `WorkspaceView` | `'today' | 'focus' | 'tasks' | 'week' | 'year2027' | 'maps' | 'analytics' | 'me'` |
| `profile` | `{ name, targets, focusMinutes }` | User display name, daily targets (`water` glasses, `waterMlPerGlass`, `reading` pages, `move` min, `sleep` hrs), cumulative `focusMinutes` |
| `skills` | `SkillItem[]` | Seeded from `DEFAULT_SKILLS` (`Deep Work`, `Fitness & Discipline`, `Execution & Focus`, `Learning & Craft`) or custom skills tracking `level`, `xp`, `xpInLevel`, `targetXpForNextLevel`, `linkedGoalId` |
| `projects` | `ProjectItem[]` | Named projects optionally mapped via `goalId` to compute Goal completion |
| `xpLedger` | `Record<string, XpLedgerEntry>` | Idempotent XP entries keyed by `task:{taskId}:{date}`, `habit:{habitId}:{date}`, and `focus:{sessionId}` |
| `dailyLogs` | `Record<string, DailyLogSnapshot>` | Immutable historical archives keyed by local `YYYY-MM-DD` (`tasksCompleted`, `habitsCompleted`, `waterMl`, `waterGoalMet`, `focusMinutes`, `executionScore`, `emotionalWave`, `sleepHrs`, `moveMin`, `readingPages`, `dailyWin`, `dailySnag`, `oneLineADay`) |
| `taskCompletionHistory` | `TaskCompletionEntry[]` | Rolling up to 400 past completions (preserves XP & counts when recurring tasks reset) |
| `weeklyTemplate` | `Record<string, PlanItem[]>` | Mon–Sun weekday keys (`mon..sun`) imported via Blueprint or templates to auto-populate `today.plan` on rollover |
| `today` | `LifeOSState['today']` | `dateKey`, `top3[3]`, `plan[]`, `water`, `waterHistory[]`, `waterStreak`, `lastWaterGoalDate`, `sleep { days[7], selectedIndex }`, `dailySleepHrs`, `move`, `habits[]`, `reading`, `checkin`, `checkinHistory[]`, `streaks[]`, `journal[]`, `focusHistory[]`, `rhythmStage`, `morningStartupCompleted`, `eveningShutdownCompleted`, `dailyExecutionScore`, `dailyEmotionalWave`, `weeklyIntention`, `morningCheckin`, `shutdownLogs[]`, `tomorrowTop3`, `focusPlaylistUrl` |
| `tasks` | `TaskItem[]` | Full tasks with `status`, `priority`, `quadrant` (Eisenhower), `drip` (`delegate|replace|invest|produce`), `energy` (`charging|draining`), `leverage` (`high_impact|admin`), `rolloverCount`, `lastRolloverDate`, `rolledOverFromDate`, `scheduledDate`, `completedDate`, `recurrence`, `goalId`, `skillId`, `projectId`, `xpValue`, `subtasks[]` |
| `week` | `{ showWeekend, sidebarOpen, blocks[] }` | `CalendarBlock` items (`day: 0..6`, `startHour`, `duration`, `category`, `done`) |
| `year2027` | `LifeOSState['year2027']` | `theme`, `northStar`, 7-axis `wheel`, `lowestAction`, `pixels[365]`, `quarters[]` (Q1–Q4 cascades), `goals[]` (`YearlyGoalItem`) |
| `maps` | `LifeOSState['maps']` | `currentNodeId`, `zoom`, `panX`, `panY`, and tree dictionary `nodes` |

### B. Persistence, Hydration, Sync & Migration (`src/lib/defaults.ts`, `src/lib/migration.ts`, `src/store/LifeOSContext.tsx`, `src/store/SyncContext.tsx`)

1. **Immediate Local Persistence:** On every `LifeOSContext` state update, `saveStateToLocal(state)` writes synchronously to `localStorage` under `STORAGE_KEY = 'nap_life_os_v2'`. Legacy single-file state under `LEGACY_V1_KEY = 'nap_lifeos_v1'` automatically migrates forward via `normalizeToV2()`.
2. **Migration Preservation Rule:** `normalizeToV2()` explicitly preserves stored `lastActiveDate` (instead of overwriting with today's date during deserialization), rebuilds `completedDates[]` from legacy `streak[0..6]` booleans when missing, seeds `DEFAULT_SKILLS`, and runs `reconcileProgression(state, prevDateKey)` so any subsequent overnight `runDailyRollover` accurately snapshots the old day first.
3. **Account Saving (`SyncContext.tsx`):**
   - On sign-in + active license, `pullFromCloud()` queries `user_life_os_state`. If `cloudTime >= localTime`, it runs `normalizeToV2` -> `runDailyRollover(cloudNormalized, getLocalDateKey())` -> dispatches to UI (immediately pushing back if midnight rollover triggered). If un-synced meaningful local edits exist, `pendingMerge` opens `MergeDataModal` (`use_local`, `use_cloud`, or `merge`).
   - Edits debounce `pushToCloud()` by **`1200ms`** while online; offline edits stay queued with `syncStatus = 'offline'` and flush automatically upon `online` event, `visibilitychange` (`hidden`), or `beforeunload`.

### C. Local-Timezone Daily Rollover Engine (`src/utils/dailyRollover.ts`)

1. **Local Date Keys:** `getLocalDateKey(date)` formats `${year}-${month}-${day}` strictly from local clock components (`getFullYear()`, `getMonth() + 1`, `getDate()`). It never uses `toISOString().split('T')[0]`.
2. **Midnight & Multi-Day Rollover (`runDailyRollover(state, targetTodayKey, force)`):**
   - Guards against duplicate execution if `prevDate >= targetTodayKey` unless `force = true` (used by `MeView` diagnostics).
   - **Archives `prevDate`:** Calls `buildDailySnapshot(state, prevDate)` -> stores immutable `dailyLogs[prevDate]` and bumps the corresponding `year2027.pixels[dayOfYearIndex]` intensity level (`1..4`).
   - **Task Transitions:**
     - Recurring tasks (`daily | weekdays | weekends`): Logs prior completion in `taskCompletionHistory` (preserving XP attribution), resets `done = false` and subtasks `done = false`, marks `status = isScheduleDueOnDate(...) ? 'todo' : 'backlog'`, and updates `scheduledDate`.
     - Completed one-off tasks: Remain `done: true` with `completedDate` preserved (`TodayView` filters out `done && (!recurrence || recurrence === 'none') && completedDate < todayKey`).
     - Incomplete tasks due on or before `prevDate` (`scheduledDate <= prevDate`, `dueDate <= prevDate`, or `in_progress`): Increment `rolloverCount += 1` idempotently (only once per `targetTodayKey` via `lastRolloverDate !== targetTodayKey`), set `rolledOverFromDate = prevDate`, and carry `scheduledDate = targetTodayKey`.
   - **Habits:** Re-derives 7-day `streak[]` purely from canonical `completedDates[]` anchored to `targetTodayKey` (guaranteeing `streak[6] === false` on the new day until checked).
   - **Trackers & Schedules:** Resets `today.water = 0`, `waterHistory = []`, updates `waterStreak` (resets on missed goal or `daysElapsed > 1`, increments if met target and not already incremented on `prevDate`), promotes non-empty `tomorrowTop3` slots into `top3` & clears `tomorrowTop3`, auto-populates `today.plan` from matching weekday in `weeklyTemplate[mon..sun]` (or `week.blocks`), resets daily Sleep/Move/Reading/Startup/Shutdown/Check-in flags, and clears `reading.pagesWeek` + `sleep.days` when crossing into a new Mon–Sun week.

### D. Closed-Loop Progression Engine (`src/utils/progressionEngine.ts`)

1. **Idempotent XP & Skill Leveling (`reconcileProgression`):**
   - Rebuilds `xpLedger` cleanly from source-of-truth completions on every progression mutation:
     - Active linked completed tasks + historical recurring completions (`task:{id}:{date}`): `calculateTaskXpEstimate(task)` = `clamp(priorityBonus [6..20] + round(estimateMin / 6) [up to 20], 10, 40)`.
     - Habit completion dates linked to skills (`habit:{id}:{date}`): `+15 XP` per date.
     - Focus Room sessions (`focus:{sessionId}`): `+1 XP` per focused minute (routed to matching task's `skillId` or Deep Work fallback).
   - Unchecking a task/habit removes its ledger key during reconciliation, reversing Skill XP and levels cleanly with **zero double-counting**.
   - **Level Curve (`computeSkillLevelFromXp`):** Advancing out of Level $N$ requires $N \times 100$ XP (capped at Level `99`).
2. **Habit Behavior Strength (`computeHabitMetrics`):**
   - Scans the trailing 21 days `[today-20 .. today]` filtering strictly on scheduled due dates (`daily`, `weekdays`, `weekends`). Recency weighting scales linearly from `1.0` (day -20) to `2.2` (today).
   - Tracks `currentStreak` (consecutive due days ending today, granting grace if today is not yet completed), `bestStreak`, and `neverMissTwice` (`true` when scheduled today, uncompleted today, and missed on the most recent prior due date).
3. **Project, 2027 Goal & Life Wheel Momentum:**
   - `computeProjectProgress(projectKey, state)`: Ratio of completed vs total tasks matching `projectId` or case-insensitive `project` name.
   - `computeGoalProgress(goal, state)`: Combines weighted active signals — linked Tasks/Project tasks (`0.55`), matching Q1–Q4 cascade milestones (`0.35`), and linked Habits' average `behaviorStrength` (`0.25`) — or honors `goal.manualOverridePct` if explicitly set.
   - `computePillarMomentum(state, todayKey)`: Derives 7-day execution percentages (`0..100`) per Life Wheel axis (`Body`, `Work`, `Mind`, `Growth`, `Money`, `Family`, `Love`) from `dailyLogs`, category task completion ratios, habit strengths, skill progress, and linked goals.
   - **Triple Activity Rings (`src/lib/analytics.ts` `calculateTripleRings`):** `pulse = Math.round(tasksRatio * 45 + habitsRatio * 25 + healthRatio * 30)`, where `healthRatio` averages Water, Move, and Reading daily targets.

### E. Audio, Haptics & GPU Motion System

- **Tactile UI Sound Engine (`src/utils/soundEffects.ts`):** Lazy-initializes `AudioContext`, persists mute flag in `localStorage['nap_lifeos_sound_muted']`, synthesizes water pours (`playWaterPour`), two-note chimes (`playTaskComplete`), triads (`playHabitStreak`), throttled 28ms ticks (`playMechanicalTick`), click detents (`playSoftClick`), and chords (`playSuccessChord`), paired with `navigator.vibrate?.(...)` Android haptics.
- **Brown Noise Focus Engine (`src/lib/audio.ts`):** Pre-renders a 3-second seamless mono brown noise buffer routed through a `380 Hz` lowpass filter with gentle gain fading.
- **GPU & Accessibility Motion:** Animations use `transform`, `opacity`, `clip-path`, and SVG `pathLength` via Framer Motion + CSS keyframes; all animations yield to `useReducedMotion()` and `@media (prefers-reduced-motion: reduce)` in `src/index.css`.

---

## 6. Backend API & Vercel Serverless Functions (`/api/*`)

### Endpoint Summary

| Endpoint | Method | Auth / Signature Check | Primary Action | Main Error Codes |
| --- | --- | --- | --- | --- |
| `/api/create-order` | `POST` | None (public checkout); server enforces `LIFEOS_PRICE_PAISE` | Creates Razorpay order with `email` & `product` notes | `400`, `405`, `500`, `502`, `503` |
| `/api/verify-payment` | `POST` | Razorpay HMAC-SHA256 (`orderId\|paymentId` vs `RAZORPAY_KEY_SECRET`) | Links `user_id` if present in `auth.users` & upserts active row in `paid_licenses` | `400`, `405`, `500`, `503` |
| `/api/razorpay-webhook` | `POST` | Raw-body HMAC-SHA256 (`x-razorpay-signature` vs `RAZORPAY_WEBHOOK_SECRET`) | Processes `order.paid`, `payment.captured`, `payment_link.paid` (unlock) & `refund.processed` (revoke) | `400`, `405`, `503` |
| `/api/redeem-license` | `POST` | Supabase Bearer JWT (`getAuthenticatedUser`) | Validates `LIFEOS-XXXX-XXXX` key & atomically binds `user_id` + lowercased `email` | `400`, `401`, `403`, `404`, `405`, `409`, `503` |
| `/api/register-session` | `POST` | Supabase Bearer JWT + active row in `paid_licenses` | Enforces `MAX_CONCURRENT_DEVICES` (default `2`) in JSON array `active_session_id` | `400`, `401`, `403`, `405`, `503` |
| `/api/ai-copilot` | `POST` | Supabase Bearer JWT + `paid_licenses` + 20 req/min rate limit + `DAILY_AI_LIMIT` | Proxies structured JSON prompts (`daily` or `full_blueprint`) to Google Gemini API | `400`, `401`, `403`, `405`, `429`, `500`, `502`, `503` |

### Shared Internal Helpers (`api/_lib/`)

- `api/_lib/supabaseAdmin.ts`: Exports `getSupabaseAdmin()` (reads `SUPABASE_URL || VITE_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, throws descriptive `Error` if missing), `getAuthenticatedUser(admin, authHeader)`, `findActiveLicenseForUser(admin, user)`, and `findUserIdByEmail(admin, email)` (scans `admin.auth.admin.listUsers` up to 10×200 users cleanly).
- `api/_lib/crypto.ts`: Exports `computeHmacSha256Hex(secret, message)` via `globalThis.crypto.subtle` and constant-time `safeEqualHex(a, b)`.
- `api/_lib/blueprint.ts`: Self-contained `Copilot*` / `LifeOSBlueprintV1` interfaces and `normalizeBlueprintObject` validator so `api/ai-copilot.ts` has zero runtime imports from `../src/`.

### Payment-to-Unlock Dual-Path Flow

```mermaid
sequenceDiagram
    actor Buyer
    participant UI as "SalesLanding / PaywallGate"
    participant API as "Vercel API (/api/*)"
    participant RZP as "Razorpay API"
    participant DB as "Supabase (paid_licenses + auth.users)"

    Buyer->>UI: Enters email & clicks Pay
    UI->>API: POST /api/create-order { email }
    API->>RZP: POST /v1/orders (server LIFEOS_PRICE_PAISE)
    RZP-->>UI: orderId, amount, keyId -> opens Checkout modal
    Buyer->>RZP: Completes UPI / Card / Netbanking payment

    par Instant Browser Path
        RZP-->>UI: payment_id, order_id, signature
        UI->>API: POST /api/verify-payment
        API->>API: Verify HMAC-SHA256(orderId|paymentId)
        API->>DB: Lookup auth.users by email + Upsert paid_licenses (status='active')
        API-->>UI: { verified: true } -> Meta Pixel Purchase event
    and Asynchronous Webhook Backup
        RZP->>API: POST /api/razorpay-webhook (raw body + x-razorpay-signature)
        API->>API: Verify signature & check event type
        API->>DB: Upsert active license (or set status='refunded' on refund.processed)
    end

    Buyer->>UI: Signs in via Email/Password or Google OAuth
    UI->>DB: SyncContext queries paid_licenses (status='active')
    DB-->>UI: Active license -> PaywallGate unlocks Life OS Dashboard
```

### Critical Vercel Runtime Rules

1. **Node.js ESM (`"type": "module"`):** Because `package.json` declares `"type": "module"`, Vercel executes `/var/task/api/*.js` strictly as Node ESM. Every relative import inside `api/**/*.ts` **MUST** include its explicit `.js` extension (e.g., `./_lib/supabaseAdmin.js`, `./_lib/crypto.js`, `./_lib/blueprint.js`). Enforced at build time via `tsconfig.api.json` (`"moduleResolution": "NodeNext"`).
2. **Self-Contained `api/` Tree:** Never import runtime values or extensionless types from `../src/...` inside `api/`; share server code inside `api/_lib/`.
3. **SPA Rewrites Exclusions (`vercel.json`):** `source: "/((?!api/|\\.well-known/).*)"` forwards client routes (`/pricing`, `/privacy`, etc.) to `/index.html` while keeping `/api/*` and `/.well-known/assetlinks.json` unobstructed.
4. **Raw Body Webhook (`api/razorpay-webhook.ts`):** Exports `export const config = { api: { bodyParser: false } }` so `readRawBody()` hashes exact bytes against `x-razorpay-signature`.
5. **IP Whitelisting OFF:** Leave Vercel IP allowlists disabled so Razorpay dynamic webhook IPs and customer ISPs are never blocked from reaching `/api/razorpay-webhook` or `/api/*`.

---

## 7. Database Schema, Authentication & Security (Supabase)

### Schema Tables (`supabase/schema.sql` & `supabase/paywall_migration.sql`)

#### `public.profiles`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | PK references `auth.users(id) on delete cascade` | Populated on signup by `handle_new_user()` |
| `display_name` | `text` | `not null default 'Explorer'` | Derived from metadata or email prefix |
| `avatar_url` | `text` | nullable | Optional OAuth avatar URL |
| `created_at` / `updated_at` | `timestamptz` | `not null default now()` | Trigger `trg_profiles_updated_at` |

#### `public.user_life_os_state`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `user_id` | `uuid` | PK references `auth.users(id) on delete cascade` | Isolates state 1:1 per user |
| `state` | `jsonb` | `not null` | Full serialized `LifeOSState` snapshot |
| `schema_version` | `integer` | `not null default 2` | Matches client `SCHEMA_VERSION` |
| `client_updated_at` | `timestamptz` | `not null default now()` | Used to resolve cloud-vs-local recency |
| `updated_at` | `timestamptz` | `not null default now()` | Trigger `trg_life_os_state_updated_at` |

#### `public.paid_licenses`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | PK `default gen_random_uuid()` | Internal license record ID |
| `email` | `text` | `unique not null` | Auto-lowercased/trimmed by `trg_paid_licenses_normalize_email`; indexed on `lower(email)` |
| `user_id` | `uuid` | nullable references `auth.users(id) on delete set null` | Linked automatically at checkout (if user exists) or on first sign-in / key redemption; indexed |
| `license_key` | `text` | `unique` nullable | Optional `LIFEOS-XXXX-XXXX` manual/gift key |
| `plan` | `text` | `not null default 'lifetime'` | Plan identifier |
| `status` | `text` | `not null default 'active' check (in ('active', 'revoked', 'refunded'))` | Controls gate access |
| `payment_provider` | `text` | `not null default 'razorpay'` | Provider tag (ready for future multi-provider support) |
| `payment_id` | `text` | `unique` nullable | Razorpay `payment_id` (used for refund revocation) |
| `order_id` | `text` | nullable | Razorpay `order_id` |
| `amount_paise` | `integer` | nullable | Charged amount in smallest currency subunit |
| `active_session_id` | `text` | nullable | JSON array of active device `sessionId` tokens enforced by `/api/register-session` |
| `created_at` / `updated_at` | `timestamptz` | `not null default now()` | Trigger `trg_paid_licenses_updated_at` |

### Security & Authentication Flow

- **RLS Enforcement (`public.has_active_license()`):** Both `paid_licenses` and `user_life_os_state` enforce Row-Level Security. `paywall_migration.sql` revokes `insert, update, delete` on `paid_licenses` from `anon` and `authenticated`, ensuring **only** server routes authenticated via `SUPABASE_SERVICE_ROLE_KEY` can create or modify licenses.
- **`user_life_os_state` Policies:** `SELECT`, `INSERT`, `UPDATE`, and `DELETE` all require `auth.uid() = user_id AND public.has_active_license()` (`SECURITY DEFINER` query checking `status = 'active'` against `user_id = auth.uid()` or lowercased JWT email).
- **Auth Providers & Redirects:** Supports Google OAuth (`signInWithOAuth`), Email/Password (`signInWithPassword` / `signUp`), OTP Magic Link (`signInWithOtp`), and Password Reset (`resetPasswordForEmail` + `PasswordRecoveryModal` triggered when URL contains `type=recovery` or Supabase `PASSWORD_RECOVERY` event fires). Redirect URLs point to `window.location.origin`; built-in Supabase Auth SMTP carries default hourly email rate limits unless a custom SMTP provider is configured.

---

## 8. Environment Variables Reference

> **Security Hygiene:** Variable names and roles are listed below without revealing any secret values. Client variables prefixed with `VITE_` are bundled into browser JavaScript; server-side secrets must NEVER carry a `VITE_` prefix.

### Client-Side `VITE_*` Variables

| Variable Name | Required | Default | Read In | Effect if Missing / Misconfigured |
| --- | --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Required for Auth & Persistence | `""` | `src/lib/supabase.ts` | Auth disabled; app detects `!isConfigured` and blocks account login |
| `VITE_SUPABASE_ANON_KEY` | Required for Auth & Persistence | `""` | `src/lib/supabase.ts` | Same as above; public anon key relies strictly on Supabase RLS |
| `VITE_DISPLAY_PRICE_INR` | Optional | `'1'` | `src/config/business.ts` | Falls back to displaying `₹1`; must match server `LIFEOS_PRICE_PAISE / 100` to prevent UI vs Razorpay checkout mismatch |
| `VITE_ORIGINAL_PRICE_INR` | Optional | `'999'` | `src/config/business.ts` | Falls back to `₹999` strikethrough offer anchor on Pricing cards |
| `VITE_META_PIXEL_ID` | Optional | `""` | `src/lib/metaPixel.ts` | Safely no-ops all Meta Pixel tracking calls without errors |

### Server-Side Vercel Secrets

| Variable Name | Required | Default | Read In | Effect if Missing / Misconfigured |
| --- | --- | --- | --- | --- |
| `SUPABASE_URL` | Optional if `VITE_SUPABASE_URL` set | Falls back to `VITE_SUPABASE_URL` | `api/_lib/supabaseAdmin.ts` | Throws configuration error (`503`) on `/api/verify-payment`, `/api/razorpay-webhook`, `/api/redeem-license`, `/api/register-session`, `/api/ai-copilot` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Required** | `undefined` | `api/_lib/supabaseAdmin.ts` | Throws descriptive `Missing SUPABASE_SERVICE_ROLE_KEY` error (`503`); prevents server-side license writes & AI JWT checks |
| `RAZORPAY_KEY_ID` | **Required for Checkout** | `undefined` | `api/create-order.ts` | Returns `503` on order creation; checkout fails to open |
| `RAZORPAY_KEY_SECRET` | **Required for Checkout** | `undefined` | `api/create-order.ts`, `api/verify-payment.ts` | Order creation & HMAC verification fail (`503`) |
| `RAZORPAY_WEBHOOK_SECRET` | **Required for Webhooks** | `undefined` | `api/razorpay-webhook.ts` | Async payment/refund webhooks return `503`; buyers closing tabs before verification will not unlock |
| `LIFEOS_PRICE_PAISE` | Optional | `'100'` (`₹1`) | `api/create-order.ts`, `api/verify-payment.ts` | Defaults to `100` paise (`>= 100` enforced); determines real amount billed in Razorpay (`100` = ₹1) |
| `LIFEOS_CURRENCY` | Optional | `'INR'` | `api/create-order.ts` | Defaults to `'INR'` |
| `GEMINI_API_KEY` | **Required for AI Co-Pilot** | `undefined` | `api/ai-copilot.ts` | AI Co-Pilot & plain-text Blueprint fallback return `503`; local JSON Blueprint import continues working |
| `GEMINI_MODEL` | Optional | `'gemini-3.8-flash'` | `api/ai-copilot.ts` | Uses `'gemini-3.8-flash'` |
| `DAILY_AI_LIMIT` | Optional | `'30'` | `api/ai-copilot.ts` | Limits in-memory daily AI calls per user to `30`/day (`429` beyond limit) |
| `MAX_CONCURRENT_DEVICES` | Optional | `'2'` | `api/register-session.ts` | Limits concurrent active sessions per license to `2` (oldest session evicted on `register`, rejected on `check`) |

---

## 9. Non-Negotiable Engineering & Compliance Guardrails

Every future PR or AI agent modification MUST preserve these 5 rules:

1. **Razorpay KYC Copy Compliance:** Keep **zero** user-facing occurrences of `"cloud"`, `"cloud sync"`, or `"subscription"` across visible copy, FAQs, pricing cards, meta tags, `AuthModal`/`OnboardingModal`, `PaywallGate`, and `LegalPages`. Use `"personal account saving"`, `"saved to your personal account"`, and `"one-time payment • no monthly fees"`.
2. **Native Scroll Safety (`src/index.css`):** Keep `html { height: auto; overflow-y: auto; overflow-x: clip; }` and `body, #root { height: auto; min-height: 100dvh; overflow: visible; }`. Never mount global `wheel` listeners calling `preventDefault()` on `window`/`document` (wheel zoom is strictly scoped inside `MapsView.tsx`'s canvas container). Every decorative overlay and `<canvas>` (e.g., `ReactiveDotBackground`) must retain `pointer-events-none`.
3. **Node ESM Serverless Rule (`api/`):** Keep explicit `.js` extensions on every relative import in `api/**/*.ts`, keep zero imports referencing `@/` or runtime files under `../src/`, and validate with `tsc -p tsconfig.api.json --noEmit`.
4. **Obsidian & Emerald Craft Rules:** Preserve the 90/9/1 palette (`#070908` / `#090B0A` canvas, `#0E1110` cards, `#22C55E` emerald accent, `#38BDF8` aqua water vessel), zero UI emojis (`lucide-react` 1.5px stroke + inline hairline SVGs only), `16px` minimum input font size on mobile (`< 768px`), and `touch-action: manipulation`.
5. **Strict Local-Timezone Rule:** Use `getLocalDateKey()` (`src/utils/dailyRollover.ts`) / `getTodayKey()` (`src/lib/utils.ts`) for all rollover comparisons, `completedDates[]`, water logs, and task dates—never `new Date().toISOString().split('T')[0]`.

---

## 10. Ready-to-Wire Extension Map: Adding Dodo Payments (US/Global) & Multi-Site Support

The current paywall, license table, and RLS pipeline already isolate provider details cleanly so global USD payments and multi-product support drop in with minimal surface edits:

### 1. Geo-Pricing & Checkout Switcher (`India INR Razorpay` vs `Global USD Dodo Payments`)
- **Geo Detection Endpoint:** Add `api/geo.ts` reading Vercel's `req.headers['x-vercel-ip-country']` edge header (`'IN'` -> default Razorpay INR; other country codes -> default Global USD via Dodo Payments), returning `{ country, recommendedGateway }`.
- **Pricing & Checkout UI Hooks:**
  - `src/config/business.ts`: Add `globalPriceUsd` / `globalOriginalPriceUsd` (`VITE_DISPLAY_PRICE_USD`).
  - `src/components/SalesLanding.tsx` (`#pricing` section & `handleCheckout`) and `src/components/PaywallGate.tsx` (`handleBuy`): Render an `India (₹) / Global ($)` region toggle initialized from `/api/geo`; when Global is selected, invoke a new `src/lib/dodo.ts` checkout starter (`POST /api/create-dodo-checkout` redirecting/opening Dodo Checkout) instead of `startRazorpayCheckout(email)`.
  - `src/pages/LegalPages.tsx` (`/pricing`): Display dual INR + USD transparency while keeping Razorpay policy pages accurate.

### 2. Shared License Unlock Pipeline (`Dodo -> paid_licenses`)
- **New Serverless Webhook:** Create `api/dodo-webhook.ts` exporting `config = { api: { bodyParser: false } }`, verifying Standard Webhooks HMAC headers (`webhook-id`, `webhook-timestamp`, `webhook-signature` against `DODO_WEBHOOK_SECRET` using `api/_lib/crypto.ts`).
- **Same Table, Zero Auth/RLS Changes:** On `payment.succeeded`, extract `customer.email`, normalize via `.trim().toLowerCase()`, resolve optional existing user via `findUserIdByEmail(admin, email)` (`api/_lib/supabaseAdmin.ts`), and upsert directly into `public.paid_licenses` with `payment_provider: 'dodo'`, `status: 'active'`, `amount_paise` (or add nullable `currency` / `amount_cents` column via an additive migration). On `refund.succeeded` / `dispute.opened`, set `status: 'refunded'` / `'revoked'` matching `payment_id`. Because `has_active_license()`, `user_life_os_state` RLS policies, `SyncContext.checkLicense()`, and `PaywallGate` read `status = 'active'` agnostic of `payment_provider`, global buyers unlock seamlessly.

### 3. Multi-Site Razorpay Isolation (Sharing One Razorpay Account Across Products)
- **Order Tagging (`api/create-order.ts` lines 55–59):** `create-order.ts` already attaches `notes: { email, plan: 'lifetime', product: 'Not Another Planner — Life OS 2.0' }`. Standardize this identifier (e.g., check `notes.site === 'life_os'` or `notes.product === 'Not Another Planner — Life OS 2.0'`).
- **Webhook Filtering (`api/razorpay-webhook.ts` lines 124–149):** Before calling `admin.from('paid_licenses').upsert(...)` on `order.paid` / `payment.captured` / `payment_link.paid`, inspect `payment?.notes?.product ?? order?.notes?.product ?? link?.notes?.product`; if a `product` tag is present for a *different* website/product hosted under the same Razorpay account, return HTTP `200` `{ received: true, ignoredProduct }` cleanly without granting an unrelated user a Life OS license. Similarly guard `refund.processed` cleanly by matching existing `payment_id` rows inside `paid_licenses`.

# Life OS repository rules

## Scope and branch

- Work only on `feat/luminous-ui-v2`. Check `git branch --show-current` and `git status --short --untracked-files=all` before editing and again before committing. If the branch differs, stop and report it. Never switch to, commit to, merge into or push to `main`. Preserve unrelated user changes and stage only named paths.
- Ignore `.agents/skills/hairline-create` completely. Use `docs/design-dna.json` and `docs/master-architecture-v2.md` for luminous UI work. Treat measurements as evidence and the Life OS section as design direction. Use original visuals, language and assets. Never put reference screenshots, frames, videos or downloaded product files in this repository, including ignored directories.
- Stage 1 permits only this file and the two documents above. Product implementation, dependency changes, live writes and deployments are separate work.
- For library, framework, API, SDK, tool and platform questions use Context7 first. Resolve the library ID, select the relevant official project and query one concept at a time with the installed version where available. Distinguish current docs from installed behavior. Skip library lookup for pure local refactoring or general concepts.

## Revenue boundary

Keep all nine endpoint files and all three supporting files byte-for-byte unchanged. No bypass, replacement endpoint, alternate success path or client license grant.

| Frozen paths | Responsibility |
|---|---|
| `api/geo.ts` | Region resolution |
| `api/create-order.ts`, `api/verify-payment.ts`, `api/razorpay-webhook.ts` | India order, verification and webhook |
| `api/create-dodo-checkout.ts`, `api/dodo-webhook.ts` | Global checkout and webhook |
| `api/redeem-license.ts`, `api/register-session.ts` | Redemption and device limits |
| `api/ai-copilot.ts` | Paid AI access and response contract |
| `api/_lib/blueprint.ts`, `api/_lib/crypto.ts`, `api/_lib/supabaseAdmin.ts` | Normalization, verification and privileged access |

Keep these entire files unchanged during the redesign.

- `src/config/business.ts`, `src/context/BillingRegionContext.tsx`, `src/lib/razorpay.ts`, `src/lib/dodo.ts`, `src/lib/metaPixel.ts`, `src/lib/supabase.ts`
- `src/components/PaywallGate.tsx`, `src/components/DodoSuccessOverlay.tsx`, `src/components/auth/OnboardingModal.tsx`, `src/components/auth/PasswordRecoveryModal.tsx`, `src/components/SalesLanding.tsx`, `src/App.tsx`, `src/main.tsx`
- `supabase/schema.sql`, `supabase/paywall_migration.sql`. Never weaken owner checks, `has_active_license()`, `paid_licenses` RLS or service-only grants. Keep secrets, regional pricing settings, Pixel bootstrap, routing and provider configuration untouched. No production data in fixtures.

In `src/store/SyncContext.tsx`, freeze OAuth, credentials, session lifecycle, device registration/checks, recovery, license query (active status and normalized email or user ID), refresh, auth state and provider contract. Only the explicitly planned state persistence/merge logic may change in future implementation. Preserve all paid checks before any sync. New public demos must have no path to account state, paid AI, cloud writes or checkout dispatch.

Preserve page mount `PageView`, pricing observation `ViewContent`, CTA and provider `InitiateCheckout`, verified Razorpay and existing deduplicated Dodo `Purchase` paths, including arguments, currency, IDs, timing and counts. Preserve `startRazorpayCheckout`, `startDodoCheckout`, retry, return and redemption behavior. Do not move, simulate or add conversion events. Escalate discrepancies separately. Use only mocked providers, synthetic users and blocked outbound tracking in QA.

## Data and interaction standards

- Keep `user_life_os_state` keyed by `user_id`, its JSONB `state`, `schema_version = 2`, client timestamp and server timestamp semantics. Preserve local v1/v2 reads, all IDs, historical values, unknown fields, explicit zero/false/empty arrays and backups. New properties are optional and normalized without sample seeds. No destructive reset, bulk rewrite, blind stale overwrite, automatic demo migration or automatic deletion of legacy photos.
- Require owner-scoped hydration before editing, a restorable snapshot before migration, conflict handling before upload, and round-trip tests for legacy, empty, offline and two-device cases. Never put new image bytes, signed URLs or AI transcripts in synced JSON. Fail visibly on quota, auth, upload and save errors. Keep AI proposals typed, validated, user-reviewed, idempotent and reversible.
- Share domain reducers and interactive widget components between previews and paid views. Side effects belong to the host. Use semantic tokens and original artwork. Animate only compositor-friendly transform and opacity. Pre-render glow, glass, waves and SVG groups. No animated layout, blur, shadow, gradient repaint, per-frame React state or permanent full-page GPU promotion. Profile on Android at 60 Hz. Stop decorative loops offscreen, in background tabs and under reduced motion.
- On fine hover pointers, move an inert pre-painted glow once per animation frame, cancel on leave. Provide equivalent focus and pressed feedback. On coarse pointers use at least 44 × 44 CSS px controls, safe-area padding, `touch-action: pan-y` on scrolling surfaces and isolated gesture handles. Permit pinch zoom. Offer a button alternative to dragging, optional short haptics after user input, and no dependence on vibration. Sheets need a label, focus containment and restoration, Escape, Back, close and swipe dismissal with draft protection.
- Use local calendar days for scheduling, UTC instants for sync. Derive rewards from accepted events. Never grant XP for opening a preview, repeating an apply, refetching or replaying a render.

## Before every commit

1. Run the relevant tests and **`npm run build`** on the final changes. Require a clean exit. Do not commit generated output.
2. **Only at the end of UI phases**, perform a Playwright visual check at 390 × 844 touch and 1440 × 900 desktop. Inspect the affected landing and authenticated fixture flows, keyboard, sheets, reduced motion, overflow, console and payment boundaries. Record observed results. Pure logic and foundation commits do not require Playwright. No real purchases, Pixel beacons, paid-user data or external AI calls.
3. Inspect `git diff --check`, staged diff, protected paths, branch and status. Stop if a gate fails, protected logic changed, or unrelated files or media are staged. Commit only when requested.

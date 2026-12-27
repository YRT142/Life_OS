# DEPLOYMENT.md — Deploy Life OS 2.0 in Under 5 Minutes

Follow these steps to give every user their own private, cloud-synced, installable **Not Another Planner — Life OS 2.0** account on free tiers.

---

## Step 1: Create a Free Supabase Project & Run the Database Schema

1. Go to [https://supabase.com](https://supabase.com) and sign in (free tier works great).
2. Click **New Project**, choose a name (e.g., `life-os-prod`), a strong database password, and a region close to your users.
3. Once the project is ready, open **SQL Editor** in the left sidebar and click **New query**.
4. Open [`supabase/schema.sql`](./supabase/schema.sql), copy the **entire** contents, paste into the SQL Editor, and click **Run**.
5. Next, open [`supabase/paywall_migration.sql`](./supabase/paywall_migration.sql), copy the **entire** contents, paste into a **New query**, and click **Run**.
   - This creates `public.paid_licenses`, `public.has_active_license()`, and locks `user_life_os_state` so only paid users can read/write cloud data.
6. Go to **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)
   - **service_role key** (`SUPABASE_SERVICE_ROLE_KEY`) — *server-only, NEVER prefix with `VITE_`!*

---

## Step 2: Configure Authentication & Redirect URLs

1. In Supabase, go to **Authentication → Providers**:
   - **Email** is enabled by default (supports Email+Password and Magic Link).
   - *(Optional)* **Google OAuth:** Enable **Google**, paste your Google Cloud OAuth Client ID & Secret, and add the Supabase callback URL shown on that screen to your Google Cloud Console.
2. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to your live domain (e.g., `https://your-life-os.vercel.app`).
   - Under **Redirect URLs**, add:
     - `http://localhost:5173/**` (for local testing)
     - `https://your-life-os.vercel.app/**` (for production)
     - `https://*.vercel.app/**` *(optional, for preview deploys)*

---

## Step 3: Deploy to Vercel or Netlify

### Option A — Vercel (Recommended)
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Go to [https://vercel.com/new](https://vercel.com/new) and import the repo.
3. Framework Preset will auto-detect **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
4. Expand **Environment Variables** and add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon public key
   - `GEMINI_API_KEY` = your free Google AI Studio API key (see **Step 3.5** below for AI Co-Pilot setup)
   - `GEMINI_MODEL` = `gemini-3.8-flash` *(optional)*
5. Click **Deploy**. `vercel.json` automatically configures SPA fallback rewrites (excluding `/api/*` so `/api/ai-copilot` runs as a serverless function) and security headers.

### Step 3.5: Enable the AI Life Co-Pilot (Free Gemini API Key)

1. Go to [https://aistudio.google.com](https://aistudio.google.com) and sign in with your Google account.
2. Click **Get API key** → **Create API key** and copy the generated key.
3. In **Vercel → Your Project → Settings → Environment Variables**, add:
   - Name: `GEMINI_API_KEY` | Value: your copied API key
   - Name: `GEMINI_MODEL` | Value: `gemini-3.8-flash` *(optional; defaults to `gemini-3.8-flash`)*
4. **Important:** Never prefix `GEMINI_API_KEY` with `VITE_`—keeping it server-only ensures `/api/ai-copilot` proxies requests securely without exposing your key in browser bundles.
5. Redeploy (or trigger a new deployment) so the serverless function picks up the new environment variable.

### Option B — Netlify
1. Push this repository to GitHub and open [https://app.netlify.com](https://app.netlify.com).
2. Click **Add new site → Import an existing project**.
3. `netlify.toml` auto-configures the build command, publish directory (`dist`), SPA fallback, and security headers.
4. Go to **Site settings → Environment variables** and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Click **Deploy site**.

### Step 3.6: Configure Razorpay Paywall & Meta Pixel

1. In [Razorpay Dashboard](https://dashboard.razorpay.com):
   - Go to **Account & Settings → API Keys**, generate your **Key ID** (`RAZORPAY_KEY_ID`) and **Key Secret** (`RAZORPAY_KEY_SECRET`).
   - Go to **Account & Settings → Webhooks → Add New Webhook**:
     - Webhook URL: `https://your-domain.vercel.app/api/razorpay-webhook`
     - Secret: choose a strong secret and save it as `RAZORPAY_WEBHOOK_SECRET`
     - Active Events: `order.paid`, `payment.captured`, `payment_link.paid`, `refund.processed`
2. In **Vercel → Project Settings → Environment Variables**, add:
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase `service_role` key
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `LIFEOS_PRICE_PAISE` = `19900` *(₹199)* and `LIFEOS_CURRENCY` = `INR`
   - `VITE_DISPLAY_PRICE_INR` = `199` and `VITE_ORIGINAL_PRICE_INR` = `999`
   - `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_PRODUCT_ID`, `DODO_PAYMENTS_WEBHOOK_KEY`
   - `DODO_PAYMENTS_ENVIRONMENT` = `live_mode` *(or `test_mode` during sandbox testing)*
   - `VITE_DISPLAY_PRICE_USD` = `9.99` and `VITE_ORIGINAL_PRICE_USD` = `29`
   - Add Webhook URL `https://your-domain.vercel.app/api/dodo-webhook` inside Dodo Payments subscribing to `payment.succeeded` and `refund.succeeded`
   - `MAX_CONCURRENT_DEVICES` = `2` *(allows phone + laptop simultaneously)*
   - `VITE_META_PIXEL_ID` = *(optional)* your Meta Ads Pixel ID for `PageView`, `InitiateCheckout`, and deduplicated `Purchase` tracking
3. Redeploy so the serverless functions pick up all new environment variables.

---

## Step 4: Test Local Development

```bash
cp .env.example .env.local
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (optional — Guest Mode works without them!)
npm install
npm run dev
```

---

## Step 5: Verify Multi-User Privacy & Isolation

1. Open your live URL in **Browser Window A** (normal):
   - Sign up as `user1@example.com`.
   - Add a task (e.g., `"Private User 1 Task"`) and log water.
   - Verify the top bar badge reads **Synced**.
2. Open your live URL in **Browser Window B** (incognito):
   - Sign up as `user2@example.com`.
   - Confirm you see a **clean slate** — `"Private User 1 Task"` is NOT visible.
   - Add `"Private User 2 Task"`.
3. Refresh Window A and Window B: each user sees only their own private data.
4. Sign in as `user1@example.com` on your phone (and tap **Add to Home Screen** to install the PWA) — your exact progress appears instantly!

# GABBAR AI — Public Zero-Cost-First Package

Deploy-ready responsive web app for phone, tablet, desktop, iOS and Android browsers. Public users sign up, submit a project, and receive an AI-generated brief plus a task plan across six departments. Founder approval gates protect external messages, publishing, spending, contracts and refunds.

**Status:** code package only. No external account was created, nothing was deployed, and no public URL is claimed working. Live AI must be tested after the founder approves account setup and supplies keys through secure environment settings.

## Exact free-tier stack and cost

| Component | Choice | Initial cost | Limits / warning |
|---|---|---:|---|
| Hosting + server API | Cloudflare Pages + Pages Functions (Workers) | ₹0 | Static requests free/unlimited; Functions share Workers Free quota: 100,000 requests/day, 10 ms CPU/request, 500 builds/month. Verify current limits before launch. |
| Alternative hosting | Vercel Hobby | ₹0 | **Personal/non-commercial only.** Do not use for a commercial GABBAR AI launch; Cloudflare is the recommended route. |
| Auth + database | Supabase Free (Auth + Postgres + RLS) | ₹0 | 2 active projects, 500 MB database/project, 50,000 monthly active users, 5 GB egress. Free projects pause after about 1 week of low activity; no automatic backups. |
| AI | Gemini API free tier via Google AI Studio | ₹0 | Rate limits vary by model/project and are shown in AI Studio; requests can return 429 when exhausted. **Data warning:** free/unpaid Gemini content may be used to improve Google products and human reviewers may read it. Do not submit sensitive, confidential or personal client information on the free tier. |
| Domain | `*.pages.dev` subdomain | ₹0 | Custom domain is optional and requires founder approval/payment. |
| Source control | GitHub Free | ₹0 | Public/private repository; never commit `.env` or keys. |

Total initial deployment budget: **₹0**, inside free quotas. Paid upgrades must be shown with exact price and approved before activation. Do not enable auto-renewing trials.

## Architecture

- `public/` — responsive frontend, no secrets.
- `functions/api/projects.js` — Cloudflare Pages Function. Verifies Supabase JWT, checks role and daily usage, calls AI server-side, saves project/tasks/approvals/audit event.
- `functions/api/config.js` — exposes only public config: mock flag, Supabase URL, Supabase anon key, daily limit. Never exposes Gemini/OpenAI/service-role keys.
- `src/ai/providers.js` — provider abstraction. Gemini now; OpenAI later by setting `AI_PROVIDER=openai` and `OPENAI_API_KEY` server-side.
- `src/core.js` — validation, department selection, mock plan, usage limit, safe AI JSON parsing/fallback.
- `supabase/schema.sql` — profiles, projects, tasks, approvals, AI usage, audit events, founder/client roles and row-level security.
- `server.mjs` — local mock server.

## Permissions

- **Client:** sees and creates only own projects/tasks; reads own approvals/audit events.
- **Founder/admin:** sees all projects and decides approvals. Set founder role in Supabase after first signup using the SQL comment at the end of `supabase/schema.sql`.
- **Server:** service-role key is used only inside the API function. Browser receives only the Supabase anon key, protected by RLS.

## Usage and error handling

- Default `DAILY_AI_LIMIT=5` AI plans per user per day.
- Invalid project input returns 400, missing/expired login 401, daily limit 429, provider/database failures return a plain error without leaking keys.
- Unparseable AI JSON falls back to a safe template plan and is labelled `fallback`.

## Local mock test (no keys, no accounts)

```bash
cd ~/workspace/gabbar-ai-public
npm test
npm run check
npm run dev
# open http://localhost:8787
```

Mock mode bypasses login and uses a template plan. It proves submission → brief → department tasks → approval gates locally; it does **not** prove live Gemini, Supabase or public deployment.

## Deployment steps requiring founder approval/action

1. **GitHub:** founder approves/creates or logs into GitHub, creates a repository, and pushes this folder. Confirm no `.env` file is committed.
2. **Supabase:** founder creates a Free project, runs `supabase/schema.sql` in SQL Editor, copies Project URL + anon key + service-role key into hosting secrets only.
3. **Google AI Studio:** founder creates a Gemini API key and enters it directly into Cloudflare secret settings. Never paste the key in chat, GitHub or frontend code. Check the project's actual free rate limits and data-use terms first.
4. **Cloudflare:** founder creates/logs into Cloudflare, creates a Pages project from GitHub, sets build output directory to `public`, and adds environment variables from `.env.example` with `MOCK_MODE=false`.
5. **Founder role:** sign up once on the deployed site, then run the founder-role SQL update in Supabase with the founder email.
6. **Public test account:** create a separate client test account, submit a non-sensitive test project, verify real Gemini brief/task plan, database rows, daily limit, RLS isolation from another account, and approval-gate records on phone and desktop.
7. Only after that test passes should the public URL be declared live.

## Environment variables

See `.env.example`. Real values belong only in Cloudflare/Supabase/Google secret settings.

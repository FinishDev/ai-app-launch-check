# Launch Readiness Report (Sample)

> This is a sample of the **finishdev "AI-built app launch finishing" Basic package (launch readiness report only)**.
> The target app is a demo built with deliberate flaws. No real customer, key or personal data is involved.
> Real deliverables follow this exact structure.

| Item | Details |
|---|---|
| Target | Craft class booking app (`before/`) |
| Stack | Next.js 15 (App Router), Supabase (PostgreSQL, Auth) |
| Date | 2026-12-17 |
| Scope | Full repository code, DB migration SQL, env files, production build output (the JS shipped to browsers) |
| Not in scope | Design/UX, app store review, load testing, external penetration testing (see section 8) |
| Reviewer | finishdev (backend developer, 6 years) |

---

## 1. Verdict

### Do not launch yet: fix the 3 critical issues first

Bookings work and the admin page opens. But **right now anyone who knows the URL can download every customer's name and phone number, delete bookings, and modify the entire database.** It is not one mistake but three stacked together: the admin database key is shipped to the browser (F-01), the same key is committed to the repository (F-02), and database access rules (RLS) are turned off (F-03).

| Severity | Count | Meaning |
|---|---|---|
| 🔴 Critical | 3 | Must fix before launch. Leads directly to data leaks or deletion |
| 🟠 High | 3 | Strongly recommended before launch. Money or permission issues |
| 🟡 Medium | 4 | Fix within 2 weeks of launch. Operational incidents likely |
| ⚪ Low | 1 | Fix before traffic grows |
| Ops | Checklist in section 6 | Settings outside the code (spend caps, backups, alerts) |

### Do these today (no coding needed)

1. **Rotate the service role key in the Supabase dashboard.** A leaked key stays valid even after the code is fixed. Nothing else matters until it is rotated.
2. **Take the deployed site offline if there is one.**
3. **Make the repository private if it is public.** The key remains in git history.

---

## 2. Findings

How confirmed: **Build** = verified by inspecting the production build output / **Code** = found by reading code and SQL, with reproduction steps written down

| ID | Severity | Finding | Location | How | What it means for users and the owner |
|---|---|---|---|---|---|
| F-01 | 🔴 Critical | Admin DB key (service role) exposed to the browser | `lib/supabase.ts`, `.env` | Build | Anyone can read, change or delete the whole DB |
| F-02 | 🔴 Critical | `.env` with keys committed to the repo | `.env`, `.gitignore` | Code | Anyone with repo access gets the key; deleting the file doesn't remove history |
| F-03 | 🔴 Critical | Row Level Security (RLS) disabled | `supabase/migrations/0001_init.sql` | Code | The public anon key alone can list every customer's name and phone |
| F-04 | 🟠 High | Admin password hard-coded in client code | `app/admin/page.tsx` | Build | Password (`admin1234`) visible in browser dev tools |
| F-05 | 🟠 High | Booking list/delete API has no auth check | `app/api/reservations/**` | Code | Anyone with the URL can download or delete bookings |
| F-06 | 🟠 High | Price is calculated by the browser | `app/page.tsx` | Code | Bookings can be saved at ₩0 |
| F-07 | 🟡 Medium | Overbooking under concurrent requests | `app/page.tsx` | Code | A 6-seat class can end up with 8 people |
| F-08 | 🟡 Medium | No input validation; dates stored as text | `app/page.tsx`, `0001_init.sql` | Code | -3 people (negative price), past dates, broken sorting |
| F-09 | 🟡 Medium | Raw DB errors returned to the screen and API | `app/page.tsx`, `app/api/**` | Code | Table and column structure leaks out |
| F-11 | 🟡 Medium | No abuse protection on the public form | `app/page.tsx` | Code | Fake bookings can block every slot |
| F-10 | ⚪ Low | Admin list loads everything (no paging, no indexes) | `app/api/reservations/route.ts` | Code | Slows down and raises egress costs as data grows |

---

## 3. Details — Critical

### F-01 🔴 Admin DB key (service role) exposed to the browser

**Problem.** `lib/supabase.ts` creates the Supabase client with `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`, and the booking page (`"use client"`) imports it. Next.js **inlines every `NEXT_PUBLIC_` variable into the JS sent to browsers.** The service role key bypasses every permission check, including RLS.

The code comment says the key was switched because "inserts kept failing with the anon key". The real cause was the RLS setup (F-03); instead of fixing the rules, the app bypassed them with an all-powerful key. This is the most common pattern in AI-built apps.

**Evidence.** After `npm run build`, the browser bundle contains:

```
.next/static/chunks/app/page-74cb0ee9a2061bcf.js
  let s=(0,a(168).UU)("https://demo-project-ref.supabase.co","DEMO-FAKE-service-r…
```

**Impact.** With this key anyone can read, update or delete all bookings and change class prices through the Supabase REST API.

**Fix.**
1. **Rotate** the service role key (first).
2. Use only the anon (public) key in the browser, as `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Rename the service key to `SUPABASE_SERVICE_ROLE_KEY` (no prefix) and use it only in server code.
4. Add `import "server-only"` to server-only modules so an accidental client import fails the build.

**Estimated effort:** 1–2 hours (together with F-03)

### F-02 🔴 `.env` with keys committed to the repo

**Problem.** `.gitignore` does not list `.env`. Even if the file is deleted later, **it stays in git history.** Bots find keys in public repos within minutes.

**Fix.** Rotate the key first; once rotated, rewriting history is optional. Ignore `.env` and `.env.*`, commit only `.env.example`, and put real values in the hosting provider's environment settings. **30 minutes**

### F-03 🔴 Row Level Security (RLS) disabled

**Problem.** `0001_init.sql` runs `disable row level security` ("RLS blocked inserts, so turned it off for now"). In Supabase the browser talks to the DB directly, so **with RLS off the public anon key can read and write entire tables.** The anon key is public by design.

**Reproduce**

```bash
curl "https://<project>.supabase.co/rest/v1/reservations?select=name,phone" \
  -H "apikey: <public anon key>"
# → every customer's name and phone as JSON
```

**Impact.** Names and phone numbers are personal data. A leak harms customers and may trigger breach notification duties for the business.

**Fix.** Enable RLS on every table; add policies only for data that may be public (here: reading active classes). Add no public policy on bookings: the server validates and inserts bookings, and admin reads happen on the server after an auth check. **2–3 hours** (includes moving direct DB writes into a server API)

---

## 4. Details — High

**F-04 Admin password in client code.** `app/admin/page.tsx` compares `"admin1234"` in the browser; the string is in the built bundle. Flipping `loggedIn` in dev tools also opens the page, and data comes from the unauthenticated API (F-05). **Checks in the browser are not security.** Fix: Supabase Auth login plus a server-side check against an `admins` table; render the admin page on the server and redirect if unauthorized. **2–3 hours**

**F-05 No auth on booking API.** `GET /api/reservations` returns `select *` for every booking; `DELETE /api/reservations/{id}` deletes for anyone. Fix: an auth check at the top of every admin endpoint, remove the list endpoint (read on the server instead), and turn delete into a logged "cancelled" status change. **1 hour**

**F-06 Client-side pricing.** The page saves `price × people` as `total_price`; a tampered request can save ₩0. Fix: recompute the total on the server from the DB unit price and ignore any client value. **1 hour**

---

## 5. Details — Medium and Low

| ID | Problem | Fix | Effort |
|---|---|---|---|
| F-07 | "Check seats, then insert" runs as two steps, so two simultaneous requests both pass (race condition). | A DB trigger locks the class row (`select … for update`) and checks capacity. The DB must be the last line of defense. | 2 h |
| F-08 | -3 people, past dates and 3 a.m. slots are accepted. Date/time columns are `text`. | Server validation (1–10 people, today to +90 days, fixed slots, phone format) plus `date`/`time` types, `check` constraints, foreign keys and `not null`. | 2–3 h |
| F-09 | DB error messages and `error.details` go straight to users. | Generic messages for users, raw errors to server logs. | 30 min |
| F-11 | The public form accepts unlimited submissions. | First line: max 3 bookings per phone per day (server). Recommended next: bot check (e.g. Cloudflare Turnstile, free) or per-IP rate limits. | 1–2 h |
| F-10 | Admin list loads every booking; no indexes for the queries used. | 50 rows per page, select only needed columns, indexes on (class, date, time) and (phone, created_at). | 1 h |

---

## 6. Launch checklist

✅ Pass ❌ Fail ⚠️ Needs confirmation (dashboard setting, not visible in code). In a real review, ⚠️ items are checked from screenshots the client sends.

| Area | Item | Result | Related |
|---|---|---|---|
| Keys | No secret keys in the browser bundle | ❌ | F-01 |
| Keys | No `.env` in the repo, only `.env.example` | ❌ | F-02 |
| Keys | Any key that was ever exposed has been rotated | ❌ | F-01, F-02 |
| Access | RLS enabled on every table | ❌ | F-03 |
| Access | Public policies only on data meant to be public | ❌ | F-03 |
| Auth | Admin check happens on the server | ❌ | F-04 |
| Auth | Every admin API checks permissions | ❌ | F-05 |
| Data | Prices and permissions are decided by the server | ❌ | F-06 |
| Data | DB constraints exist (types, not null, ranges, foreign keys) | ❌ | F-07, F-08 |
| Data | Personal data is visible only to those who need it | ❌ | F-03, F-05 |
| Deploy | Production build finishes without errors | ✅ | — |
| Deploy | Server-only keys are set in hosting env without a public prefix | ⚠️ | F-01 |
| Spend cap | Supabase spend cap is on | ⚠️ | — |
| Spend cap | Hosting (e.g. Vercel) usage alerts or limits are set | ⚠️ | F-10, F-11 |
| Backups | You know your plan's backup coverage and keep separate dumps | ⚠️ | — |
| Monitoring | Server errors trigger an alert | ❌ | F-09 |
| Ops | Free-plan auto-pause rules for inactive projects are understood | ⚠️ | — |

---

## 7. Fix order and quote

Critical first, then High; related items are fixed together.

| Step | Bundle | Includes | Estimate |
|---|---|---|---|
| 0 | **Owner does this**: rotate key, take site offline, make repo private | "Do these today" | 10 min |
| 1 | Fix key and permission structure | F-01, F-02, F-03, F-09 | Half a day |
| 2 | Admin auth and server API | F-04, F-05, F-06 | Half a day |
| 3 | DB structure, capacity, validation | F-07, F-08, F-10, F-11 | Half a day |
| 4 | Spend caps, backups, alerts | Section 6 ⚠️/❌ items | 1–2 hours |

This report (Basic package) does not include fixes. You can fix things yourself or order fixes next.

- **Standard package**: deployment + DB structure review + 3 bug fixes + key exposure check → covers step 1
- **Premium package**: full pre-launch review + 5 bug fixes + 7 days of stabilization support → covers steps 1–4

---

## 8. Method and limits

- **Done**: read all code and SQL, inspected the production build output shipped to browsers, wrote reproduction steps for each risk.
- **Not done**: attacks or load tests against a live service, design/UX review, legal advice. Confirm legal duties on personal data with a professional.
- **Dashboard settings** (spend caps, backups, auth settings in Supabase/Vercel) are not in the code and are checked from client screenshots. I never ask for your passwords or keys.
- This report reflects the code as of the review date.

---

## Appendix. After the fix (`after/` in the demo repo)

The Basic package does not include fixes, but this sample ships a fixed version in `after/`.

| ID | Where it was fixed | How verified | Result |
|---|---|---|---|
| F-01 | `lib/supabase/server.ts` (server-only), `lib/supabase/browser.ts` (anon key only) | Searched `.next/static` after build for keys and the password | Not found |
| F-02 | `.gitignore`, `.env.example` | File list | No `.env` |
| F-03 | `supabase/migrations/0002_launch_fixes.sql` part 5 | SQL review | RLS on all tables; one public policy (read active classes) |
| F-04 | `lib/auth.ts`, `app/admin/page.tsx`, `app/login/page.tsx` | Code review | Server checks Auth user + `admins` |
| F-05 | `app/api/reservations/[id]/route.ts` | Code review | Auth check, then status change; list endpoint removed |
| F-06 | `app/api/reservations/route.ts`, `lib/validation.ts` | Automated tests | Client price ignored |
| F-07 | `0002_launch_fixes.sql` part 3, `check_capacity` trigger | SQL review | Locks class row, then checks capacity |
| F-08 | `lib/validation.ts`, `0002_launch_fixes.sql` part 1 | 9 automated tests | All pass |
| F-09 | `app/api/**` | Code review | Generic responses; raw errors logged on server |
| F-10 | `app/admin/page.tsx`, `0002_launch_fixes.sql` part 2 | Code review | 50 per page, 3 indexes |
| F-11 | `app/api/reservations/route.ts` | Code review | 3 per phone per 24 h (bot check left as a recommendation) |

In `after/`: `npm test` (9 passing), `npx tsc --noEmit` (0 errors) and `npx next build` (success) were verified. Applying the migrations to a real Supabase project was not done in this demo.

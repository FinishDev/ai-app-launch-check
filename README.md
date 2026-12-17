# AI App Launch Check — before / after demo

**[한국어 안내는 아래에 있습니다](#한국어)**

A worked example of a **launch readiness review** for an AI-built app (Next.js + Supabase).
The app was built with deliberate flaws that show up again and again in vibe-coded projects:
an admin database key shipped to the browser, Row Level Security turned off, a hard-coded admin password,
client-side pricing, overbooking under concurrency, and more.

> This is a demo. There is no real customer, key or personal data. The key in `before/.env` is fake.

| Folder | What's inside |
|---|---|
| [`report/`](report) | **The deliverable**: launch readiness report — [English (md)](report/launch-readiness-report.en.md) · [PDF](report/launch-readiness-report.en.pdf) / [한국어 (md)](report/launch-readiness-report.ko.md) · [PDF](report/launch-readiness-report.ko.pdf) |
| [`before/`](before) | The app as an AI tool produced it. Looks finished, is not safe to launch |
| [`after/`](after) | The same app with every finding fixed: server-only keys, RLS, Supabase Auth admin, server-side pricing and validation, DB-level capacity lock |

## Findings at a glance

| ID | Severity | Finding | Fixed in `after/` |
|---|---|---|---|
| F-01 | 🔴 Critical | Service role key exposed in the browser bundle (verified in build output) | Server-only client + anon key in browser |
| F-02 | 🔴 Critical | `.env` with keys committed | `.gitignore`, `.env.example` |
| F-03 | 🔴 Critical | RLS disabled: anyone can list names and phone numbers | `0002_launch_fixes.sql` |
| F-04 | 🟠 High | Admin password hard-coded in client code (verified in build output) | Supabase Auth + `admins` table, checked on server |
| F-05 | 🟠 High | Booking list/delete API without auth | Auth check, soft cancel |
| F-06 | 🟠 High | Price computed by the browser | Recomputed on server from DB price |
| F-07 | 🟡 Medium | Overbooking under concurrent requests | Trigger with row lock |
| F-08 | 🟡 Medium | No input validation, dates stored as text | Server validation + DB types and constraints |
| F-09 | 🟡 Medium | Raw DB errors shown to users | Generic messages, server logs |
| F-11 | 🟡 Medium | No abuse protection on the public form | 3 bookings per phone per day |
| F-10 | ⚪ Low | Admin list loads everything | Paging + indexes |

Plus an operations checklist (spend caps, backups, alerts) that lives outside the code.

## Verify it yourself

```bash
# 1) The leak: build before/ and search the browser bundle
cd before && npm install && npx next build
grep -rl "service-role-key" .next/static      # → found in app/page-*.js
grep -rl "admin1234" .next/static             # → found in app/admin/page-*.js

# 2) The fix: tests, type check and build in after/
cd ../after && npm install
npm test                                      # 9 passing
npx tsc --noEmit
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x SUPABASE_SERVICE_ROLE_KEY=x npx next build
grep -rl "service-role\|admin1234" .next/static || echo "clean"
```

Rebuild the report PDFs with `npm install && npm run report:pdf` (needs Edge or Chrome).

## Work with me

I'm a backend developer (6 years, Java/Spring) who reviews and finishes AI-built apps.
The Basic package is exactly this report for your app; fixes are available as the next step.

- Kmong (Korean): coming soon
- Fiverr (English): coming soon

---

## 한국어

AI 코딩 도구로 만든 앱(Next.js + Supabase)을 **출시 전에 진단한 견본**입니다.
바이브코딩 앱에서 자주 나오는 문제를 일부러 넣어 만들었습니다. 관리자용 DB 키가 브라우저로 내려가고, RLS가 꺼져 있고, 관리자 비밀번호가 코드에 들어 있고, 금액을 브라우저가 계산하고, 동시에 예약하면 정원을 넘는 문제 등입니다.

> 데모입니다. 실제 고객·키·개인정보는 없고 `before/.env`의 키도 가짜입니다.

| 폴더 | 내용 |
|---|---|
| [`report/`](report) | **납품물 견본**: 출시 전 진단 리포트 — [한국어(md)](report/launch-readiness-report.ko.md) · [PDF](report/launch-readiness-report.ko.pdf) |
| [`before/`](before) | AI가 만든 그대로의 앱. 다 된 것처럼 보이지만 출시하면 안 되는 상태 |
| [`after/`](after) | 리포트의 모든 항목을 고친 버전 |

크몽 기본 패키지는 이 리포트를 고객님 앱에 대해 만들어 드리는 것입니다(수정은 별도). 표준·프리미엄 패키지는 수정까지 포함합니다.

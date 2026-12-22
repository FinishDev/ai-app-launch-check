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
| [`after/`](after) | The same app with all 11 findings fixed in code: server-only keys, RLS, Supabase Auth admin, booking accepted by one DB function (price, per-phone limit and capacity checked under locks), server-side validation. Migrations tested on local PostgreSQL, not on a live Supabase project |

## Findings at a glance

| ID | Severity | Finding | Fixed in `after/` |
|---|---|---|---|
| F-01 | 🔴 Critical | Service role key exposed in the browser bundle (verified in build output) | Server-only client + anon key in browser |
| F-02 | 🔴 Critical | `.env` with keys committed | `.gitignore`, `.env.example` |
| F-03 | 🔴 Critical | RLS disabled: anyone can list names and phone numbers | `0002_launch_fixes.sql` |
| F-04 | 🟠 High | Admin password hard-coded in client code (verified in build output) | Supabase Auth + `admins` table, checked on server |
| F-05 | 🟠 High | Booking list/delete API without auth | Auth check, soft cancel |
| F-06 | 🟠 High | Price computed by the browser | Computed in the DB from the class price |
| F-07 | 🟡 Medium | Overbooking under concurrent requests | Trigger with row lock |
| F-08 | 🟡 Medium | No input validation, dates stored as text | Server validation + DB types and constraints |
| F-09 | 🟡 Medium | Raw DB errors shown to users | Generic messages, server logs |
| F-11 | 🟡 Medium | No abuse protection on the public form | 3 bookings per phone per day, enforced under a DB lock |
| F-10 | ⚪ Low | Admin list loads everything | Paging + indexes |

Plus an operations checklist (spend caps, backups, alerts) that lives outside the code.

After the fixes, the repository was cross-reviewed by a second AI tool (Codex CLI). It caught a race in the per-phone limit, impossible dates passing validation, and a leak check that searched for the wrong string; those are fixed too. See the report appendix.

## Verify it yourself

```bash
# 1) The leak: build before/ and search the browser bundle
cd before && npm install && npx next build
grep -rl "service-role-key" .next/static      # → found in app/page-*.js
grep -rl "admin1234" .next/static             # → found in app/admin/page-*.js

# 2) The fix: tests, type check and build in after/
cd ../after && npm install
npm test        # 21 passing: 13 unit tests (validation) + 8 DB tests (migrations on local PostgreSQL via PGlite)
npx tsc --noEmit
rm -rf .next
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=DEMO-ANON-public-key-1111 \
SUPABASE_SERVICE_ROLE_KEY=DEMO-SECRET-server-only-9f3c \
npx next build

# 3) The leak check: search the browser bundle for the exact values used in the build
grep -rqF "DEMO-ANON-public-key-1111" .next/static && echo "anon key found (expected: it is public)"
grep -rqF "DEMO-SECRET-server-only-9f3c" .next/static; case $? in
  0) echo "LEAK: service role key is in the browser bundle" ;;
  1) echo "clean: service role key not in the browser bundle" ;;
  *) echo "grep failed: check the path" ;;
esac
```

The DB tests do not reproduce truly simultaneous requests (single local connection); concurrency relies on the locks in the SQL.

Rebuild the report PDFs from the repository root: `npm install`, then `npm run report:pdf` (needs Edge or Chrome).

## Work with me

I'm a backend developer (6 years, Java/Spring) who reviews and finishes AI-built apps.
The Basic package is exactly this report for your app; fixes are available as the next step.

- Kmong (Korean): [AI로 만든 앱 출시 전 점검과 배포 및 오류 수정](https://kmong.com/gig/946975)
- Fiverr (English): [Fix and launch your vibe coded app](https://www.fiverr.com/finishdev/fix-and-launch-your-vibe-coded-app-built-with-lovable-bolt-or-cursor)

---

## 한국어

AI 코딩 도구로 만든 앱(Next.js + Supabase)을 **출시 전에 진단한 견본**입니다.
바이브코딩 앱에서 자주 나오는 문제를 일부러 넣어 만들었습니다. 관리자용 DB 키가 브라우저로 내려가고, RLS가 꺼져 있고, 관리자 비밀번호가 코드에 들어 있고, 금액을 브라우저가 계산하고, 동시에 예약하면 정원을 넘는 문제 등입니다.

> 데모입니다. 실제 고객·키·개인정보는 없고 `before/.env`의 키도 가짜입니다.

| 폴더 | 내용 |
|---|---|
| [`report/`](report) | **납품물 견본**: 출시 전 진단 리포트 — [한국어(md)](report/launch-readiness-report.ko.md) · [PDF](report/launch-readiness-report.ko.pdf) |
| [`before/`](before) | AI가 만든 그대로의 앱. 다 된 것처럼 보이지만 출시하면 안 되는 상태 |
| [`after/`](after) | 리포트의 11개 항목을 코드에서 고친 버전. 마이그레이션은 로컬 PostgreSQL(PGlite)에서 테스트했고 실제 Supabase 프로젝트에는 적용해 보지 않았습니다. 수정 후 다른 AI(Codex)로 교차 검토해 나온 문제도 반영했습니다 |

크몽 기본 패키지는 이 리포트를 고객님 앱에 대해 만들어 드리는 것입니다(수정은 별도). 표준·프리미엄 패키지는 수정까지 포함합니다.

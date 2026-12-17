# 공방 클래스 예약 (수정 후 / after)

> 데모용 샘플입니다. [진단 리포트](../report/launch-readiness-report.ko.md)의 F-01~F-11과, 수정 후 교차 검토(리포트 부록)에서 나온 문제를 코드에 반영한 버전입니다. 실제 Supabase 프로젝트에 적용해 보지는 않았습니다.

## 바뀐 점

| ID | 수정 | 파일 |
|---|---|---|
| F-01 | 브라우저는 anon 키만, service role 키는 서버 전용(`server-only`) | `lib/supabase/browser.ts`, `lib/supabase/server.ts` |
| F-02 | `.env*`를 git에서 제외, 값 없는 `.env.example`만 둠 | `.gitignore`, `.env.example` |
| F-03 | 모든 테이블 RLS(0001에서 테이블 만들자마자 켬), 공개 정책은 "활성 클래스 조회" 하나 | `supabase/migrations/0001_init.sql`, `0002_launch_fixes.sql` |
| F-04 | Supabase Auth 로그인 + `admins` 테이블을 서버에서 확인 | `lib/auth.ts`, `app/login`, `app/admin` |
| F-05 | 관리자 API 권한 확인, 삭제 대신 취소 상태, 목록 API 제거 | `app/api/reservations/[id]/route.ts` |
| F-06 | 금액은 DB 함수 `create_reservation`이 클래스 행을 잠근 채 단가로 계산 | `0002_launch_fixes.sql`, `app/api/reservations/route.ts` |
| F-07 | 클래스 행을 잠그고 정원을 확인하는 트리거 | `0002_launch_fixes.sql` |
| F-08 | 서버 입력 검증(자료형, 달력에 없는 날짜, 오늘 지난 시간대) + `date`/`time` 타입·제약 | `lib/validation.ts`, `0002_launch_fixes.sql` |
| F-09 | 사용자에게는 일반 문구, 원문은 서버 로그. 조회 실패를 빈 목록으로 보여 주지 않음 | `app/api/**`, `app/page.tsx`, `app/admin/page.tsx` |
| F-10 | 50건씩 페이지 나눔(날짜·시간·id 순), 인덱스 3개 | `app/admin/page.tsx`, `0002_launch_fixes.sql` |
| F-11 | 같은 번호 24시간 3건 제한. DB 함수가 번호별 잠금 후 확인·저장 | `0002_launch_fixes.sql` |

## 실행

```bash
cp .env.example .env.local   # 값 채우기
npm install
npm test          # 21개: 입력 검증 단위 테스트 13개 + 마이그레이션을 로컬 PostgreSQL(PGlite)에 적용하는 DB 테스트 8개
npm run dev
```

Supabase에서 `supabase/migrations/0001_init.sql` → `0002_launch_fixes.sql` 순서로 실행하고,
관리자로 쓸 계정을 Auth에서 만든 뒤 `insert into admins (user_id) values ('<그 계정의 id>');`를 실행합니다.

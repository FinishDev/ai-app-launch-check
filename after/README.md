# 공방 클래스 예약 (수정 후 / after)

> 데모용 샘플입니다. [진단 리포트](../report/launch-readiness-report.ko.md)의 F-01~F-11을 모두 반영한 버전입니다.

## 바뀐 점

| ID | 수정 | 파일 |
|---|---|---|
| F-01 | 브라우저는 anon 키만, service role 키는 서버 전용(`server-only`) | `lib/supabase/browser.ts`, `lib/supabase/server.ts` |
| F-02 | `.env*`를 git에서 제외, 값 없는 `.env.example`만 둠 | `.gitignore`, `.env.example` |
| F-03 | 모든 테이블 RLS, 공개 정책은 "활성 클래스 조회" 하나 | `supabase/migrations/0002_launch_fixes.sql` |
| F-04 | Supabase Auth 로그인 + `admins` 테이블을 서버에서 확인 | `lib/auth.ts`, `app/login`, `app/admin` |
| F-05 | 관리자 API 권한 확인, 삭제 대신 취소 상태, 목록 API 제거 | `app/api/reservations/[id]/route.ts` |
| F-06 | 금액은 서버가 DB 단가로 계산 | `app/api/reservations/route.ts`, `lib/validation.ts` |
| F-07 | 클래스 행을 잠그고 정원을 확인하는 트리거 | `0002_launch_fixes.sql` |
| F-08 | 서버 입력 검증 + `date`/`time` 타입·제약 | `lib/validation.ts`, `0002_launch_fixes.sql` |
| F-09 | 사용자에게는 일반 문구, 원문은 서버 로그 | `app/api/**` |
| F-10 | 50건씩 페이지 나눔, 인덱스 3개 | `app/admin/page.tsx`, `0002_launch_fixes.sql` |
| F-11 | 같은 번호 24시간 3건 제한 | `app/api/reservations/route.ts` |

## 실행

```bash
cp .env.example .env.local   # 값 채우기
npm install
npm test          # 입력 검증·금액 계산 테스트 9개
npm run dev
```

Supabase에서 `supabase/migrations/0001_init.sql` → `0002_launch_fixes.sql` 순서로 실행하고,
관리자로 쓸 계정을 Auth에서 만든 뒤 `insert into admins (user_id) values ('<그 계정의 id>');`를 실행합니다.

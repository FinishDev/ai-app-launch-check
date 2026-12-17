// 마이그레이션 SQL을 진짜 PostgreSQL(PGlite, 메모리 안에서 도는 WASM 빌드)에 적용해 확인한다.
// Supabase 전용 객체(auth.users, anon·authenticated·service_role 역할)는 최소한으로 흉내 낸다.
// 한계: PGlite는 연결이 하나라서 "동시에 들어온 두 요청"은 여기서 재현하지 않는다. 그 부분은 잠금(SQL)으로 보장한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const sql = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const BEFORE_0001 = sql("../../before/supabase/migrations/0001_init.sql");
const AFTER_0001 = sql("../supabase/migrations/0001_init.sql");
const AFTER_0002 = sql("../supabase/migrations/0002_launch_fixes.sql");

const SUPABASE_STUB = `
  create role anon; create role authenticated; create role service_role;
  create schema auth; create table auth.users (id uuid primary key);
`;

async function freshDb(first0001: string) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await db.exec(first0001);
  await db.exec(AFTER_0002);
  return db;
}

async function book(db: PGlite, over: Partial<{ classId: number; people: number; phone: string; date: string; time: string }> = {}) {
  const a = { classId: 1, people: 2, phone: "01012345678", date: "2026-12-20", time: "14:00", ...over };
  const r = await db.query<{ reservation_id: number; total_price: number }>(
    "select * from create_reservation($1, $2, $3, $4, $5, $6)",
    [a.classId, a.date, a.time, a.people, "홍길동", a.phone],
  );
  return r.rows[0];
}

async function rlsOn(db: PGlite) {
  const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
    "select relname, relrowsecurity from pg_class where relname in ('classes', 'reservations', 'admins') order by relname",
  );
  return Object.fromEntries(r.rows.map((x) => [x.relname, x.relrowsecurity]));
}

test("새로 설치: 0001만 실행한 시점에도 RLS가 켜져 있다 (A-08)", async () => {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await db.exec(AFTER_0001);
  assert.deepEqual(await rlsOn(db), { classes: true, reservations: true });
});

test("기존 앱 업그레이드: 원래 0001(RLS 끔) 위에 0002를 실행하면 세 테이블 모두 RLS (F-03)", async () => {
  const db = await freshDb(BEFORE_0001);
  assert.deepEqual(await rlsOn(db), { admins: true, classes: true, reservations: true });
});

test("접수 함수는 DB 단가로 금액을 계산해 저장한다 (F-06)", async () => {
  const db = await freshDb(AFTER_0001);
  const r = await book(db, { classId: 1, people: 2 });
  assert.equal(r.total_price, 90000);
});

test("같은 번호는 24시간에 3건까지, 4번째는 PHONE_LIMIT (F-11, A-01)", async () => {
  const db = await freshDb(AFTER_0001);
  for (const time of ["10:00", "14:00", "19:00"]) await book(db, { time, people: 1 });
  await assert.rejects(book(db, { date: "2026-12-21", people: 1 }), /PHONE_LIMIT/);
  await book(db, { phone: "01099998888", people: 1 }); // 다른 번호는 된다
});

test("비활성 클래스와 없는 클래스는 CLASS_NOT_FOUND (A-07)", async () => {
  const db = await freshDb(AFTER_0001);
  await db.exec("update classes set active = false where id = 2");
  await assert.rejects(book(db, { classId: 2 }), /CLASS_NOT_FOUND/);
  await assert.rejects(book(db, { classId: 999 }), /CLASS_NOT_FOUND/);
});

test("정원을 넘으면 CAPACITY_EXCEEDED, 취소한 자리는 다시 열린다 (F-07)", async () => {
  const db = await freshDb(AFTER_0001);
  await book(db, { people: 5, phone: "01011112222" });
  await assert.rejects(book(db, { people: 2, phone: "01033334444" }), /CAPACITY_EXCEEDED/);
  await db.exec("update reservations set status = 'cancelled' where phone = '01011112222'");
  await book(db, { people: 2, phone: "01033334444" });
});

test("DB 제약: 존재하지 않는 날짜와 범위를 벗어난 인원은 저장되지 않는다 (F-08)", async () => {
  const db = await freshDb(AFTER_0001);
  await assert.rejects(book(db, { date: "2027-02-30" }));
  await assert.rejects(book(db, { people: 11 }));
});

test("공개 역할(anon·authenticated)은 접수 함수를 직접 부를 수 없다", async () => {
  const db = await freshDb(AFTER_0001);
  const r = await db.query<{ anon: boolean; authed: boolean; service: boolean }>(`
    select has_function_privilege('anon', 'create_reservation(bigint, date, time, int, text, text)', 'execute') as anon,
           has_function_privilege('authenticated', 'create_reservation(bigint, date, time, int, text, text)', 'execute') as authed,
           has_function_privilege('service_role', 'create_reservation(bigint, date, time, int, text, text)', 'execute') as service`);
  assert.deepEqual(r.rows[0], { anon: false, authed: false, service: true });
});

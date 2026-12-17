import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calcTotalPrice, isRealDate, nowTimeInSeoul, parsePage, todayInSeoul, validateReservation,
} from "../lib/validation.ts";

// 2026-12-17 12:00 (한국 시간)
const NOW = new Date("2026-12-17T03:00:00Z");
const valid = {
  classId: 1, date: "2026-12-20", time: "14:00", people: 2, name: "홍길동", phone: "010-1234-5678",
};

test("정상 입력은 통과하고 전화번호는 숫자만 남긴다", () => {
  const r = validateReservation(valid, NOW);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.value.phone, "01012345678");
});

test("클라이언트가 보낸 금액 필드는 결과에 들어가지 않는다 (F-06)", () => {
  const r = validateReservation({ ...valid, total_price: 0 }, NOW);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal("total_price" in r.value, false);
});

test("음수·0·소수·과다 인원은 막는다 (F-08)", () => {
  for (const people of [-1, 0, 1.5, 11, "abc"]) {
    assert.equal(validateReservation({ ...valid, people }, NOW).ok, false, String(people));
  }
});

test("지난 날짜와 90일 넘는 날짜는 막는다 (F-08)", () => {
  assert.equal(validateReservation({ ...valid, date: "2026-12-16" }, NOW).ok, false);
  assert.equal(validateReservation({ ...valid, date: "2027-03-17" }, NOW).ok, true);
  assert.equal(validateReservation({ ...valid, date: "2027-03-18" }, NOW).ok, false);
  assert.equal(validateReservation({ ...valid, date: "2026-13-01" }, NOW).ok, false);
});

test("달력에 없는 날짜는 막고 윤년 2월 29일은 받는다 (A-03)", () => {
  for (const date of ["2027-02-29", "2027-02-30", "2027-04-31", "2027-00-10"]) {
    assert.equal(isRealDate(date), false, date);
    assert.equal(validateReservation({ ...valid, date }, NOW).ok, false, date);
  }
  assert.equal(isRealDate("2028-02-29"), true);
  assert.equal(isRealDate("2027-01-31"), true);
});

test("오늘 이미 시작한 시간대는 막고, 오늘 남은 시간대는 받는다 (A-04)", () => {
  // 한국 시간 12:00 기준: 10:00 지남, 14:00 남음
  assert.equal(validateReservation({ ...valid, date: "2026-12-17", time: "10:00" }, NOW).ok, false);
  assert.equal(validateReservation({ ...valid, date: "2026-12-17", time: "14:00" }, NOW).ok, true);
  const evening = new Date("2026-12-17T11:00:00Z"); // 20:00 한국 시간
  assert.equal(validateReservation({ ...valid, date: "2026-12-17", time: "19:00" }, evening).ok, false);
});

test("정해진 시간대 밖은 막는다", () => {
  assert.equal(validateReservation({ ...valid, time: "03:00" }, NOW).ok, false);
});

test("이름 길이와 전화번호 형식을 확인한다", () => {
  assert.equal(validateReservation({ ...valid, name: "  " }, NOW).ok, false);
  assert.equal(validateReservation({ ...valid, name: "가".repeat(31) }, NOW).ok, false);
  assert.equal(validateReservation({ ...valid, phone: "02-123-4567" }, NOW).ok, false);
});

test("자료형이 다른 값은 바꿔 받지 않고 막는다 (A-05)", () => {
  const cases: Record<string, unknown>[] = [
    { people: true }, { people: "2" }, { classId: [1] }, { classId: "1" }, { classId: 2 ** 60 },
    { name: {} }, { name: ["홍길동"] }, { time: ["14:00"] }, { date: ["2026-12-20"] }, { phone: 1012345678 },
  ];
  for (const over of cases) {
    assert.equal(validateReservation({ ...valid, ...over }, NOW).ok, false, JSON.stringify(over));
  }
});

test("객체가 아닌 입력(null·문자열·배열)도 예외 없이 오류로 돌려준다", () => {
  assert.equal(validateReservation(null, NOW).ok, false);
  assert.equal(validateReservation("x", NOW).ok, false);
  assert.equal(validateReservation([valid], NOW).ok, false);
});

test("금액은 DB 단가 × 인원", () => {
  assert.equal(calcTotalPrice(45000, 2), 90000);
  assert.throws(() => calcTotalPrice(-1, 2));
});

test("한국 시간 기준 날짜·시각: UTC 15시는 다음 날 0시", () => {
  assert.equal(todayInSeoul(new Date("2026-12-17T15:00:00Z")), "2026-12-18");
  assert.equal(todayInSeoul(new Date("2026-12-17T14:59:00Z")), "2026-12-17");
  assert.equal(nowTimeInSeoul(new Date("2026-12-17T14:59:00Z")), "23:59");
});

test("관리자 목록 쪽 번호는 양의 정수만 (A-10)", () => {
  assert.equal(parsePage(undefined), 1);
  assert.equal(parsePage("3"), 3);
  for (const raw of ["0", "-1", "1.5", "Infinity", "abc", "1e3", ""]) assert.equal(parsePage(raw), 1, raw);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTotalPrice, todayInSeoul, validateReservation } from "../lib/validation.ts";

const TODAY = "2026-12-17";
const valid = {
  classId: 1, date: "2026-12-20", time: "14:00", people: 2, name: "홍길동", phone: "010-1234-5678",
};

test("정상 입력은 통과하고 전화번호는 숫자만 남긴다", () => {
  const r = validateReservation(valid, TODAY);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.value.phone, "01012345678");
});

test("클라이언트가 보낸 금액 필드는 결과에 들어가지 않는다 (F-06)", () => {
  const r = validateReservation({ ...valid, total_price: 0 }, TODAY);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal("total_price" in r.value, false);
});

test("음수·0·소수·과다 인원은 막는다 (F-08)", () => {
  for (const people of [-1, 0, 1.5, 11, "abc"]) {
    assert.equal(validateReservation({ ...valid, people }, TODAY).ok, false, String(people));
  }
});

test("지난 날짜와 90일 넘는 날짜는 막는다 (F-08)", () => {
  assert.equal(validateReservation({ ...valid, date: "2026-12-16" }, TODAY).ok, false);
  assert.equal(validateReservation({ ...valid, date: "2027-03-17" }, TODAY).ok, true);
  assert.equal(validateReservation({ ...valid, date: "2027-03-18" }, TODAY).ok, false);
  assert.equal(validateReservation({ ...valid, date: "2026-13-01" }, TODAY).ok, false);
});

test("정해진 시간대 밖은 막는다", () => {
  assert.equal(validateReservation({ ...valid, time: "03:00" }, TODAY).ok, false);
});

test("이름 길이와 전화번호 형식을 확인한다", () => {
  assert.equal(validateReservation({ ...valid, name: "  " }, TODAY).ok, false);
  assert.equal(validateReservation({ ...valid, name: "가".repeat(31) }, TODAY).ok, false);
  assert.equal(validateReservation({ ...valid, phone: "02-123-4567" }, TODAY).ok, false);
});

test("객체가 아닌 입력도 예외 없이 오류로 돌려준다", () => {
  assert.equal(validateReservation(null, TODAY).ok, false);
  assert.equal(validateReservation("x", TODAY).ok, false);
});

test("금액은 DB 단가 × 인원", () => {
  assert.equal(calcTotalPrice(45000, 2), 90000);
  assert.throws(() => calcTotalPrice(-1, 2));
});

test("한국 시간 기준 날짜: UTC 15시는 다음 날", () => {
  assert.equal(todayInSeoul(new Date("2026-12-17T15:00:00Z")), "2026-12-18");
  assert.equal(todayInSeoul(new Date("2026-12-17T14:59:00Z")), "2026-12-17");
});

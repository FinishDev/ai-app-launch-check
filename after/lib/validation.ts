// 외부 의존성 없는 순수 함수 (tests/validation.test.ts 에서 그대로 테스트한다)

export const TIME_SLOTS = ["10:00", "14:00", "19:00"] as const;
export const MAX_PEOPLE = 10;
export const MAX_DAYS_AHEAD = 90;

export type ReservationInput = {
  classId: number;
  date: string; // YYYY-MM-DD
  time: (typeof TIME_SLOTS)[number];
  people: number;
  name: string;
  phone: string; // 숫자만 (01012345678)
};

export type ValidationResult =
  | { ok: true; value: ReservationInput }
  | { ok: false; errors: string[] };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_RE = /^01[016789]\d{7,8}$/;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** today는 서버 기준 날짜(YYYY-MM-DD, 한국 시간). 테스트에서 고정값을 넣을 수 있게 인자로 받는다. */
export function validateReservation(raw: unknown, today: string): ValidationResult {
  const errors: string[] = [];
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  const classId = Number(body.classId);
  if (!Number.isInteger(classId) || classId <= 0) errors.push("클래스를 선택해 주세요.");

  const date = String(body.date ?? "");
  const dateValid = DATE_RE.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`));
  if (!dateValid) errors.push("날짜 형식이 올바르지 않아요.");
  else if (date < today) errors.push("지난 날짜는 예약할 수 없어요.");
  else if (date > addDays(today, MAX_DAYS_AHEAD)) errors.push(`${MAX_DAYS_AHEAD}일 이내로만 예약할 수 있어요.`);

  const time = String(body.time ?? "");
  if (!(TIME_SLOTS as readonly string[]).includes(time)) errors.push("예약 가능한 시간이 아니에요.");

  const people = Number(body.people);
  if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE)
    errors.push(`인원은 1~${MAX_PEOPLE}명이에요.`);

  const name = String(body.name ?? "").trim();
  if (name.length < 1 || name.length > 30) errors.push("이름은 1~30자로 적어 주세요.");

  const phone = String(body.phone ?? "").replace(/[\s-]/g, "");
  if (!PHONE_RE.test(phone)) errors.push("휴대폰 번호를 확인해 주세요.");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { classId, date, time: time as ReservationInput["time"], people, name, phone },
  };
}

/** 금액은 항상 서버에서 DB 가격으로 계산한다. 클라이언트가 보낸 금액은 쓰지 않는다. */
export function calcTotalPrice(unitPrice: number, people: number): number {
  if (!Number.isInteger(unitPrice) || unitPrice < 0) throw new Error("invalid price");
  return unitPrice * people;
}

/** 한국 시간 기준 오늘 날짜 */
export function todayInSeoul(now = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

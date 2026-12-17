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
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 달력에 실제로 있는 날짜인가. JS는 2월 30일을 3월 2일로 넘겨 버리므로 되돌려 비교한다. */
export function isRealDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const t = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === date;
}

/** 한국 시간 기준 오늘 날짜 */
export function todayInSeoul(now = new Date()): string {
  return new Date(now.getTime() + SEOUL_OFFSET_MS).toISOString().slice(0, 10);
}

/** 한국 시간 기준 지금 시각 (HH:MM) */
export function nowTimeInSeoul(now = new Date()): string {
  return new Date(now.getTime() + SEOUL_OFFSET_MS).toISOString().slice(11, 16);
}

/**
 * now는 서버 시각. 테스트에서 고정값을 넣을 수 있게 인자로 받는다.
 * JSON에서 온 값은 자료형부터 확인한다. "2"·true·[1] 같은 값을 숫자로 바꿔 받지 않는다.
 */
export function validateReservation(raw: unknown, now: Date): ValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: ["요청 형식이 올바르지 않아요."] };
  }
  const body = raw as Record<string, unknown>;
  const errors: string[] = [];
  const today = todayInSeoul(now);

  const classId = body.classId;
  if (typeof classId !== "number" || !Number.isSafeInteger(classId) || classId <= 0)
    errors.push("클래스를 선택해 주세요.");

  const date = body.date;
  if (typeof date !== "string" || !isRealDate(date)) errors.push("날짜 형식이 올바르지 않아요.");
  else if (date < today) errors.push("지난 날짜는 예약할 수 없어요.");
  else if (date > addDays(today, MAX_DAYS_AHEAD)) errors.push(`${MAX_DAYS_AHEAD}일 이내로만 예약할 수 있어요.`);

  const time = body.time;
  if (typeof time !== "string" || !(TIME_SLOTS as readonly string[]).includes(time))
    errors.push("예약 가능한 시간이 아니에요.");
  else if (date === today && time <= nowTimeInSeoul(now))
    errors.push("이미 시작한 시간은 예약할 수 없어요.");

  const people = body.people;
  if (typeof people !== "number" || !Number.isInteger(people) || people < 1 || people > MAX_PEOPLE)
    errors.push(`인원은 1~${MAX_PEOPLE}명이에요.`);

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 1 || name.length > 30) errors.push("이름은 1~30자로 적어 주세요.");

  const phone = typeof body.phone === "string" ? body.phone.replace(/[\s-]/g, "") : "";
  if (!PHONE_RE.test(phone)) errors.push("휴대폰 번호를 확인해 주세요.");

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      classId: classId as number,
      date: date as string,
      time: time as ReservationInput["time"],
      people: people as number,
      name,
      phone,
    },
  };
}

/** 금액은 항상 서버에서 DB 가격으로 계산한다. 클라이언트가 보낸 금액은 쓰지 않는다. (실제 저장 금액은 DB 함수가 같은 식으로 계산) */
export function calcTotalPrice(unitPrice: number, people: number): number {
  if (!Number.isInteger(unitPrice) || unitPrice < 0) throw new Error("invalid price");
  return unitPrice * people;
}

/** 관리자 목록의 ?page= 값. 양의 정수만 받고 나머지는 1쪽. */
export function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.max(1, Number(raw));
}

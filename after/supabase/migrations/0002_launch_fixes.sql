-- 출시 전 진단(F-03, F-06, F-07, F-08, F-10, F-11)에 따른 수정
-- 실행 전: 기존 예약의 date/time 이 'YYYY-MM-DD' / 'HH:MM' 형식인지, 전화번호가 숫자만인지 먼저 정리한다.

-- 0) RLS 먼저 (F-03): 아래 데이터 정리·타입 변경이 실패해 중간에 멈춰도 공개 키로는 접근할 수 없게 맨 앞에서 켠다.
--    정책이 아직 없으므로 이 시점부터 공개 키로는 아무것도 못 한다. 공개 정책은 맨 끝에서 하나만 연다.
alter table classes enable row level security;
alter table reservations enable row level security;

-- 1) 타입·필수값·범위 (F-08: DB가 마지막 방어선)
alter table classes
  alter column name set not null,
  alter column price set not null,
  alter column capacity set not null,
  add column active boolean not null default true,
  add constraint classes_price_check check (price >= 0),
  add constraint classes_capacity_check check (capacity between 1 and 50);

alter table reservations
  alter column date type date using date::date,
  alter column time type time using time::time,
  alter column class_id set not null,
  alter column date set not null,
  alter column time set not null,
  alter column people set not null,
  alter column name set not null,
  alter column phone set not null,
  alter column total_price set not null,
  alter column created_at set not null,
  add column status text not null default 'confirmed',
  add column cancelled_at timestamptz,
  add constraint reservations_class_fk foreign key (class_id) references classes (id),
  add constraint reservations_people_check check (people between 1 and 10),
  add constraint reservations_price_check check (total_price >= 0),
  add constraint reservations_name_check check (char_length(name) between 1 and 30),
  add constraint reservations_phone_check check (phone ~ '^01[016789][0-9]{7,8}$'),
  add constraint reservations_status_check check (status in ('confirmed', 'cancelled'));

-- 2) 조회 성능 (F-10): 정원 계산, 번호별 접수 제한, 관리자 목록
create index reservations_slot_idx on reservations (class_id, date, time) where status = 'confirmed';
create index reservations_phone_created_idx on reservations (phone, created_at);
create index reservations_date_idx on reservations (date desc, time desc, id desc);

-- 3) 정원 초과 방지 (F-07): 같은 클래스의 예약은 한 번에 하나씩 확인한다
create or replace function check_capacity() returns trigger
language plpgsql as $$
declare
  cap int;
  booked int;
begin
  if new.status <> 'confirmed' then
    return new;
  end if;

  -- 클래스 행을 잠가서 동시에 들어온 예약이 서로의 결과를 보고 판단하게 한다
  select capacity into cap from classes where id = new.class_id for update;
  if cap is null then
    raise exception 'CLASS_NOT_FOUND';
  end if;

  select coalesce(sum(people), 0) into booked
  from reservations
  where class_id = new.class_id
    and date = new.date
    and time = new.time
    and status = 'confirmed'
    and id <> new.id;

  if booked + new.people > cap then
    raise exception 'CAPACITY_EXCEEDED';
  end if;
  return new;
end;
$$;

create trigger reservations_check_capacity
  before insert or update of class_id, date, time, people, status on reservations
  for each row execute function check_capacity();

-- 4) 예약 접수를 DB 함수 하나로 (F-06, F-11): 번호별 제한 확인, 클래스 확인, 금액 계산, 저장을 한 트랜잭션에서 한다.
--    API가 건수를 따로 세고 따로 저장하면, 동시에 들어온 요청이 둘 다 "아직 2건"을 보고 통과한다.
create or replace function create_reservation(
  p_class_id bigint, p_date date, p_time time, p_people int, p_name text, p_phone text
) returns table (reservation_id bigint, total_price int)
language plpgsql
set search_path = public
as $$
#variable_conflict use_column
declare
  v_price int;
  v_recent int;
begin
  -- 같은 번호의 접수는 한 번에 하나씩 처리한다 (트랜잭션이 끝나면 잠금이 자동으로 풀린다)
  perform pg_advisory_xact_lock(hashtextextended('reservation-phone:' || p_phone, 0));

  select count(*) into v_recent
  from reservations r
  where r.phone = p_phone
    and r.created_at > now() - interval '24 hours';
  if v_recent >= 3 then
    raise exception 'PHONE_LIMIT';
  end if;

  -- 클래스 행을 잠근 뒤 활성 여부와 단가를 읽는다. 그 사이에 비활성화·가격 변경이 끼어들지 못한다.
  select c.price into v_price from classes c where c.id = p_class_id and c.active for update;
  if not found then
    raise exception 'CLASS_NOT_FOUND';
  end if;

  -- 정원은 위 트리거가 같은 트랜잭션 안에서 확인한다
  return query
    insert into reservations (class_id, date, time, people, name, phone, total_price)
    values (p_class_id, p_date, p_time, p_people, p_name, p_phone, v_price * p_people)
    returning reservations.id, reservations.total_price;
end;
$$;

revoke execute on function create_reservation(bigint, date, time, int, text, text) from public, anon, authenticated;
grant execute on function create_reservation(bigint, date, time, int, text, text) to service_role;

-- 5) 관리자 목록 (F-04, F-05): Supabase Auth 사용자 중 여기 있는 사람만 관리자
create table admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table admins enable row level security;

-- 6) 공개 정책 (F-03): 공개 키로는 활성 클래스 목록만 읽을 수 있다
create policy "공개: 활성 클래스 조회" on classes
  for select to anon, authenticated
  using (active);

-- reservations, admins 에는 anon/authenticated 정책을 만들지 않는다 = 공개 키로는 읽기·쓰기 모두 불가.
-- 예약 접수와 관리자 조회는 서버(API·서버 컴포넌트)에서 검증·권한 확인 후 service role 로만 한다.

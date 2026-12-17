-- 출시 전 진단(F-03, F-07, F-08, F-10)에 따른 수정
-- 실행 전: 기존 예약의 date/time 이 'YYYY-MM-DD' / 'HH:MM' 형식인지, 전화번호가 숫자만인지 먼저 정리한다.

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
create index reservations_date_idx on reservations (date desc);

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

-- 4) 관리자 목록 (F-04, F-05): Supabase Auth 사용자 중 여기 있는 사람만 관리자
create table admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 5) RLS (F-03): 공개 키로는 활성 클래스 목록만 읽을 수 있다
alter table classes enable row level security;
alter table reservations enable row level security;
alter table admins enable row level security;

create policy "공개: 활성 클래스 조회" on classes
  for select to anon, authenticated
  using (active);

-- reservations, admins 에는 anon/authenticated 정책을 만들지 않는다 = 공개 키로는 읽기·쓰기 모두 불가.
-- 예약 접수와 관리자 조회는 서버(API·서버 컴포넌트)에서 검증·권한 확인 후 service role 로만 한다.

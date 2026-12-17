-- 클래스 목록
create table classes (
  id bigint generated always as identity primary key,
  name text,
  price int,
  capacity int
);

-- 예약
create table reservations (
  id bigint generated always as identity primary key,
  class_id bigint,
  date text,
  time text,
  people int,
  name text,
  phone text,
  total_price int,
  created_at timestamptz default now()
);

-- RLS 켜니까 예약이 안 들어가서 일단 끔
alter table classes disable row level security;
alter table reservations disable row level security;

insert into classes (name, price, capacity) values
  ('도자기 원데이 클래스', 45000, 6),
  ('가죽 카드지갑 만들기', 38000, 8),
  ('향초 만들기', 30000, 10);

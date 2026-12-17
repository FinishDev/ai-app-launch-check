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

-- (수정) 원래 이 자리에서 RLS를 껐다("RLS 켜니까 예약이 안 들어가서 일단 끔").
-- 새로 설치할 때는 RLS가 꺼진 구간이 없도록 테이블을 만들자마자 켠다. 정책이 없으므로 공개 키로는 아무것도 못 한다.
-- 이미 0001을 원래대로 실행한 앱은 0002가 맨 앞에서 RLS를 켠다.
alter table classes enable row level security;
alter table reservations enable row level security;

insert into classes (name, price, capacity) values
  ('도자기 원데이 클래스', 45000, 6),
  ('가죽 카드지갑 만들기', 38000, 8),
  ('향초 만들기', 30000, 10);

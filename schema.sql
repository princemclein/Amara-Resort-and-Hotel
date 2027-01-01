create schema if not exists amara;
revoke all on schema amara from public;
create table if not exists amara.rooms (
 id integer primary key, title text not null, capacity integer not null, rate integer not null check(rate>0)
);
create table if not exists amara.stays (
 ref uuid primary key, room integer references amara.rooms not null,
 arrival date not null, departure date not null check(departure>arrival),
 guests integer not null, guest text not null, email text not null,
 rate integer not null, maintenance boolean not null default false,
 cancelled boolean not null default false,
 exclude using gist (int4range(room,room,'[]') with &&, daterange(arrival,departure) with &&) where (not cancelled)
);
-- Existing reservations were confirmed immediately under the previous workflow.
alter table amara.stays add column if not exists confirmed boolean not null default true;
alter table amara.stays add column if not exists checked_in boolean not null default false;
alter table amara.rooms enable row level security;
alter table amara.stays enable row level security;
insert into amara.rooms values
(1,'Garden Terrace',2,6800),(2,'Ocean Suite',2,9200),(3,'Family Villa',4,14500)
on conflict do nothing;

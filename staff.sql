-- Provision staff by Supabase Auth user ID only. The web role cannot grant access.
create table if not exists amara.staff (
 user_id uuid primary key
);
create table if not exists amara.staff_sessions (
 digest text primary key,
 user_id uuid not null references amara.staff on delete cascade,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 pending jsonb
);
create index if not exists staff_session_expiry on amara.staff_sessions(expires_at);
create index if not exists staff_session_user on amara.staff_sessions(user_id);
create table if not exists amara.login_limits (
 bucket text primary key, attempts integer not null, reset_at timestamptz not null
);
create index if not exists login_limit_expiry on amara.login_limits(reset_at);
create table if not exists amara.login_events (
 happened_at timestamptz not null default now(), event text not null,
 source_hash text not null, user_id uuid
);
create index if not exists login_time on amara.login_events(happened_at);
alter table amara.staff enable row level security;
alter table amara.staff_sessions enable row level security;
alter table amara.login_events enable row level security;
alter table amara.login_limits enable row level security;
revoke all on amara.staff,amara.staff_sessions,amara.login_events,amara.login_limits from public;

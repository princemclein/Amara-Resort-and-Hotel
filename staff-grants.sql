-- Supabase only. Apply as the owner after staff.sql.
alter table amara.staff add constraint staff_auth_user foreign key(user_id) references auth.users(id) on delete cascade;
grant select on amara.staff to amara_app;
grant select,insert,update,delete on amara.staff_sessions,amara.login_limits to amara_app;
grant insert on amara.login_events to amara_app;
create policy staff_lookup on amara.staff for select to amara_app using (true);
create policy staff_sessions_app on amara.staff_sessions for all to amara_app using (true) with check (true);
create policy login_limits_app on amara.login_limits for all to amara_app using (true) with check (true);
create policy login_log_append on amara.login_events for insert to amara_app with check (true);

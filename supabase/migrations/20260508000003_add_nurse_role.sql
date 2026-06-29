-- ============================================================
-- Add nurse role to role_permissions
-- ============================================================

insert into public.role_permissions (role, permissions)
values (
  'nurse',
  '{"ot":[1,0],"pt":[1,0],"st":[0,0],"basic":[1,1],"social":[0,0],"medical":[1,1],"academic":[1,0],"behavior":[1,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}'
)
on conflict (role) do update set permissions = excluded.permissions;

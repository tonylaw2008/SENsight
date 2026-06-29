-- ============================================================
-- Update default role permissions for all roles
-- ============================================================

-- 1. Insert or update the permissions based on the new defaults
insert into public.role_permissions (role, permissions) values
('admin', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('assistant_principal', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('class_teacher', '{"ot":[1,0],"pt":[1,0],"st":[1,0],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('demo_admin', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('janitor', '{"ot":[0,0],"pt":[0,0],"st":[0,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[0,0],"behavior":[0,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}'),
('ot', '{"ot":[1,1],"pt":[1,0],"st":[1,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('principal', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('pt', '{"ot":[1,0],"pt":[1,1],"st":[1,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('social_worker', '{"ot":[1,0],"pt":[1,0],"st":[1,0],"basic":[1,0],"social":[1,1],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,0],"transport":[0,0],"game_therapy":[1,0]}'),
('st', '{"ot":[1,0],"pt":[1,0],"st":[1,1],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('subject_head', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[0,0],"medical":[0,0],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[0,0],"game_therapy":[1,1]}'),
('subject_teacher', '{"ot":[1,0],"pt":[1,0],"st":[1,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,1],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('ta', '{"ot":[0,0],"pt":[0,0],"st":[0,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[0,0],"behavior":[0,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}'),
('nurse', '{"ot":[1,0],"pt":[1,0],"st":[0,0],"basic":[1,1],"social":[0,0],"medical":[1,1],"academic":[1,0],"behavior":[1,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}'),
('vice_principal', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}')
on conflict (role) do update set permissions = excluded.permissions;

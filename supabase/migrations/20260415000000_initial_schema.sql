-- ============================================================
-- Merged Initial Schema
-- Timestamp: 20260415000000
-- ============================================================


-- --- Migration: 20260409000000_schema_v2.sql ---

-- ============================================================
-- SEN App Schema v2 — Normalized, FK-enforced, staff-only
-- Timestamp: 20260409000000
-- ============================================================

create extension if not exists "pgcrypto";

-- Drop old tables (child tables first to respect FKs)
drop table if exists public.watch_group_students cascade;
drop table if exists public.watch_groups cascade;
drop table if exists public.notification_reads cascade;
drop table if exists public.notifications cascade;
drop table if exists public.milestones cascade;
drop table if exists public.contact_logs cascade;
drop table if exists public.contact_books cascade;
drop table if exists public.attendance_records cascade;
drop table if exists public.training_library cascade;
drop table if exists public.therapy_records cascade;
drop table if exists public.student_contacts cascade;
drop table if exists public.student_profiles cascade;
drop table if exists public.students cascade;
-- NOTE: users table is intentionally NOT dropped to preserve auth data

-- ────────────────────────────────────────────────────────────
-- Helper: auto-update updated_date on row change
-- ────────────────────────────────────────────────────────────
create or replace function public.update_updated_date()
returns trigger language plpgsql as $$
begin
  new.updated_date = now();
  return new;
end;
$$;

-- ============================================================
-- 1. USERS (auth-linked staff accounts)
-- ============================================================
create table if not exists public.users (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  email        text unique not null,
  full_name    text,
  role         text not null default 'authenticated',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_users_auth_user_id on public.users(auth_user_id);

-- ============================================================
-- 2. STUDENTS (single wide table — source of truth)
-- ============================================================
create table if not exists public.students (
  id                    uuid primary key default gen_random_uuid(),
  student_code          text unique not null,       -- e.g. 'SEN-2526-001'
  name_zh               text not null,
  name_en               text,
  gender                text,
  date_of_birth         date,
  class_name            text,
  nationality           text,
  disability_types      text[] not null default '{}',
  status                text not null default '在學',
  photo_url             text,

  -- Medical / Safety
  dietary_restrictions  text,
  dietary_alert         boolean not null default false,
  medical_conditions    text,
  medications           text,
  epilepsy              boolean not null default false,
  epilepsy_notes        text,
  chair_safety_belt     boolean not null default false,
  prn_suppository       boolean not null default false,
  tube_feeding          text,
  drug_allergy          text,
  food_allergy          text,
  other_allergy         text,
  activity_restriction  text,
  medical_history_notes text,

  -- Communication
  communication_disorder boolean not null default false,
  communication_mode    text,
  aac_tool_1            text,
  aac_tool_2            text,

  -- Mobility
  helmet                boolean not null default false,
  foot_rest             text,
  indoor_mobility       text,
  outdoor_mobility      text,
  outdoor_staff_ratio   text,
  ramp_ability          text,
  stair_ability         text,

  -- Dietary / Eating
  swallowing_disorder   boolean not null default false,
  eating_mode           text,
  food_texture          text,
  fluid_thickener       text,
  eating_utensil        text,
  drinking_utensil      text,
  dominant_hand         text,

  -- Vision / Hearing
  vision_notes          text,
  hearing_left          text,
  hearing_right         text,
  hearing_aid           text,

  -- Writing
  writing_hand          text,
  writing_group         text,
  writing_tool          text,
  writing_grid          text,

  -- Toileting
  toilet_frequency      text,
  diaper_mode           text,
  toilet_expression     text,

  -- Emergency / Family
  emergency_contact     text,
  emergency_phone       text,
  father_name           text,
  father_phone          text,
  mother_name           text,
  mother_phone          text,
  address               text,

  -- Transport
  transport_mode        text,
  wheelchair            boolean not null default false,
  mobility_aids         text,
  transport_notes       text,

  -- Academic / Rehab goals
  pt_goals              text,
  ot_goals              text,
  st_goals              text,
  academic_level        text,
  seating_requirement   text,
  behavior_notes        text,
  family_background     text,
  social_worker_notes   text,
  weekly_rehab_focus    text[] not null default '{}',

  created_date          timestamptz not null default now(),
  updated_date          timestamptz not null default now()
);

create index if not exists idx_students_class    on public.students(class_name);
create index if not exists idx_students_status   on public.students(status);

-- ============================================================
-- 3. THERAPY RECORDS (FK → students)
-- ============================================================
create table if not exists public.therapy_records (
  id                  uuid primary key default gen_random_uuid(),
  student_id          uuid not null references public.students(id) on delete cascade,
  record_type         text not null,  -- PT / OT / ST
  date                date not null,
  year                text,
  professional_report text,
  ai_summary          text,
  ai_action_guide     text,
  status              text not null default '草稿',
  confirmed_by        text,
  confirmed_date      text,
  goals               text,
  progress_score      integer,
  created_date        timestamptz not null default now(),
  updated_date        timestamptz not null default now()
);

create index if not exists idx_therapy_student on public.therapy_records(student_id);
create index if not exists idx_therapy_status  on public.therapy_records(status);

-- ============================================================
-- 4. TRAINING LIBRARY (reference data, no FK)
-- ============================================================
create table if not exists public.training_library (
  id          uuid primary key default gen_random_uuid(),
  type        text not null,          -- PT / OT / ST / 遊戲訓練
  stage       text not null,
  stage_order integer not null default 1,
  category    text,
  title       text not null,
  description text,
  method      text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_training_type on public.training_library(type);

-- ============================================================
-- 5. ATTENDANCE RECORDS (normalized FK → students)
-- ============================================================
create table if not exists public.attendance_records (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students(id) on delete cascade,
  date         date not null,
  period       text,
  status       text not null,
  notes        text,
  marked_by    text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_attendance_student on public.attendance_records(student_id);
create index if not exists idx_attendance_date    on public.attendance_records(date);

-- ============================================================
-- 6. CONTACT LOGS (staff-only, replaces contact_books)
-- ============================================================
create table if not exists public.contact_logs (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students(id) on delete cascade,
  contact_type  text,
  summary       text,
  detail        text,
  follow_up     text,
  teacher_name  text,
  date          date not null default current_date,
  created_date  timestamptz not null default now(),
  updated_date  timestamptz not null default now()
);

create index if not exists idx_contact_logs_student on public.contact_logs(student_id);
create index if not exists idx_contact_logs_date    on public.contact_logs(date desc);

-- ============================================================
-- 7. MILESTONES (FK → students)
-- ============================================================
create table if not exists public.milestones (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.students(id) on delete cascade,
  category       text not null,
  title          text not null,
  description    text,
  achieved_date  date,
  level          text,
  evidence_notes text,
  recorded_by    text,
  created_date   timestamptz not null default now(),
  updated_date   timestamptz not null default now()
);

create index if not exists idx_milestones_student on public.milestones(student_id);

-- ============================================================
-- 8. NOTIFICATIONS + READS
-- ============================================================
create table if not exists public.notifications (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  message      text not null,
  type         text not null default 'info',
  target_roles text[] not null default '{}',
  student_id   uuid references public.students(id) on delete set null,
  created_date timestamptz not null default now()
);

create index if not exists idx_notifications_type on public.notifications(type);
create index if not exists idx_notifications_created on public.notifications(created_date desc);

create table if not exists public.notification_reads (
  id              uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id         uuid not null references public.users(id) on delete cascade,
  read_at         timestamptz not null default now(),
  unique (notification_id, user_id)
);

-- ============================================================
-- 9. WATCH GROUPS (FK → students)
-- ============================================================
create table if not exists public.watch_groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  color        text not null default '#6366f1',
  owner_email  text not null,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_watch_groups_owner on public.watch_groups(owner_email);

create table if not exists public.watch_group_students (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.watch_groups(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  added_date timestamptz not null default now(),
  unique (group_id, student_id)
);

create index if not exists idx_wgs_group   on public.watch_group_students(group_id);
create index if not exists idx_wgs_student on public.watch_group_students(student_id);

-- ============================================================
-- AUTO-UPDATE TRIGGERS
-- ============================================================
do $$ declare t text;
begin
  foreach t in array array[
    'users','students','therapy_records','training_library',
    'attendance_records','contact_logs','milestones','watch_groups'
  ] loop
    execute format(
      'drop trigger if exists %I on public.%I;
       create trigger %I before update on public.%I
       for each row execute function public.update_updated_date();',
      t || '_updated', t, t || '_updated', t
    );
  end loop;
end $$;

-- ============================================================
-- ROW LEVEL SECURITY (authenticated staff only)
-- ============================================================
do $$ declare t text;
begin
  foreach t in array array[
    'users','students','therapy_records','training_library',
    'attendance_records','contact_logs','milestones',
    'notifications','notification_reads',
    'watch_groups','watch_group_students'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "auth_%s" on public.%I;', t, t);
    execute format(
      'create policy "auth_%s" on public.%I for all
       using (auth.role() = ''authenticated'')
       with check (auth.role() = ''authenticated'');',
      t, t
    );
  end loop;
end $$;

-- ============================================================
-- STORAGE BUCKET (documents)
-- ============================================================
insert into storage.buckets (id, name, public)
values ('documents', 'documents', true)
on conflict (id) do nothing;

drop policy if exists "authenticated upload documents" on storage.objects;
create policy "authenticated upload documents"
on storage.objects for insert to authenticated
with check (bucket_id = 'documents');

drop policy if exists "authenticated read documents" on storage.objects;
create policy "authenticated read documents"
on storage.objects for select to authenticated
using (bucket_id = 'documents');

drop policy if exists "authenticated update documents" on storage.objects;
create policy "authenticated update documents"
on storage.objects for update to authenticated
using (bucket_id = 'documents')
with check (bucket_id = 'documents');

drop policy if exists "authenticated delete documents" on storage.objects;
create policy "authenticated delete documents"
on storage.objects for delete to authenticated
using (bucket_id = 'documents');

-- ============================================================
-- AUTH TRIGGER: auto-create user row on sign-up
-- ============================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.users (auth_user_id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'authenticated')
  )
  on conflict (email)
  do update set
    auth_user_id = excluded.auth_user_id,
    full_name    = excluded.full_name,
    role         = excluded.role;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();


-- --- Migration: 20260409031418_auto_notifications.sql ---



-- --- Migration: 20260409134422_add_student_archive_support.sql ---

-- ============================================================
-- Migration: Add archive support for students
-- Timestamp: 20260409134422
-- 
-- The students.status column already exists (default '在學').
-- This migration adds a partial index for efficient filtering
-- of archived students ('已封存') and ensures the status column
-- supports the new archive workflow.
-- ============================================================

-- Index for quickly filtering active vs archived students
create index if not exists idx_students_status_active
  on public.students(status)
  where status != '已封存';


-- --- Migration: 20260410000000_secure_user_roles.sql ---

-- ============================================================
-- Secure user roles to prevent privilege escalation
-- Timestamp: 20260410000000
-- ============================================================

-- 1. Helper function to check if current user is an admin
create or replace function public.is_admin()
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1 from users 
    where auth_user_id = auth.uid() 
    and role in ('admin', 'principal', 'vice_principal', 'assistant_principal')
  );
$$;

-- 2. Update RLS policies on public.users
drop policy if exists "auth_users" on public.users;
drop policy if exists "users_select" on public.users;
drop policy if exists "users_insert" on public.users;
drop policy if exists "users_update" on public.users;
drop policy if exists "users_delete" on public.users;

-- Everyone authenticated can read users
create policy "users_select" on public.users 
for select to authenticated using (true);

-- Only admins can insert, update, delete
create policy "users_insert" on public.users 
for insert to authenticated with check (public.is_admin());

create policy "users_update" on public.users 
for update to authenticated using (public.is_admin());

create policy "users_delete" on public.users 
for delete to authenticated using (public.is_admin());


-- 3. Prevent users from setting role via metadata during self-signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
declare
  v_role text;
begin
  -- If user is invited, trust the metadata role, otherwise default to 'authenticated'
  if new.invited_at is not null then
    v_role := coalesce(new.raw_user_meta_data->>'role', 'authenticated');
  else
    v_role := 'authenticated';
  end if;

  insert into public.users (auth_user_id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    v_role
  )
  on conflict (email)
  do update set
    auth_user_id = excluded.auth_user_id,
    full_name    = excluded.full_name;
    -- Note: Removed role = excluded.role to prevent overwriting existing roles during a conflict
  return new;
end;
$$;

-- 4. Trigger to absolutely prevent role column updates from non-admins (defense in depth)
create or replace function public.protect_user_role()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role then
    if not public.is_admin() then
      raise exception 'Only administrators can change user roles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ensure_user_role_protected on public.users;
create trigger ensure_user_role_protected
before update on public.users
for each row execute function public.protect_user_role();


-- --- Migration: 20260410000001_secure_storage_and_rls.sql ---

-- ============================================================
-- Secure general RLS and Storage policies
-- Timestamp: 20260410000001
-- ============================================================

-- 1. SECURE STORAGE POLICIES
-- Only the owner (the person who uploaded it) or an admin can update or delete a document.

drop policy if exists "authenticated update documents" on storage.objects;
create policy "authenticated update documents"
on storage.objects for update to authenticated
using (
  bucket_id = 'documents' and 
  (auth.uid() = owner or public.is_admin())
)
with check (
  bucket_id = 'documents' and 
  (auth.uid() = owner or public.is_admin())
);

drop policy if exists "authenticated delete documents" on storage.objects;
create policy "authenticated delete documents"
on storage.objects for delete to authenticated
using (
  bucket_id = 'documents' and 
  (auth.uid() = owner or public.is_admin())
);

-- 2. SECURE NOTIFICATION READS
-- Users should only be able to read/insert/update/delete their OWN notification reads.

drop policy if exists "auth_notification_reads" on public.notification_reads;
drop policy if exists "notification_reads_select" on public.notification_reads;
drop policy if exists "notification_reads_insert" on public.notification_reads;
drop policy if exists "notification_reads_update" on public.notification_reads;
drop policy if exists "notification_reads_delete" on public.notification_reads;

create policy "notification_reads_select" on public.notification_reads
for select to authenticated
using (user_id = (select id from public.users where auth_user_id = auth.uid()));

create policy "notification_reads_insert" on public.notification_reads
for insert to authenticated
with check (user_id = (select id from public.users where auth_user_id = auth.uid()));

create policy "notification_reads_update" on public.notification_reads
for update to authenticated
using (user_id = (select id from public.users where auth_user_id = auth.uid()));

create policy "notification_reads_delete" on public.notification_reads
for delete to authenticated
using (user_id = (select id from public.users where auth_user_id = auth.uid()));


-- 3. SECURE WATCH GROUPS
-- Only the owner_email (or admins) should be able to update/delete their watch group.
-- Anyone authenticated can still select/read them.

drop policy if exists "auth_watch_groups" on public.watch_groups;
drop policy if exists "watch_groups_select" on public.watch_groups;
drop policy if exists "watch_groups_insert" on public.watch_groups;
drop policy if exists "watch_groups_update" on public.watch_groups;
drop policy if exists "watch_groups_delete" on public.watch_groups;

create policy "watch_groups_select" on public.watch_groups
for select to authenticated using (true);

create policy "watch_groups_insert" on public.watch_groups
for insert to authenticated 
with check (owner_email = auth.jwt()->>'email' or public.is_admin());

create policy "watch_groups_update" on public.watch_groups
for update to authenticated 
using (owner_email = auth.jwt()->>'email' or public.is_admin());

create policy "watch_groups_delete" on public.watch_groups
for delete to authenticated 
using (owner_email = auth.jwt()->>'email' or public.is_admin());


-- --- Migration: 20260410000002_auto_heal_profiles.sql ---

-- ============================================================
-- Auto-heal user profiles
-- Timestamp: 20260410000002
-- ============================================================

-- Function to ensure the currently authenticated user has a profile in public.users.
-- This runs with SECURITY DEFINER to allow reading from auth.users.
create or replace function public.ensure_my_profile()
returns public.users
language plpgsql security definer
set search_path = public
as $$
declare
  v_user public.users;
  v_auth_user record;
  v_role text;
begin
  -- 1. Check if the profile already exists
  select * into v_user from public.users where auth_user_id = auth.uid();
  
  if found then
    return v_user;
  end if;

  -- 2. Profile is missing, so fetch the root auth.users record
  select * into v_auth_user from auth.users where id = auth.uid();
  
  if not found then
    raise exception 'Not authenticated or user not found in auth.users';
  end if;

  -- 3. Determine the correct role (applying the same security logic as the sign-up trigger)
  if v_auth_user.invited_at is not null then
    v_role := coalesce(v_auth_user.raw_user_meta_data->>'role', 'authenticated');
  else
    v_role := 'authenticated';
  end if;

  -- 4. Insert the missing profile
  insert into public.users (auth_user_id, email, full_name, role)
  values (
    v_auth_user.id,
    v_auth_user.email,
    coalesce(v_auth_user.raw_user_meta_data->>'full_name', split_part(v_auth_user.email, '@', 1)),
    v_role
  )
  returning * into v_user;

  return v_user;
end;
$$;

-- Grant execution to authenticated users only
grant execute on function public.ensure_my_profile() to authenticated;


-- --- Migration: 20260410100000_role_permissions.sql ---

-- ============================================================
-- Add role_permissions table to allow admins to configure access
-- Timestamp: 20260410100000
-- ============================================================

create table if not exists public.role_permissions (
  role text primary key,
  permissions jsonb not null default '{}'::jsonb,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- Trigger for updated_date
drop trigger if exists role_permissions_updated on public.role_permissions;
create trigger role_permissions_updated before update on public.role_permissions
for each row execute function public.update_updated_date();

-- RLS: Only admins can update
alter table public.role_permissions enable row level security;

create policy "role_permissions_select" on public.role_permissions
for select to authenticated using (true);

create policy "role_permissions_insert" on public.role_permissions
for insert to authenticated with check (public.is_admin());

create policy "role_permissions_update" on public.role_permissions
for update to authenticated using (public.is_admin());

create policy "role_permissions_delete" on public.role_permissions
for delete to authenticated using (public.is_admin());

-- Seed default permissions
insert into public.role_permissions (role, permissions) values
('principal', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('vice_principal', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('assistant_principal', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('admin', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('subject_head', '{"ot":[1,1],"pt":[1,1],"st":[1,1],"basic":[1,1],"social":[0,0],"medical":[0,0],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[0,0],"game_therapy":[1,1]}'),
('class_teacher', '{"ot":[1,0],"pt":[1,0],"st":[1,0],"basic":[1,1],"social":[1,1],"medical":[1,1],"academic":[1,1],"behavior":[1,1],"learning":[1,1],"transport":[1,1],"game_therapy":[1,1]}'),
('subject_teacher', '{"ot":[1,0],"pt":[1,0],"st":[1,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,1],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('pt', '{"ot":[1,0],"pt":[1,1],"st":[1,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('ot', '{"ot":[1,1],"pt":[1,0],"st":[1,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('st', '{"ot":[1,0],"pt":[1,0],"st":[1,1],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,1],"transport":[0,0],"game_therapy":[1,0]}'),
('social_worker', '{"ot":[1,0],"pt":[1,0],"st":[1,0],"basic":[1,0],"social":[1,1],"medical":[1,0],"academic":[1,0],"behavior":[1,0],"learning":[1,0],"transport":[0,0],"game_therapy":[1,0]}'),
('ta', '{"ot":[0,0],"pt":[0,0],"st":[0,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[0,0],"behavior":[0,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}'),
('nurse', '{"ot":[1,0],"pt":[1,0],"st":[0,0],"basic":[1,1],"social":[0,0],"medical":[1,1],"academic":[1,0],"behavior":[1,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}'),
('janitor', '{"ot":[0,0],"pt":[0,0],"st":[0,0],"basic":[1,0],"social":[0,0],"medical":[1,0],"academic":[0,0],"behavior":[0,0],"learning":[0,0],"transport":[1,0],"game_therapy":[0,0]}')
on conflict (role) do update set permissions = excluded.permissions;

-- --- Migration: 20260410110000_strict_rls_lockdown.sql ---

-- ============================================================
-- Strict Row Level Security (RLS) Lockdown
-- Timestamp: 20260410110000
-- ============================================================

-- 1. Helper function to check category permissions dynamically
create or replace function public.has_permission(p_category text, p_type text)
returns boolean
language sql security definer
set search_path = public
as $$
  select coalesce(
    (
      select (permissions->p_category->>(case when p_type = 'edit' then 1 else 0 end))::int = 1
      from public.role_permissions 
      where role = (
        select role from public.users where auth_user_id = auth.uid() limit 1
      )
    ), false
  );
$$;

-- 2. Drop the old permissive policies
do $$ declare t text;
begin
  foreach t in array array[
    'students','therapy_records','training_library',
    'attendance_records','contact_logs','milestones'
  ] loop
    execute format('drop policy if exists "auth_%s" on public.%I;', t, t);
  end loop;
end $$;


-- ============================================================
-- 3. THERAPY RECORDS (Strict category-based access)
-- ============================================================
create policy "therapy_records_select" on public.therapy_records
for select to authenticated 
using (public.has_permission(lower(record_type), 'view') or public.is_admin());

create policy "therapy_records_insert" on public.therapy_records
for insert to authenticated 
with check (public.has_permission(lower(record_type), 'edit') or public.is_admin());

create policy "therapy_records_update" on public.therapy_records
for update to authenticated 
using (public.has_permission(lower(record_type), 'edit') or public.is_admin());

create policy "therapy_records_delete" on public.therapy_records
for delete to authenticated 
using (public.is_admin());


-- ============================================================
-- 4. CONTACT LOGS (Social / Behavior access)
-- ============================================================
create policy "contact_logs_select" on public.contact_logs
for select to authenticated 
using (public.has_permission('social', 'view') or public.has_permission('behavior', 'view') or public.is_admin());

create policy "contact_logs_insert" on public.contact_logs
for insert to authenticated 
with check (public.has_permission('social', 'edit') or public.has_permission('behavior', 'edit') or public.is_admin());

create policy "contact_logs_update" on public.contact_logs
for update to authenticated 
using (public.has_permission('social', 'edit') or public.has_permission('behavior', 'edit') or public.is_admin());

create policy "contact_logs_delete" on public.contact_logs
for delete to authenticated 
using (public.is_admin());


-- ============================================================
-- 5. ATTENDANCE & MILESTONES (Academic access)
-- ============================================================
create policy "academic_select" on public.attendance_records
for select to authenticated 
using (public.has_permission('academic', 'view') or public.is_admin());

create policy "academic_insert" on public.attendance_records
for insert to authenticated 
with check (public.has_permission('academic', 'edit') or public.is_admin());

create policy "academic_update" on public.attendance_records
for update to authenticated 
using (public.has_permission('academic', 'edit') or public.is_admin());

create policy "academic_delete" on public.attendance_records
for delete to authenticated 
using (public.is_admin());

-- Milestones
create policy "milestones_select" on public.milestones
for select to authenticated 
using (public.has_permission('academic', 'view') or public.is_admin());

create policy "milestones_insert" on public.milestones
for insert to authenticated 
with check (public.has_permission('academic', 'edit') or public.is_admin());

create policy "milestones_update" on public.milestones
for update to authenticated 
using (public.has_permission('academic', 'edit') or public.is_admin());

create policy "milestones_delete" on public.milestones
for delete to authenticated 
using (public.is_admin());


-- ============================================================
-- 6. TRAINING LIBRARY (Global read, Admin write)
-- ============================================================
create policy "training_library_select" on public.training_library
for select to authenticated using (true);

create policy "training_library_insert" on public.training_library
for insert to authenticated with check (public.is_admin());

create policy "training_library_update" on public.training_library
for update to authenticated using (public.is_admin());

create policy "training_library_delete" on public.training_library
for delete to authenticated using (public.is_admin());


-- ============================================================
-- 7. STUDENTS (Global read to support UI lists, strict write)
-- ============================================================
-- Note: Column-level masking is handled by the UI/Backend.
-- RLS allows viewing the row so lists and student pickers work.
create policy "students_select" on public.students
for select to authenticated using (true);

create policy "students_insert" on public.students
for insert to authenticated 
with check (public.has_permission('basic', 'edit') or public.is_admin());

create policy "students_update" on public.students
for update to authenticated 
using (public.has_permission('basic', 'edit') or public.has_permission('medical', 'edit') or public.is_admin());

create policy "students_delete" on public.students
for delete to authenticated 
using (public.is_admin());


-- --- Migration: 20260410120000_fix_training_library_rls.sql ---

-- ============================================================
-- Fix Training Library RLS Policies
-- Timestamp: 20260410120000
-- ============================================================

-- 1. Create a helper function to check if the user can edit a specific training type
create or replace function public.can_edit_training_library(p_type text)
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where auth_user_id = auth.uid()
    and (
      role in ('admin', 'principal', 'vice_principal', 'assistant_principal')
      or (role = 'pt' and p_type = 'PT')
      or (role = 'ot' and p_type = 'OT')
      or (role = 'st' and p_type = 'ST')
      or (role = 'class_teacher' and p_type = '遊戲訓練')
    )
  );
$$;

-- 2. Update the RLS policies for training_library
drop policy if exists "training_library_insert" on public.training_library;
drop policy if exists "training_library_update" on public.training_library;
drop policy if exists "training_library_delete" on public.training_library;

create policy "training_library_insert" on public.training_library
for insert to authenticated 
with check (public.can_edit_training_library(type));

create policy "training_library_update" on public.training_library
for update to authenticated 
using (public.can_edit_training_library(type));

create policy "training_library_delete" on public.training_library
for delete to authenticated 
using (public.can_edit_training_library(type));


-- --- Migration: 20260410130000_student_goals_and_comments.sql ---

-- ============================================================
-- Create Student Goals and Therapy Comments tables
-- Timestamp: 20260410130000
-- ============================================================

-- 1. Add comments column to therapy_records
alter table public.therapy_records add column if not exists comments jsonb default '[]'::jsonb;

-- 2. Create student_goals table
create table if not exists public.student_goals (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students(id) on delete cascade,
  training_item_id uuid references public.training_library(id) on delete set null,
  type             text not null,
  stage            text,
  category         text,
  title            text not null,
  custom_note      text,
  assigned_by      text,
  assigned_date    date not null default current_date,
  target_date      date,
  status           text not null default '進行中',
  created_date     timestamptz not null default now(),
  updated_date     timestamptz not null default now()
);

create index if not exists idx_student_goals_student on public.student_goals(student_id);

-- 3. Create student_goal_scores table
create table if not exists public.student_goal_scores (
  id              uuid primary key default gen_random_uuid(),
  student_goal_id uuid not null references public.student_goals(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  type            text,
  title           text,
  score           integer not null,
  note            text,
  scored_by       text,
  scored_by_role  text,
  score_date      date not null default current_date,
  period          text,
  created_date    timestamptz not null default now(),
  updated_date    timestamptz not null default now()
);

create index if not exists idx_goal_scores_goal on public.student_goal_scores(student_goal_id);

-- 4. Triggers for updated_date
drop trigger if exists student_goals_updated on public.student_goals;
create trigger student_goals_updated before update on public.student_goals
for each row execute function public.update_updated_date();

drop trigger if exists student_goal_scores_updated on public.student_goal_scores;
create trigger student_goal_scores_updated before update on public.student_goal_scores
for each row execute function public.update_updated_date();

-- 5. RLS Policies
alter table public.student_goals enable row level security;
alter table public.student_goal_scores enable row level security;

-- Student Goals Policies (View all, edit via admin or corresponding therapist)
create policy "student_goals_select" on public.student_goals
for select to authenticated using (true);

create policy "student_goals_insert" on public.student_goals
for insert to authenticated 
with check (public.can_edit_training_library(type));

create policy "student_goals_update" on public.student_goals
for update to authenticated 
using (public.can_edit_training_library(type));

create policy "student_goals_delete" on public.student_goals
for delete to authenticated 
using (public.can_edit_training_library(type));

-- Student Goal Scores Policies
create policy "student_goal_scores_select" on public.student_goal_scores
for select to authenticated using (true);

create policy "student_goal_scores_insert" on public.student_goal_scores
for insert to authenticated 
with check (public.can_edit_training_library(type));

create policy "student_goal_scores_update" on public.student_goal_scores
for update to authenticated 
using (public.can_edit_training_library(type));

create policy "student_goal_scores_delete" on public.student_goal_scores
for delete to authenticated 
using (public.can_edit_training_library(type));


-- --- Migration: 20260410140000_fix_permission_keys.sql ---

-- Ensure all existing role permissions use the correct keys defined in DATA_CATEGORIES
update public.role_permissions
set permissions = (
  select jsonb_object_agg(
    case 
      when key = 'basic_info' then 'basic'
      when key = 'dietary_medical' then 'medical'
      when key = 'pt_records' then 'pt'
      when key = 'ot_records' then 'ot'
      when key = 'st_records' then 'st'
      when key = 'social_work' then 'social'
      else key
    end,
    value
  )
  from jsonb_each(permissions)
);


-- --- Migration: 20260410150000_remove_therapy_approval_add_goal_notice.sql ---

-- ============================================================
-- Remove Therapy Approval Flow & Add Student Goal Notice
-- Timestamp: 20260410150000
-- ============================================================

-- 1. Drop old therapy approval notification trigger & function
drop trigger if exists trg_notify_therapy_approval on public.therapy_records;
drop function if exists public.notify_therapy_approval();

-- 2. Create new notification function for when a trainer assigns a new goal
create or replace function public.notify_new_student_goal()
returns trigger language plpgsql security definer as $$
declare
  student_name text;
  student_class text;
begin
  -- Only trigger on new goal creation
  if (TG_OP = 'INSERT') then
    select name_zh, class_name into student_name, student_class from public.students where id = NEW.student_id;
    
    insert into public.notifications (title, message, type, target_roles, student_id)
    values (
      '新訓練目標：' || student_name,
      coalesce(NEW.assigned_by, '治療師') || ' 已為 ' || student_name || '（' || student_class || '班）設定新的 ' || NEW.type || ' 訓練目標：「' || NEW.title || '」。',
      'info',
      ARRAY['class_teacher', 'assistant_principal'],
      NEW.student_id
    );
  end if;
  return NEW;
end;
$$;

-- 3. Create trigger on student_goals
drop trigger if exists trg_notify_new_student_goal on public.student_goals;
create trigger trg_notify_new_student_goal
after insert on public.student_goals
for each row execute function public.notify_new_student_goal();


-- --- Migration: 20260410160000_add_learning_permission.sql ---

-- ============================================================
-- Add Learning Progress to Role Permissions
-- Timestamp: 20260410160000
-- ============================================================

-- Update existing permissions to include the new 'learning' category
-- 1. Default to [1,1] (View, Edit) for admin roles and class_teacher/subject_teacher/therapists
-- 2. Default to [1,0] (View Only) for social worker and TA
-- 3. Default to [0,0] (No Access) for janitor

update public.role_permissions
set permissions = jsonb_set(
  permissions,
  '{learning}',
  case 
    when role in ('admin', 'principal', 'vice_principal', 'assistant_principal', 'class_teacher', 'subject_teacher', 'pt', 'ot', 'st', 'play_therapist', 'subject_head') then '[1,1]'::jsonb
    when role in ('social_worker', 'ta') then '[1,0]'::jsonb
    else '[0,0]'::jsonb
  end
)
where permissions->'learning' is null;


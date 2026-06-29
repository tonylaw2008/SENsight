const fs = require('fs');

const sql = fs.readFileSync('supabase/migrations/20260420000000_add_demo_admin_role.sql', 'utf-8');

// Find the section starting at "-- 5. RLS: STUDENTS"
const startIndex = sql.indexOf('-- 5. RLS: STUDENTS');
const section = sql.slice(startIndex);

let newSql = `-- ============================================================
-- Support multiple roles per demo tenant
-- ============================================================

alter table public.users add column if not exists demo_tenant_id uuid;

create or replace function public.get_my_demo_tenant_id()
returns uuid
language sql security definer
set search_path = public
as $$
  select demo_tenant_id from public.users where auth_user_id = auth.uid();
$$;

create or replace function public.is_demo_user()
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users
    where auth_user_id = auth.uid()
      and demo_tenant_id is not null
  );
$$;

create or replace function public.can_see_demo_row(p_demo_tenant_id uuid)
returns boolean
language sql security definer
set search_path = public
as $$
  select case
    when public.get_my_demo_tenant_id() is not null then p_demo_tenant_id = public.get_my_demo_tenant_id()
    when public.is_admin() then true
    else p_demo_tenant_id is null
  end;
$$;

create or replace function public.set_demo_tenant_id()
returns trigger language plpgsql security definer as $$
declare
  v_demo_tenant_id uuid;
begin
  if new.demo_tenant_id is not null then
    return new;
  end if;

  select demo_tenant_id into v_demo_tenant_id
  from public.users
  where auth_user_id = auth.uid();

  if v_demo_tenant_id is not null then
    new.demo_tenant_id := v_demo_tenant_id;
  else
    new.demo_tenant_id := null;
  end if;

  return new;
end;
$$;

`;

// Process the policies
let policiesSql = section
  .replace(/public\.is_demo_admin\(\)/g, 'public.is_demo_user()')
  .replace(/demo_tenant_id = auth\.uid\(\)/g, 'demo_tenant_id = public.get_my_demo_tenant_id()')
  .replace(/auth_user_id = auth\.uid\(\)/g, 'auth_user_id = auth.uid()'); // don't change this

// There are also a few policies in other migrations:
// 20260420000001_watch_groups_private.sql
// 20260420000003_notifications_demo_isolation.sql
// 20260505100000_training_library_tenant_isolation.sql
// 20260505132000_student_skill_ratings_tenant_isolation.sql
// 20260504014254_fix_admin_demo_isolation.sql (updates can_see_demo_row, but we just did it)

// I will manually run the script, check output, then write it.
fs.writeFileSync('supabase/migrations/20260506071013_multi_tenant_demo_roles.sql', newSql + policiesSql);
console.log("Created 20260506071013_multi_tenant_demo_roles.sql");

-- ============================================================
-- Fix set_demo_tenant_id trigger to respect explicit values
-- Timestamp: 20260420000004
--
-- Problem: when the seed script (service role) explicitly sets
-- demo_tenant_id in the INSERT payload, the trigger overwrites
-- it with NULL because auth.uid() is NULL for the service role.
--
-- Fix: if demo_tenant_id is already set in the NEW row, skip
-- auto-detection and honour the caller's value.
-- ============================================================

create or replace function public.set_demo_tenant_id()
returns trigger language plpgsql security definer as $$
declare
  v_role text;
begin
  -- If the caller explicitly provided a demo_tenant_id (e.g. a seed
  -- script using the service role key), honour it and do nothing.
  if new.demo_tenant_id is not null then
    return new;
  end if;

  -- Otherwise auto-detect: set to auth.uid() for demo_admin users,
  -- null for everyone else.
  select role into v_role
  from public.users
  where auth_user_id = auth.uid();

  if v_role = 'demo_admin' then
    new.demo_tenant_id := auth.uid();
  else
    new.demo_tenant_id := null;
  end if;

  return new;
end;
$$;

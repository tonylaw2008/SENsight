-- Stable pseudonyms for outbound LLM requests

alter table public.students
  add column if not exists ai_public_id text;

alter table public.users
  add column if not exists ai_public_id text;

-- Per-tenant Stud001… numbering; uniqueness scoped by tenant (not global).
create unique index if not exists idx_students_ai_public_id
  on public.students (coalesce(demo_tenant_id::text, 'real'), ai_public_id)
  where ai_public_id is not null;

create unique index if not exists idx_users_ai_public_id
  on public.users (ai_public_id)
  where ai_public_id is not null;

with numbered as (
  select
    id,
    row_number() over (
      partition by coalesce(demo_tenant_id::text, 'real')
      order by created_date, id
    ) as rn
  from public.students
  where ai_public_id is null
)
update public.students s
set ai_public_id = 'Stud' || lpad(n.rn::text, 3, '0')
from numbered n
where s.id = n.id;

with numbered_users as (
  select
    id,
    row_number() over (order by created_date, id) as rn
  from public.users
  where ai_public_id is null
)
update public.users u
set ai_public_id = 'Teac' || lpad(n.rn::text, 3, '0')
from numbered_users n
where u.id = n.id;

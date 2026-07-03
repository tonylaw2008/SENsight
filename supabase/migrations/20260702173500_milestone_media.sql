-- Case 49: milestone media attachments
create table if not exists public.milestone_media (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.milestones(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  file_size bigint,
  media_kind text not null default 'image',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

create index if not exists idx_milestone_media_milestone_id on public.milestone_media(milestone_id);
create unique index if not exists ux_milestone_media_storage_path on public.milestone_media(storage_path);

drop trigger if exists milestone_media_set_updated_date on public.milestone_media;
create trigger milestone_media_set_updated_date
before update on public.milestone_media
for each row execute function public.update_updated_date();

alter table public.milestone_media enable row level security;

drop policy if exists "milestone_media_select" on public.milestone_media;
create policy "milestone_media_select" on public.milestone_media
for select to authenticated
using (
  exists (
    select 1
    from public.milestones m
    join public.students s on s.id = m.student_id
    where m.id = milestone_id
      and (
        case
          when public.is_demo_user() then s.demo_tenant_id = public.get_my_demo_tenant_id()
          else (
            (
              public.has_permission('learning', 'view')
              or public.has_permission('academic', 'view')
              or public.is_admin()
            )
            and s.demo_tenant_id is null
          )
        end
      )
  )
);

drop policy if exists "milestone_media_insert" on public.milestone_media;
create policy "milestone_media_insert" on public.milestone_media
for insert to authenticated
with check (
  exists (
    select 1
    from public.milestones m
    join public.students s on s.id = m.student_id
    where m.id = milestone_id
      and (
        case
          when public.is_demo_user() then s.demo_tenant_id = public.get_my_demo_tenant_id()
          else (
            (
              public.has_permission('learning', 'edit')
              or public.has_permission('academic', 'edit')
              or public.is_admin()
            )
            and s.demo_tenant_id is null
          )
        end
      )
  )
);

drop policy if exists "milestone_media_update" on public.milestone_media;
create policy "milestone_media_update" on public.milestone_media
for update to authenticated
using (
  exists (
    select 1
    from public.milestones m
    join public.students s on s.id = m.student_id
    where m.id = milestone_id
      and (
        case
          when public.is_demo_user() then s.demo_tenant_id = public.get_my_demo_tenant_id()
          else (
            (
              public.has_permission('learning', 'edit')
              or public.has_permission('academic', 'edit')
              or public.is_admin()
            )
            and s.demo_tenant_id is null
          )
        end
      )
  )
);

drop policy if exists "milestone_media_delete" on public.milestone_media;
create policy "milestone_media_delete" on public.milestone_media
for delete to authenticated
using (
  exists (
    select 1
    from public.milestones m
    join public.students s on s.id = m.student_id
    where m.id = milestone_id
      and (
        case
          when public.is_demo_user() then s.demo_tenant_id = public.get_my_demo_tenant_id()
          else (
            (
              public.has_permission('learning', 'edit')
              or public.has_permission('academic', 'edit')
              or public.is_admin()
            )
            and s.demo_tenant_id is null
          )
        end
      )
  )
);

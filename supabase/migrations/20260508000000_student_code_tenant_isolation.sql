-- ============================================================
-- Replace global student_code uniqueness with per-tenant uniqueness
-- ============================================================

-- Drop the existing global unique constraint
alter table public.students drop constraint if exists students_student_code_key;

-- Create an index to enforce uniqueness for real school data (demo_tenant_id is NULL)
create unique index if not exists idx_students_code_real 
on public.students(student_code) 
where demo_tenant_id is null;

-- Create an index to enforce uniqueness per demo tenant (demo_tenant_id is NOT NULL)
create unique index if not exists idx_students_code_demo 
on public.students(demo_tenant_id, student_code) 
where demo_tenant_id is not null;

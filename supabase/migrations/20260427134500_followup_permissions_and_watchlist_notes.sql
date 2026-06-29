-- ============================================================
-- Follow-up: watchlist notes + game therapy permissions
-- Timestamp: 20260427134500
-- ============================================================

alter table public.watch_group_students
add column if not exists note text;

-- Ensure role permission payload has game_therapy and class_teacher attendance edit.
update public.role_permissions
set permissions = jsonb_set(
  jsonb_set(
    permissions,
    '{game_therapy}',
    case
      when role in ('admin', 'principal', 'vice_principal', 'assistant_principal', 'subject_head', 'class_teacher', 'play_therapist')
        then '[1,1]'::jsonb
      else '[0,0]'::jsonb
    end,
    true
  ),
  '{academic}',
  case
    when role = 'class_teacher' then '[1,1]'::jsonb
    else coalesce(permissions->'academic', '[0,0]'::jsonb)
  end,
  true
);

-- Keep training-library and student-goal edit checks aligned with role_permissions.
create or replace function public.can_edit_training_library(p_type text)
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    where u.auth_user_id = auth.uid()
      and (
        u.role in ('admin', 'principal', 'vice_principal', 'assistant_principal')
        or (u.role = 'pt' and p_type = 'PT')
        or (u.role = 'ot' and p_type = 'OT')
        or (u.role = 'st' and p_type = 'ST')
        or (
          p_type = '遊戲訓練'
          and public.has_permission('game_therapy', 'edit')
        )
      )
  );
$$;

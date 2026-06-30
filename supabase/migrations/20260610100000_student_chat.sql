-- Case 61: per-student chatbot conversation persistence

create table if not exists public.student_chat_conversations (
  id                 uuid primary key default gen_random_uuid(),
  student_id         uuid not null references public.students(id) on delete cascade,
  auth_user_id       uuid not null,
  conversation_summary text not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (student_id, auth_user_id)
);

create index if not exists idx_student_chat_conv_student
  on public.student_chat_conversations(student_id);
create index if not exists idx_student_chat_conv_user
  on public.student_chat_conversations(auth_user_id);

create table if not exists public.student_chat_messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.student_chat_conversations(id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  content          text not null,
  created_at       timestamptz not null default now()
);

create index if not exists idx_student_chat_msg_conv
  on public.student_chat_messages(conversation_id, created_at);

alter table public.student_chat_conversations enable row level security;
alter table public.student_chat_messages enable row level security;

create policy "student_chat_conv_select" on public.student_chat_conversations
  for select using (auth_user_id = auth.uid());

create policy "student_chat_conv_insert" on public.student_chat_conversations
  for insert with check (auth_user_id = auth.uid());

create policy "student_chat_conv_update" on public.student_chat_conversations
  for update using (auth_user_id = auth.uid());

create policy "student_chat_msg_select" on public.student_chat_messages
  for select using (
    exists (
      select 1 from public.student_chat_conversations c
      where c.id = conversation_id and c.auth_user_id = auth.uid()
    )
  );

create policy "student_chat_msg_insert" on public.student_chat_messages
  for insert with check (
    exists (
      select 1 from public.student_chat_conversations c
      where c.id = conversation_id and c.auth_user_id = auth.uid()
    )
  );

# SEN App

This project uses Supabase for auth, database, storage, and edge functions.

## Local setup

1. Install dependencies with `pnpm install`
2. Copy `.env.example` to `.env`
3. Start local Supabase with `pnpm db:start`
4. Apply the schema with `pnpm db:reset`
5. Create the initial admin user with `pnpm db:init-admin`
6. Start the frontend with `pnpm dev`

## Environment variables

```bash
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

OPENAI_API_KEY=your_openai_key
OPENAI_MODEL=gpt-4.1-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

```
➜  Local:   http://localhost:5173/
[0]   ➜  Network: http://10.1.50.15:5173/
[0]   ➜  Network: http://172.30.0.1:5173/
```



## Supabase structure

- SQL migrations live in `supabase/migrations`
- Seed data lives in `supabase/seed.sql`
- Edge functions live in `supabase/functions`
- The frontend Supabase adapters live in `src/api`

## Automatic Notifications Logic

The system utilizes PostgreSQL Database Triggers to automatically generate real-time notifications in the `notifications` table based on specific data events. Currently implemented triggers include:

1. **Therapy Report Approval (報告審批 - `notify_therapy_approval`)**
   - **Trigger:** Triggered when a `therapy_records` row is created or its `status` changes to `'待確認'`.
   - **Action:** Generates an `info` notification targeted at the `'assistant_principal'` and the respective therapist role (`pt`, `ot`, or `st`).

2. **Dietary Alerts (飲食警報 - `notify_dietary_alert`)**
   - **Trigger:** Triggered when a student's `dietary_alert` flag becomes `true`, or when their `food_allergy` or `dietary_restrictions` are updated while the alert is active.
   - **Action:** Generates an `urgent` notification targeted at `'class_teacher'`, `'ta'`, and `'janitor'`.

3. **Contact Log Follow-up (新增聯絡記錄跟進 - `notify_contact_follow_up`)**
   - **Trigger:** Triggered when a `contact_logs` entry is created or updated with a non-empty `follow_up` (跟進事項) field.
   - **Action:** Generates a `warning` notification targeted at `'class_teacher'`, `'social_worker'`, and `'assistant_principal'`.

# Backup — Pre demo_admin Migration
**Date:** 2026-04-20  
**Reason:** Before adding `demo_admin` role with tenant isolation

## Contents
- `schema_snapshot.sql` — Full schema as of 2026-04-15 (merged initial schema)
- `seed_snapshot.sql` — Seed data as of backup date

## How to restore the schema
```bash
psql "$DATABASE_URL" < schema_snapshot.sql
```

## How to take a LIVE data backup from Supabase

### Option A — Supabase Dashboard (easiest)
1. Go to Supabase Dashboard → Your Project → Settings → Database
2. Click **"Backups"** tab → Download latest backup

### Option B — Supabase CLI (requires login + link)
```bash
# Login first (one-time)
supabase login

# Link to your project (one-time)
supabase link --project-ref YOUR_PROJECT_REF

# Dump schema only
supabase db dump -f backups/20260420_live_schema.sql

# Dump data only
supabase db dump --data-only -f backups/20260420_live_data.sql
```

### Option C — pg_dump with direct connection string
```bash
pg_dump "$DATABASE_URL" > backups/20260420_full_backup.sql
```
Find `DATABASE_URL` in Supabase Dashboard → Settings → Database → Connection string (URI mode).

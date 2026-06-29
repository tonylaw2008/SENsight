# Memory: Supabase Environment

Date: 2026-04-28

- The project uses self-hosted cloud Supabase. CLI commands like `supabase db pull` that require linking to a cloud project via a ref might not work natively without manual config. Use migrations directly and remember that standard managed cloud CLI behaviors might differ.
- We must remember this configuration for any database syncing, migrations, and CLI interactions.
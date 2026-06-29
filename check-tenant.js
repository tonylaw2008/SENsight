import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env') });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function check() {
  const { data: users, error } = await supabase.from('users').select('*').in('email', ['demo3.pt@sensight.hk', 'demo3.admin@sensight.hk']);
  console.log('Public Users:', users);

  const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
  const matchedAuth = authUsers.users.filter(u => u.email === 'demo3.pt@sensight.hk' || u.email === 'demo3.admin@sensight.hk');
  console.log('Auth Users (Metadata):', matchedAuth.map(u => ({ email: u.email, id: u.id, user_metadata: u.user_metadata })));
}

check();
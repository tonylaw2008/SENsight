import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
const adminFullName = process.env.ADMIN_FULL_NAME || 'System Administrator';

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function createAdmin() {
  const { data, error } = await supabase.auth.admin.listUsers();

  if (error) {
    console.error('Failed to list users:', error.message);
    process.exit(1);
  }

  const existingUser = data.users.find((user) => user.email === adminEmail);

  if (existingUser) {
    const { error: updateError } = await supabase.auth.admin.updateUserById(existingUser.id, {
      password: adminPassword,
      email_confirm: true,
      user_metadata: {
        full_name: adminFullName,
        role: 'admin',
      },
    });

    if (updateError) {
      console.error('Failed to update admin user:', updateError.message);
      process.exit(1);
    }

    console.log(`Updated existing admin user: ${adminEmail}`);
    return;
  }

  const { data: createdData, error: createError } = await supabase.auth.admin.createUser({
    email: adminEmail,
    password: adminPassword,
    email_confirm: true,
    user_metadata: {
      full_name: adminFullName,
      role: 'admin',
    },
  });

  if (createError) {
    console.error('Failed to create admin user:', createError.message);
    process.exit(1);
  }

  console.log(`Created admin user: ${createdData.user.email}`);
}

createAdmin();

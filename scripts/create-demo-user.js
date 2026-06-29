/**
 * create-demo-user.js
 *
 * Creates a demo_admin account and optionally seeds sample data for them.
 *
 * Usage:
 *   node scripts/create-demo-user.js --email <email> [options]
 *
 * Options:
 *   --email        Required. The demo user's email address.
 *   --name         Optional. Full name displayed in the UI (default: derived from email).
 *   --tenant-name  Optional. A friendly label for this demo sandbox (default: derived from email).
 *   --password     Optional. Login password (default: auto-generated, printed to console).
 *   --seed         Optional. Seed sample student data for this user (default: true).
 *   --no-seed      Skip seeding data (user account only).
 *   --clear        Optional. If re-running for an existing user, clear + re-seed their data.
 *
 * Examples:
 *   # Create with auto password + seed data
 *   node scripts/create-demo-user.js --email demo@client.com --tenant-name "Client A Demo"
 *
 *   # Create without seeding
 *   node scripts/create-demo-user.js --email demo@client.com --no-seed
 *
 *   # Re-seed an existing demo user
 *   node scripts/create-demo-user.js --email demo@client.com --seed --clear
 */

import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'module';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// ─────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────

const SUPABASE_URL     = process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// Parse CLI args
const rawArgs = process.argv.slice(2);
const args = {};
for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  if (arg === '--no-seed') { args.seed = false; continue; }
  if (arg.startsWith('--')) {
    const key = arg.slice(2);
    const next = rawArgs[i + 1];
    args[key] = next && !next.startsWith('--') ? next : true;
  }
}

const EMAIL       = args['email'];
const FULL_NAME   = args['name']
  || EMAIL?.split('@')[0]?.replace(/[._-]+/g, ' ')
       .replace(/\b\w/g, c => c.toUpperCase())
  || 'Demo User';
const TENANT_NAME = args['tenant-name'] || FULL_NAME;
const SHOULD_SEED = args['seed'] !== false;  // default true
const CLEAR       = args['clear'] === true || args['clear'] === 'true';

const ROLE        = args['role'] || 'demo_admin';

if (!EMAIL) {
  console.error('❌ --email is required');
  console.error('   Usage: node scripts/create-demo-user.js --email <email>');
  process.exit(1);
}

// Auto-generate a secure password if not provided
const PASSWORD = args['password'] || generatePassword();

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
  return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

async function check(label, { data, error }) {
  if (error) {
    console.error(`❌ ${label}:`, error.message);
    throw error;
  }
  return data;
}

// ─────────────────────────────────────────────────────────────
// Create or update the auth user
// ─────────────────────────────────────────────────────────────

async function upsertAuthUser() {
  // Check if user already exists
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) throw listErr;

  const existing = listData.users.find(u => u.email === EMAIL);

  if (existing) {
    console.log(`ℹ️  Auth user already exists: ${EMAIL} (${existing.id})`);

    // Update password and ensure role metadata is correct
    await check('Update auth user',
      await supabase.auth.admin.updateUserById(existing.id, {
        password: PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: FULL_NAME,
          role: ROLE,
          demo_tenant_name: TENANT_NAME,
        },
      })
    );

    return existing.id;
  }

  // Create new user
  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: {
      full_name: FULL_NAME,
      role: ROLE,
      demo_tenant_name: TENANT_NAME,
    },
  });

  if (createErr) {
    console.error('❌ Failed to create auth user:', createErr.message);
    throw createErr;
  }

  console.log(`✅ Auth user created: ${EMAIL} (${created.user.id})`);
  return created.user.id;
}

// ─────────────────────────────────────────────────────────────
// Ensure public.users profile has role and demo_tenant_id
// ─────────────────────────────────────────────────────────────

async function upsertProfile(authUid) {
  // If this is a sub-user (not a demo_admin), find the parent tenant ID
  let parentTenantId = null;
  if (ROLE !== 'demo_admin') {
    // Look up the demo_admin for this tenant name
    const { data: parent } = await supabase
      .from('users')
      .select('auth_user_id')
      .eq('role', 'demo_admin')
      // Try to find the admin by convention or metadata
      // The easiest reliable way is to find a demo_admin with the same demo_tenant_name
      // But we can't easily query jsonb directly without postgrest syntax, so let's get all and filter
      .limit(100);
      
    // Because we might not be able to easily query user_metadata from auth, 
    // let's fetch auth users to find the parent admin
    const { data: authData } = await supabase.auth.admin.listUsers();
    const parentAuth = authData.users.find(u => 
      u.user_metadata?.role === 'demo_admin' && 
      u.user_metadata?.demo_tenant_name === TENANT_NAME
    );
    
    if (parentAuth) {
      parentTenantId = parentAuth.id;
      console.log(`ℹ️  Found parent tenant ID: ${parentTenantId} for tenant '${TENANT_NAME}'`);
    } else {
      console.log(`⚠️  Warning: Could not find demo_admin for tenant '${TENANT_NAME}'. This sub-user will be orphaned.`);
    }
  } else {
    // For demo_admins, their tenant ID is their own user ID
    parentTenantId = authUid;
  }

  const { data: existing } = await supabase
    .from('users')
    .select('id, role, demo_tenant_id')
    .eq('auth_user_id', authUid)
    .maybeSingle();

  if (existing) {
    if (existing.role !== ROLE || existing.demo_tenant_id !== parentTenantId) {
      await check(`Update user role and tenant`,
        await supabase
          .from('users')
          .update({ 
            role: ROLE, 
            full_name: FULL_NAME,
            demo_tenant_id: parentTenantId 
          })
          .eq('auth_user_id', authUid)
      );
      console.log(`✅ Updated existing profile role → ${ROLE}, tenant → ${parentTenantId}`);
    } else {
      console.log(`ℹ️  Profile already has role: ${ROLE} and correct tenant`);
    }
    return;
  }

  // Profile missing — insert manually (trigger may not have run yet)
  await check('Create user profile',
    await supabase.from('users').insert({
      auth_user_id: authUid,
      email: EMAIL,
      full_name: FULL_NAME,
      role: ROLE,
      demo_tenant_id: parentTenantId
    })
  );
  console.log(`✅ Created user profile with role: ${ROLE}, tenant: ${parentTenantId}`);
}

// ─────────────────────────────────────────────────────────────
// Run seed script for this tenant
// ─────────────────────────────────────────────────────────────

async function runSeed(authUid) {
  const clearFlag = CLEAR ? '--clear' : '';
  const cmd = [
    'node',
    path.resolve(__dirname, 'seed-demo-tenant.js'),
    `--tenant-id ${authUid}`,
    `--tenant-name "${TENANT_NAME}"`,
    clearFlag,
  ].filter(Boolean).join(' ');

  console.log('\n🌱 Running seed script...\n');
  execSync(cmd, { stdio: 'inherit', cwd: path.resolve(__dirname, '..') });
}

// ─────────────────────────────────────────────────────────────
// Print summary
// ─────────────────────────────────────────────────────────────

function printSummary(authUid) {
  const appUrl = process.env.VITE_SUPABASE_URL
    ? process.env.APP_URL || '(your app URL)'
    : '(your app URL)';

  console.log('\n' + '═'.repeat(60));
  console.log('  🎉  Demo user ready!');
  console.log('═'.repeat(60));
  console.log(`  Tenant Name : ${TENANT_NAME}`);
  console.log(`  Tenant ID   : ${authUid}`);
  console.log(`  Email       : ${EMAIL}`);
  console.log(`  Password    : ${PASSWORD}`);
  console.log(`  Role        : ${ROLE}`);
  console.log(`  Data seeded : ${SHOULD_SEED ? 'Yes' : 'No'}`);
  console.log('─'.repeat(60));
  console.log('  ⚠️  Save these credentials — the password is shown once.');
  console.log('═'.repeat(60));
  console.log('');
}

// ─────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🚀 Creating demo user: ${EMAIL}\n`);

  const authUid = await upsertAuthUser();

  // Small delay to let the auth trigger create the public.users row
  await new Promise(r => setTimeout(r, 800));

  await upsertProfile(authUid);

  if (SHOULD_SEED) {
    await runSeed(authUid);
  }

  printSummary(authUid);
}

main().catch((err) => {
  console.error('\n❌ Failed:', err.message || err);
  process.exit(1);
});

const fs = require('fs');

const filesToFix = [
  'supabase/migrations/20260420000001_watch_groups_private.sql',
  'supabase/migrations/20260420000003_notifications_demo_isolation.sql',
  'supabase/migrations/20260504014254_fix_admin_demo_isolation.sql',
  'supabase/migrations/20260505100000_training_library_tenant_isolation.sql',
  'supabase/migrations/20260505132000_student_skill_ratings_tenant_isolation.sql',
];

let finalSql = `-- ============================================================
-- Fix Tenant Isolation for all remaining tables
-- ============================================================
`;

// Also append the annual reports logic we just created
const annualReportsSql = fs.readFileSync('supabase/migrations/20260506071014_annual_reports_tenant_isolation.sql', 'utf-8');

for (const file of filesToFix) {
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf-8');
    
    // Only extract the CREATE POLICY statements
    const policies = [];
    const regex = /create policy "([^"]+)" on public\.(\w+)[\s\S]*?(?=create policy|alter table|drop trigger|create trigger|create or replace|;$|drop policy|-- =================)/gi;
    
    let match;
    while ((match = regex.exec(content)) !== null) {
      policies.push({
        name: match[1],
        table: match[2],
        sql: match[0]
      });
    }
    
    if (policies.length > 0) {
      finalSql += `\n-- From ${file}\n`;
      for (const p of policies) {
        let fixedSql = p.sql
          .replace(/public\.is_demo_admin\(\)/g, 'public.is_demo_user()')
          .replace(/demo_tenant_id = auth\.uid\(\)/g, 'demo_tenant_id = public.get_my_demo_tenant_id()')
          .replace(/auth_user_id = auth\.uid\(\)/g, 'auth_user_id = auth.uid()');
        
        finalSql += `DROP POLICY IF EXISTS "${p.name}" ON public.${p.table};\n`;
        finalSql += fixedSql + '\n';
      }
    }
  }
}

finalSql += '\n' + annualReportsSql;

fs.writeFileSync('supabase/migrations/20260506071015_fix_all_missing_tenant_isolations.sql', finalSql);
console.log('Created 20260506071015_fix_all_missing_tenant_isolations.sql');

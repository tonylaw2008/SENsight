/**
 * seed-demo-tenant.js
 *
 * Seeds realistic sample data for a demo tenant.
 * Runs with the service role key (bypasses RLS) so demo_tenant_id
 * must be passed explicitly — the INSERT trigger does not fire here.
 *
 * Usage:
 *   node scripts/seed-demo-tenant.js --tenant-id <auth-uid> [--tenant-name <label>] [--clear]
 *
 * Options:
 *   --tenant-id    Required. The auth.uid() of the demo_admin user.
 *   --tenant-name  Optional. A friendly label shown in log output (default: "Demo").
 *   --clear        Optional. Delete existing demo data for this tenant before re-seeding.
 *
 * Example:
 *   node scripts/seed-demo-tenant.js --tenant-id abc123 --tenant-name "School A" --clear
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// ─────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// Parse CLI args
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, arg, i, arr) => {
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = arr[i + 1];
      acc.push([key, next && !next.startsWith('--') ? next : true]);
    }
    return acc;
  }, [])
);

const TENANT_ID   = args['tenant-id'];
const TENANT_NAME = args['tenant-name'] || 'Demo';
const CLEAR       = args['clear'] === true || args['clear'] === 'true';

if (!TENANT_ID) {
  console.error('❌ --tenant-id is required');
  console.error('   Usage: node scripts/seed-demo-tenant.js --tenant-id <auth-uid>');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function log(msg) {
  console.log(`[${TENANT_NAME}] ${msg}`);
}

async function check(label, { data, error }) {
  if (error) {
    console.error(`❌ ${label}:`, error.message);
    throw error;
  }
  return data;
}

// ─────────────────────────────────────────────────────────────
// Clear existing tenant data (optional)
// ─────────────────────────────────────────────────────────────

async function clearTenant() {
  log('🗑  Clearing existing demo data...');

  const prefix = `DEMO-${TENANT_ID.slice(0, 4).toUpperCase()}-`;

  // Delete by demo_tenant_id (normal case)
  await supabase.from('students').delete().eq('demo_tenant_id', TENANT_ID);

  // Also catch orphaned records from broken runs where the trigger
  // overwrote demo_tenant_id to NULL (service role had auth.uid() = NULL).
  // Those records still have the recognisable student_code prefix.
  await supabase.from('students').delete().like('student_code', `${prefix}%`);

  // Delete watch groups
  await supabase.from('watch_groups').delete().eq('demo_tenant_id', TENANT_ID);

  // Also delete stale welcome notifications for this tenant (by message match)
  await supabase.from('notifications').delete().eq('demo_tenant_id', TENANT_ID);

  log('✅ Existing demo data cleared.');
}

// ─────────────────────────────────────────────────────────────
// Seed
// ─────────────────────────────────────────────────────────────

async function seed() {
  // ── 1. Students ──────────────────────────────────────────────
  log('👤 Seeding students...');

  // All boolean NOT NULL columns must be present in every row.
  // supabase-js batch-inserts use the union of all keys, sending explicit
  // null for any missing key — which violates NOT NULL constraints.
  const BOOL_DEFAULTS = {
    dietary_alert:        false,
    epilepsy:             false,
    chair_safety_belt:    false,
    prn_suppository:      false,
    communication_disorder: false,
    helmet:               false,
    swallowing_disorder:  false,
    wheelchair:           false,
  };

  const studentsPayload = [
    {
      ...BOOL_DEFAULTS,
      student_code: `DEMO-${TENANT_ID.slice(0, 4).toUpperCase()}-001`,
      name_zh: '陳小明',
      name_en: 'Chan Siu-ming',
      gender: '男',
      date_of_birth: '2011-03-15',
      class_name: '2A',
      nationality: '香港',
      disability_types: ['ASD (自閉症譜系)', 'ADHD (專注力不足/過度活躍症)'],
      status: '在學',
      photo_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=ChanSiuMing&backgroundColor=b6e3f4',
      dietary_restrictions: '無',
      dietary_alert: false,
      medical_conditions: '輕度哮喘，天氣轉變時需注意',
      medications: '無',
      epilepsy: false,
      communication_disorder: true,
      communication_mode: '口語輔以圖卡',
      aac_tool_1: 'PECS 圖卡',
      helmet: false,
      indoor_mobility: '獨立步行',
      outdoor_mobility: '需成人陪同',
      swallowing_disorder: false,
      eating_mode: '自行進食',
      food_texture: '普通',
      dominant_hand: '右手',
      emergency_contact: '陳先生（父）',
      emergency_phone: '9123-4567',
      pt_goals: '改善步態穩定性',
      ot_goals: '提升手眼協調能力',
      st_goals: '擴展詞彙量及句式',
      academic_level: '小學二年級程度',
      behavior_notes: '情緒起伏較大，需要固定時間表',
      weekly_rehab_focus: ['OT', 'ST'],
      demo_tenant_id: TENANT_ID,
    },
    {
      ...BOOL_DEFAULTS,
      student_code: `DEMO-${TENANT_ID.slice(0, 4).toUpperCase()}-002`,
      name_zh: '林美玲',
      name_en: 'Lam Mei-ling',
      gender: '女',
      date_of_birth: '2010-07-22',
      class_name: '1B',
      nationality: '香港',
      disability_types: ['PD (肢體殘障)', '中度智障'],
      status: '在學',
      photo_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=LamMeiling&backgroundColor=ffdfbf',
      dietary_restrictions: '忌花生',
      dietary_alert: true,
      medical_conditions: '腦性麻痺（痙攣型）',
      medications: '巴氯芬 10mg 每日兩次',
      epilepsy: true,
      epilepsy_notes: '上次發作：2025年9月，持續約1分鐘',
      chair_safety_belt: true,
      communication_disorder: true,
      communication_mode: '眼神溝通 + AAC 裝置',
      aac_tool_1: 'iPad（Proloquo2Go）',
      helmet: true,
      indoor_mobility: '電動輪椅',
      outdoor_mobility: '電動輪椅',
      wheelchair: true,
      swallowing_disorder: true,
      eating_mode: '需協助進食',
      food_texture: '磨碎',
      fluid_thickener: '二號濃稠',
      dominant_hand: '右手（功能性差）',
      emergency_contact: '林太太（母）',
      emergency_phone: '9876-5432',
      pt_goals: '維持關節活動幅度，預防攣縮',
      ot_goals: '提升上肢功能，應用輔助科技',
      st_goals: 'AAC 裝置使用訓練',
      academic_level: '功能性識字',
      transport_mode: '學校專車（輪椅)',
      weekly_rehab_focus: ['PT', 'OT', 'ST'],
      demo_tenant_id: TENANT_ID,
    },
    {
      ...BOOL_DEFAULTS,
      student_code: `DEMO-${TENANT_ID.slice(0, 4).toUpperCase()}-003`,
      name_zh: '張偉強',
      name_en: 'Cheung Wai-keung',
      gender: '男',
      date_of_birth: '2009-11-08',
      class_name: '3A',
      nationality: '香港',
      disability_types: ['ASD (自閉症譜系)', '輕度智障'],
      status: '在學',
      photo_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=CheungWaikeung&backgroundColor=c0aede',
      dietary_restrictions: '素食',
      dietary_alert: false,
      medical_conditions: '無',
      medications: '利他能 18mg（早餐後）',
      epilepsy: false,
      communication_disorder: false,
      communication_mode: '口語',
      helmet: false,
      indoor_mobility: '獨立步行',
      outdoor_mobility: '獨立步行',
      swallowing_disorder: false,
      eating_mode: '自行進食',
      food_texture: '普通',
      dominant_hand: '右手',
      emergency_contact: '張先生（父）',
      emergency_phone: '9234-5678',
      pt_goals: '提升粗大動作協調',
      ot_goals: '提升精細動作及書寫能力',
      st_goals: '改善語用技巧及社交溝通',
      academic_level: '小學四年級程度（數學）/ 二年級程度（中英文）',
      behavior_notes: '對特定聲音敏感，需減感訓練',
      writing_hand: '右手',
      weekly_rehab_focus: ['OT', 'ST'],
      demo_tenant_id: TENANT_ID,
    },
    {
      ...BOOL_DEFAULTS,
      student_code: `DEMO-${TENANT_ID.slice(0, 4).toUpperCase()}-004`,
      name_zh: '黃欣怡',
      name_en: 'Wong Yan-yi',
      gender: '女',
      date_of_birth: '2012-05-30',
      class_name: '2B',
      nationality: '香港',
      disability_types: ['PD (肢體殘障)'],
      status: '在學',
      photo_url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=WongYanyi&backgroundColor=d1d4f9',
      dietary_restrictions: '無',
      dietary_alert: false,
      medical_conditions: '脊柱側彎（輕度）',
      medications: '無',
      epilepsy: false,
      communication_disorder: false,
      communication_mode: '口語',
      helmet: false,
      indoor_mobility: '手動輪椅（部分自推）',
      outdoor_mobility: '手動輪椅（需協助）',
      wheelchair: true,
      swallowing_disorder: false,
      eating_mode: '自行進食（需適應器）',
      food_texture: '普通',
      dominant_hand: '左手',
      emergency_contact: '黃太太（母）',
      emergency_phone: '9345-6789',
      pt_goals: '改善軀幹穩定性及推輪椅技巧',
      ot_goals: '提升日常生活技能（穿衣、梳洗）',
      st_goals: '無',
      academic_level: '小學一年級程度',
      transport_mode: '學校專車（輪椅）',
      seating_requirement: '訂製座椅及腰椎支撐',
      weekly_rehab_focus: ['PT', 'OT'],
      demo_tenant_id: TENANT_ID,
    },
  ];

  const students = await check('Insert students',
    await supabase.from('students').insert(studentsPayload).select('id, name_zh, student_code')
  );

  log(`✅ Created ${students.length} students`);
  const [s1, s2, s3, s4] = students;

  // ── 2. Therapy Records ────────────────────────────────────────
  log('🩺 Seeding therapy records...');

  const therapyRecords = [
    // Chan Siu-ming – OT
    {
      student_id: s1.id,
      record_type: 'OT',
      date: daysAgo(30),
      year: '2025-2026',
      professional_report: '陳小明手眼協調能力有所改善，能完成簡單的拼圖任務（6塊）。建議繼續訓練精細動作及書寫前技巧。',
      status: '已確認',
      confirmed_by: '鄭治療師',
      confirmed_date: daysAgo(28),
      goals: '完成8塊拼圖；提升執筆穩定性',
      progress_score: 3,
    },
    // Chan Siu-ming – ST
    {
      student_id: s1.id,
      record_type: 'ST',
      date: daysAgo(14),
      year: '2025-2026',
      professional_report: '詞彙量較上季增加約15%，能使用簡單句子表達需要。情境理解仍需進一步訓練。',
      status: '已確認',
      confirmed_by: '吳治療師',
      confirmed_date: daysAgo(12),
      goals: '掌握50個功能性詞語；能用3字句表達',
      progress_score: 4,
    },
    // Lam Mei-ling – PT
    {
      student_id: s2.id,
      record_type: 'PT',
      date: daysAgo(21),
      year: '2025-2026',
      professional_report: '髖關節活動幅度維持良好，痙攣程度穩定。開始試行站立架訓練每次20分鐘。建議每週2次站立訓練。',
      status: '已確認',
      confirmed_by: '李治療師',
      confirmed_date: daysAgo(19),
      goals: '維持髖關節外展45度；站立架每次30分鐘',
      progress_score: 3,
    },
    // Lam Mei-ling – OT
    {
      student_id: s2.id,
      record_type: 'OT',
      date: daysAgo(7),
      year: '2025-2026',
      professional_report: '已能獨立使用AAC裝置選擇食物及飲品（共12個圖標）。上肢痙攣對AAC操作造成影響，建議調整按鍵大小。',
      status: '草稿',
      goals: '擴展AAC圖標至30個；提升選擇準確率至85%',
      progress_score: 4,
    },
    // Cheung Wai-keung – ST
    {
      student_id: s3.id,
      record_type: 'ST',
      date: daysAgo(10),
      year: '2025-2026',
      professional_report: '語用技巧進步明顯，能主動開始對話及維持話題。對話輪替（turn-taking）練習中，成功率達70%。',
      status: '已確認',
      confirmed_by: '吳治療師',
      confirmed_date: daysAgo(8),
      goals: '對話輪替成功率達80%；減少話題偏移',
      progress_score: 4,
    },
    // Wong Yan-yi – PT
    {
      student_id: s4.id,
      record_type: 'PT',
      date: daysAgo(5),
      year: '2025-2026',
      professional_report: '軀幹穩定性訓練進展良好，坐姿維持時間由5分鐘延長至15分鐘。輪椅推行技巧需繼續練習（斜坡控制）。',
      status: '草稿',
      goals: '坐姿維持20分鐘；獨立推輪椅（平地）50米',
      progress_score: 3,
    },
  ];

  await check('Insert therapy records',
    await supabase.from('therapy_records').insert(therapyRecords)
  );
  log(`✅ Created ${therapyRecords.length} therapy records`);


  // ── 4. Milestones ────────────────────────────────────────────
  log('🏆 Seeding milestones...');

  const milestones = [
    {
      student_id: s1.id,
      category: 'OT',
      title: '首次獨立完成6塊拼圖',
      description: '陳小明首次在無提示下獨立完成6塊拼圖，用時約3分鐘。',
      achieved_date: daysAgo(25),
      level: '一般',
      recorded_by: '鄭治療師',
    },
    {
      student_id: s1.id,
      category: 'ST',
      title: '使用3字句主動表達需要',
      description: '陳小明在用餐時主動說出「我要飲水」，是首次使用3字句自發性表達。',
      achieved_date: daysAgo(10),
      level: '重要',
      recorded_by: '吳治療師',
    },
    {
      student_id: s2.id,
      category: 'OT',
      title: 'AAC裝置獨立選擇食物',
      description: '林美玲首次在無提示下使用AAC裝置成功選擇午餐選項（共3項中選1）。',
      achieved_date: daysAgo(15),
      level: '重要',
      recorded_by: '鄭治療師',
    },
    {
      student_id: s3.id,
      category: 'ST',
      title: '成功維持話題3個來回',
      description: '張偉強在角色扮演活動中首次成功維持話題達3個輪替，無偏題。',
      achieved_date: daysAgo(8),
      level: '一般',
      recorded_by: '吳治療師',
    },
    {
      student_id: s4.id,
      category: 'PT',
      title: '坐姿維持15分鐘',
      description: '黃欣怡完成15分鐘無支撐坐姿，較上月提升10分鐘。',
      achieved_date: daysAgo(3),
      level: '一般',
      recorded_by: '李治療師',
    },
  ];

  await check('Insert milestones',
    await supabase.from('milestones').insert(milestones)
  );
  log(`✅ Created ${milestones.length} milestones`);

  // ── 5. Contact Logs ──────────────────────────────────────────
  log('📞 Seeding contact logs...');

  const contactLogs = [
    {
      student_id: s1.id,
      contact_type: '電話',
      summary: '通知家長OT進度',
      detail: '向陳先生匯報小明本月OT訓練進展，家長表示在家亦有按建議練習。',
      follow_up: '下次覆診前再致電跟進',
      teacher_name: '鄭治療師',
      date: daysAgo(20),
    },
    {
      student_id: s2.id,
      contact_type: '會面',
      summary: '與林太討論AAC使用情況',
      detail: '林太表示在家中美玲較少主動使用AAC，建議於家中設立溝通板。提供家居練習指引。',
      follow_up: '兩週後電話跟進',
      teacher_name: '吳治療師',
      date: daysAgo(12),
    },
    {
      student_id: s3.id,
      contact_type: '書面',
      summary: '藥物調整通知',
      detail: '家長來函通知偉強利他能由10mg調整至18mg，已更新學生記錄。',
      follow_up: '觀察行為及專注力變化，下月ST評估時記錄',
      teacher_name: '李老師',
      date: daysAgo(5),
    },
  ];

  await check('Insert contact logs',
    await supabase.from('contact_logs').insert(contactLogs)
  );
  log(`✅ Created ${contactLogs.length} contact logs`);

  // ── 6. Watch Group ───────────────────────────────────────────
  log('👁  Seeding watch group...');

  // Get demo user's email from public.users to use as owner_email
  const { data: demoUser } = await supabase
    .from('users')
    .select('email')
    .eq('auth_user_id', TENANT_ID)
    .maybeSingle();

  const ownerEmail = demoUser?.email ?? 'demo@xcb-sen.hk';

  const [wg] = await check('Insert watch group',
    await supabase.from('watch_groups').insert([{
      name: '重點關注學生',
      description: '需要額外跟進的學生群組',
      color: '#f59e0b',
      owner_email: ownerEmail,
      demo_tenant_id: TENANT_ID,
    }]).select('id')
  );

  await check('Insert watch group students',
    await supabase.from('watch_group_students').insert([
      { group_id: wg.id, student_id: s2.id },
      { group_id: wg.id, student_id: s4.id },
    ])
  );
  log('✅ Created 1 watch group with 2 students');

  // ── 7. Notifications ─────────────────────────────────────────
  // Only seed a single welcome notice tagged with this tenant's ID.
  // All other notifications (new goals, alerts, etc.) are generated
  // automatically by DB triggers when demo users interact with the app.
  log('🔔 Seeding welcome notification...');

  await check('Insert welcome notification',
    await supabase.from('notifications').insert([
      {
        title: '歡迎使用示範系統',
        message: `您正在瀏覽「${TENANT_NAME}」的示範環境。所有資料均為虛構，可自由探索各功能。`,
        type: 'info',
        target_roles: ['demo_admin'],
        demo_tenant_id: TENANT_ID,
      },
    ])
  );
  log('✅ Created 1 welcome notification');

  console.log('');
  log('🎉 Demo tenant seeding complete!');
  log(`   Tenant ID   : ${TENANT_ID}`);
  log(`   Students    : ${students.map(s => s.name_zh).join(', ')}`);
  log(`   Watch group : 重點關注學生 (${s2.name_zh}, ${s4.name_zh})`);
}

// ─────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🌱 Seeding demo tenant: "${TENANT_NAME}" (${TENANT_ID})\n`);

  if (CLEAR) {
    await clearTenant();
  }

  await seed();
}

main().catch((err) => {
  console.error('\n❌ Seed failed:', err.message || err);
  process.exit(1);
});

export const ROLES = [
  { value: 'principal', label: '校長' },
  { value: 'vice_principal', label: '副校長' },
  { value: 'assistant_principal', label: '助理校長 (學段統籌)' },
  { value: 'subject_head', label: '科主任' },
  { value: 'class_teacher', label: '班主任' },
  { value: 'subject_teacher', label: '學科教師' },
  { value: 'pt', label: 'PT (物理治療師)' },
  { value: 'ot', label: 'OT (職業治療師)' },
  { value: 'st', label: 'ST (言語治療師)' },
  { value: 'social_worker', label: '社工' },
  { value: 'nurse', label: '護士' },
  { value: 'ta', label: '教學助理 (TA)' },
  { value: 'janitor', label: '工友' },
  { value: 'admin', label: '系統管理員' },
  { value: 'demo_admin', label: '示範帳號 (Demo)' },
];

export const ROLE_LABELS = Object.fromEntries(ROLES.map(r => [r.value, r.label]));

export const ADMIN_ROLES = ['admin', 'principal', 'vice_principal', 'assistant_principal'];

/** Roles that receive full admin-like UI access but with isolated sandbox data. */
export const DEMO_ROLES = ['demo_admin'];

/** Normalize role strings from DB / auth metadata (e.g. "Admin", " ADMIN ") → "admin". */
export function normalizeAppRole(role) {
  if (role == null || role === '') return 'authenticated';
  return String(role).trim().toLowerCase();
}

export const DISABILITY_TYPES = [
  'PD (肢體殘障)',
  'ASD (自閉症譜系)',
  'ADHD (專注力不足/過度活躍症)',
  '輕度智障',
  '中度智障',
  '嚴重智障',
];

// 6 year levels: 1=11-12yr, 2=12-13yr, 3=13-14yr, 4=14-15yr, 5=15-16yr, 6=16-18yr
// A = 輕度智障或無智障, B = 中度/嚴重智障
export const CLASSES = ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B', '5A', '5B', '6A', '6B'];

export const SUBJECTS = ['中文', '英文', '數學', '常識', '音樂', '體育', '視覺藝術', '生活技能'];

export const DATA_CATEGORIES = [
  { key: 'basic', label: '個人基本資料', color: 'blue' },
  { key: 'medical', label: '飲食與醫療', color: 'red' },
  { key: 'pt', label: '物理治療 (PT)', color: 'green' },
  { key: 'ot', label: '職業治療 (OT)', color: 'purple' },
  { key: 'st', label: '言語治療 (ST)', color: 'orange' },
  { key: 'play_therapy', label: '遊戲治療', color: 'sky' },
  { key: 'emotion_therapy', label: '情緒治療', color: 'pink' },
  { key: 'behavior_therapy', label: '行為治療', color: 'amber' },
  { key: 'subjects', label: '學科', color: 'indigo' },
  { key: 'social', label: '家庭與社工', color: 'pink' },
  { key: 'academic', label: '學業與行為', color: 'amber' },
  { key: 'transport', label: '交通與安全', color: 'emerald' },
  { key: 'behavior', label: '行為紀錄', color: 'slate' },
  { key: 'learning', label: '學習進度與里程碑', color: 'indigo' },
];

export const REHAB_ICONS = {
  '握筆': '✏️',
  '坐姿': '🪑',
  '輪椅轉移': '♿',
  '口肌訓練': '👄',
  '進食訓練': '🍽️',
  '站立訓練': '🧍',
  '手眼協調': '👁️',
  '社交技巧': '🤝',
  '感覺統合': '🧠',
  '呼吸訓練': '💨',
};
/**
 * Case 42: shared therapy tab / goal type definitions.
 */

export const CORE_THERAPY_TYPES = ['PT', 'OT', 'ST'];

/** Profile tabs replacing 班主任訓練 */
export const EXTENDED_THERAPY_TABS = [
  {
    permKey: 'play_therapy',
    tabValue: 'play_therapy',
    label: '遊戲治療',
    type: '遊戲治療',
    color: 'blue',
    badge: 'bg-blue-100 text-blue-700',
    border: 'border-l-blue-500',
    score: 'bg-blue-500',
    dot: 'bg-blue-500',
    text: 'text-blue-600',
    bgSoft: 'bg-blue-50 border-blue-200',
    hex: '#3b82f6',
    goalField: 'play_therapy_goals',
    libraryBadge: 'bg-blue-100 text-blue-700 border-blue-200',
    skillDims: ['遊戲參與', '感官探索', '規律互動', '象徵遊戲'],
    canEditRoles: ['class_teacher', 'subject_head', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
    libraryEditRoles: ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal', 'nurse'],
  },
  {
    permKey: 'emotion_therapy',
    tabValue: 'emotion_therapy',
    label: '情緒治療',
    type: '情緒治療',
    color: 'pink',
    badge: 'bg-pink-100 text-pink-700',
    border: 'border-l-pink-500',
    score: 'bg-pink-500',
    dot: 'bg-pink-500',
    text: 'text-pink-600',
    bgSoft: 'bg-pink-50 border-pink-200',
    hex: '#ec4899',
    goalField: 'emotion_therapy_goals',
    libraryBadge: 'bg-pink-100 text-pink-700 border-pink-200',
    skillDims: ['情緒辨認', '情緒表達', '情緒調節', '同理回應'],
    canEditRoles: ['class_teacher', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
    libraryEditRoles: ['class_teacher', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  },
  {
    permKey: 'behavior_therapy',
    tabValue: 'behavior_therapy',
    label: '行為治療',
    type: '行為治療',
    color: 'amber',
    badge: 'bg-amber-100 text-amber-800',
    border: 'border-l-amber-500',
    score: 'bg-amber-500',
    dot: 'bg-amber-500',
    text: 'text-amber-700',
    bgSoft: 'bg-amber-50 border-amber-200',
    hex: '#f59e0b',
    goalField: 'behavior_therapy_goals',
    libraryBadge: 'bg-amber-100 text-amber-800 border-amber-200',
    skillDims: ['課堂行為', '同儕互動', '任務專注', '遵守規則'],
    canEditRoles: ['class_teacher', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
    libraryEditRoles: ['class_teacher', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  },
  {
    permKey: 'subjects',
    tabValue: 'subjects',
    label: '學科',
    type: '學科',
    color: 'indigo',
    badge: 'bg-indigo-100 text-indigo-700',
    border: 'border-l-indigo-500',
    score: 'bg-indigo-500',
    dot: 'bg-indigo-500',
    text: 'text-indigo-600',
    bgSoft: 'bg-indigo-50 border-indigo-200',
    hex: '#6366f1',
    goalField: 'subject_goals',
    libraryBadge: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    skillDims: ['理解', '表達', '應用', '參與度'],
    canEditRoles: ['subject_teacher', 'subject_head', 'class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
    libraryEditRoles: ['subject_teacher', 'subject_head', 'class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  },
];

export const ALL_GOAL_TYPES = [...CORE_THERAPY_TYPES, ...EXTENDED_THERAPY_TABS.map((t) => t.type)];

export const EXTENDED_PERM_KEYS = EXTENDED_THERAPY_TABS.map((t) => t.permKey);

export const LEGACY_TAB_REDIRECT = { game_therapy: 'play_therapy' };

export function expandLegacyCategories(categories = []) {
  if (!categories.includes('game_therapy')) return categories;
  return [
    ...categories.filter((c) => c !== 'game_therapy'),
    ...EXTENDED_PERM_KEYS,
  ];
}

export function buildTypeStyleMap() {
  const map = {
    PT: { badge: 'bg-green-100 text-green-700', border: 'border-l-green-500', score: 'bg-green-500', dot: 'bg-green-500', text: 'text-green-600', bgSoft: 'bg-green-50 border-green-200', hex: '#22c55e' },
    OT: { badge: 'bg-purple-100 text-purple-700', border: 'border-l-purple-500', score: 'bg-purple-500', dot: 'bg-purple-500', text: 'text-purple-600', bgSoft: 'bg-purple-50 border-purple-200', hex: '#a855f7' },
    ST: { badge: 'bg-orange-100 text-orange-700', border: 'border-l-orange-500', score: 'bg-orange-500', dot: 'bg-orange-500', text: 'text-orange-600', bgSoft: 'bg-orange-50 border-orange-200', hex: '#f97316' },
  };
  for (const t of EXTENDED_THERAPY_TABS) {
    map[t.type] = {
      badge: t.badge,
      border: t.border,
      score: t.score,
      dot: t.dot,
      text: t.text,
      bgSoft: t.bgSoft,
      hex: t.hex,
    };
  }
  return map;
}

export function buildSkillDimensions() {
  const dims = {
    PT: ['大肌肉', '小肌肉', '平衡', '協調'],
    OT: ['精細動作', '生活自理', '感覺統合', '認知'],
    ST: ['語言理解', '語言表達', '構音', '溝通'],
  };
  for (const t of EXTENDED_THERAPY_TABS) {
    dims[t.type] = t.skillDims;
  }
  return dims;
}

export function buildCategoryToType() {
  return {
    pt: 'PT',
    ot: 'OT',
    st: 'ST',
    game_therapy: '遊戲治療',
    ...Object.fromEntries(EXTENDED_THERAPY_TABS.map((t) => [t.permKey, t.type])),
  };
}

export function buildOverviewTherapyRows() {
  return [
    { type: 'PT', label: 'PT 物理治療', color: 'bg-green-500', textColor: 'text-green-600', access: 'pt', goalField: 'pt_goals' },
    { type: 'OT', label: 'OT 職業治療', color: 'bg-purple-500', textColor: 'text-purple-600', access: 'ot', goalField: 'ot_goals' },
    { type: 'ST', label: 'ST 言語治療', color: 'bg-orange-500', textColor: 'text-orange-600', access: 'st', goalField: 'st_goals' },
    ...EXTENDED_THERAPY_TABS.map((t) => ({
      type: t.type,
      label: t.label,
      color: t.score,
      textColor: t.text,
      access: t.permKey,
      goalField: t.goalField,
    })),
  ];
}

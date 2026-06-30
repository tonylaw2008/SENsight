/**
 * Server-side role access normalization (Case 42 therapy tabs + legacy game_therapy).
 */

export const ACCESS_LABELS = {
  basic: '個人基本資料',
  medical: '醫療記錄',
  pt: 'PT 物理治療',
  ot: 'OT 職業治療',
  st: 'ST 言語治療',
  play_therapy: '遊戲治療',
  emotion_therapy: '情緒治療',
  behavior_therapy: '行為治療',
  subjects: '學科',
  social: '社工',
  academic: '學業行為',
  transport: '交通安全',
  behavior: '行為紀錄',
  learning: '里程碑與成長軌跡',
  game_therapy: '遊戲治療（舊權限）',
};

const GOAL_TYPE_TO_ACCESS = {
  PT: 'pt',
  OT: 'ot',
  ST: 'st',
  遊戲治療: 'play_therapy',
  班主任訓練: 'play_therapy',
  遊戲訓練: 'play_therapy',
  情緒治療: 'emotion_therapy',
  行為治療: 'behavior_therapy',
  學科: 'subjects',
};

export function normalizeRoleAccess(permissions = {}) {
  const access = Object.fromEntries(
    Object.entries(permissions).map(([k, v]) => [k, Array.isArray(v) ? v[0] === 1 : Boolean(v)]),
  );
  if (access.game_therapy) {
    access.play_therapy = access.play_therapy || access.game_therapy;
    access.emotion_therapy = access.emotion_therapy || access.game_therapy;
    access.behavior_therapy = access.behavior_therapy || access.game_therapy;
    access.subjects = access.subjects || access.academic || access.game_therapy;
  }
  return access;
}

export function canAccessGoalType(access, type) {
  if (!type) return false;
  const key = GOAL_TYPE_TO_ACCESS[type];
  if (key) return Boolean(access[key]);
  return Boolean(access.learning);
}

export function formatAccessDesc(access) {
  return Object.entries(access)
    .filter(([, v]) => v)
    .map(([k]) => ACCESS_LABELS[k])
    .filter(Boolean)
    .join('、') || '無';
}

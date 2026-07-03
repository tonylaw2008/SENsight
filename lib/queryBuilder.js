/**
 * Part 3 Case 35: safe dynamic query builder (no raw SQL from user input).
 */

export const ALLOWED_LOGIC = new Set(['and', 'or']);

export const ALLOWED_OPERATORS = {
  string: new Set(['eq', 'neq', 'contains']),
  number: new Set(['eq', 'neq', 'gt', 'gte', 'lt', 'lte']),
  array: new Set(['in']),
};

export const FIELD_DEFS = {
  name_zh: { type: 'string', label: '中文姓名' },
  name_en: { type: 'string', label: '英文姓名' },
  student_code: { type: 'string', label: '學生編號' },
  class_name: { type: 'string', label: '班別' },
  gender: { type: 'string', label: '性別' },
  nationality: { type: 'string', label: '國籍' },
  status: { type: 'string', label: '就學狀態' },
  age: { type: 'number', label: '年齡' },
  goal_title: { type: 'string', label: '訓練目標名稱', virtual: true },
  skill_score: { type: 'number', label: '能力維度評分', virtual: true },
};

const SQL_INJECTION_PATTERNS = [
  /(\b)(select|insert|update|delete|drop|union|alter|create|truncate|exec|execute)(\b)/i,
  /;|--|\/\*|\*\//,
  /'\s*or\s*'/i,
];

const MAX_DEPTH = 3;
const MAX_CONDITIONS = 20;

function isSafeScalar(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'boolean') return true;
  if (typeof value === 'string') {
    if (value.length > 500) return false;
    return !SQL_INJECTION_PATTERNS.some((re) => re.test(value));
  }
  return false;
}

function normalizeCondition(raw, path = 'filter') {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, status: 400, error: `${path}: invalid condition` };
  }

  const field = String(raw.field || '').trim();
  const def = FIELD_DEFS[field];
  if (!def) {
    return { ok: false, status: 400, error: `${path}: field not allowed` };
  }

  const op = String(raw.op || raw.operator || '').trim().toLowerCase();
  const allowedOps = ALLOWED_OPERATORS[def.type];
  if (!allowedOps?.has(op)) {
    return { ok: false, status: 400, error: `${path}: operator not allowed` };
  }

  let value = raw.value;
  if (op === 'in') {
    if (!Array.isArray(value) || value.length === 0 || value.length > 50) {
      return { ok: false, status: 400, error: `${path}: invalid in value` };
    }
    if (!value.every((v) => isSafeScalar(v))) {
      return { ok: false, status: 400, error: `${path}: unsafe value` };
    }
  } else if (!isSafeScalar(value)) {
    return { ok: false, status: 400, error: `${path}: unsafe value` };
  }

  if (def.type === 'number' && op !== 'in') {
    value = Number(value);
    if (!Number.isFinite(value)) {
      return { ok: false, status: 400, error: `${path}: number required` };
    }
  }

  const meta = {};
  if (field === 'skill_score') {
    const type = String(raw.meta?.type || raw.skill_type || '').trim();
    const dimension = String(raw.meta?.dimension || raw.dimension || '').trim();
    if (!type || !dimension || !isSafeScalar(type) || !isSafeScalar(dimension)) {
      return { ok: false, status: 400, error: `${path}: skill_score requires meta.type and meta.dimension` };
    }
    meta.type = type;
    meta.dimension = dimension;
  }

  return {
    ok: true,
    condition: {
      field,
      op,
      value: op === 'in' ? value.map(String) : value,
      ...(Object.keys(meta).length ? { meta } : {}),
    },
  };
}

export function validateFilterQuery(input, depth = 0, path = 'filter') {
  if (!input || typeof input !== 'object') {
    return { ok: false, status: 400, error: 'filter must be an object' };
  }
  if (depth > MAX_DEPTH) {
    return { ok: false, status: 400, error: 'filter nesting too deep' };
  }

  if (Array.isArray(input.conditions)) {
    if (input.field || input.op !== undefined || input.value !== undefined) {
      return { ok: false, status: 400, error: 'ambiguous filter shape' };
    }
    if (input.conditions.length > MAX_CONDITIONS) {
      return { ok: false, status: 400, error: 'too many conditions' };
    }
    const logic = String(input.logic || 'and').toLowerCase();
    if (!ALLOWED_LOGIC.has(logic)) {
      return { ok: false, status: 400, error: 'invalid logic' };
    }
    const conditions = [];
    for (let i = 0; i < input.conditions.length; i++) {
      const child = input.conditions[i];
      if (child?.conditions) {
        const nested = validateFilterQuery(child, depth + 1, `${path}.conditions[${i}]`);
        if (!nested.ok) return nested;
        conditions.push(nested.filter);
      } else {
        const parsed = normalizeCondition(child, `${path}.conditions[${i}]`);
        if (!parsed.ok) return parsed;
        conditions.push(parsed.condition);
      }
    }
    return { ok: true, filter: { logic, conditions } };
  }

  const single = normalizeCondition(input, path);
  if (!single.ok) return single;
  return { ok: true, filter: { logic: 'and', conditions: [single.condition] } };
}

function compareString(left, op, right) {
  const l = String(left ?? '').toLowerCase();
  const r = String(right ?? '').toLowerCase();
  switch (op) {
    case 'eq': return l === r;
    case 'neq': return l !== r;
    case 'contains': return l.includes(r);
    default: return false;
  }
}

function compareNumber(left, op, right) {
  const l = Number(left);
  const r = Number(right);
  if (!Number.isFinite(l) || !Number.isFinite(r)) return false;
  switch (op) {
    case 'eq': return l === r;
    case 'neq': return l !== r;
    case 'gt': return l > r;
    case 'gte': return l >= r;
    case 'lt': return l < r;
    case 'lte': return l <= r;
    default: return false;
  }
}

function getSkillScore(studentId, meta, skillRatings = []) {
  const row = skillRatings.find(
    (r) => r.student_id === studentId
      && r.type === meta.type
      && (r.dimension === meta.dimension || r.skill_dimension_id === meta.dimension_id),
  );
  return row?.score ?? null;
}

function getGoalTitle(studentId, goals = []) {
  const titles = goals.filter((g) => g.student_id === studentId).map((g) => g.title).filter(Boolean);
  return titles.join(' ');
}

function evalCondition(student, condition, context = {}) {
  const { skillRatings = [], goals = [] } = context;
  const { field, op, value, meta } = condition;

  if (field === 'skill_score') {
    const score = getSkillScore(student.id, meta, skillRatings);
    if (score == null) return false;
    return compareNumber(score, op, value);
  }

  if (field === 'goal_title') {
    const titleBlob = getGoalTitle(student.id, goals);
    return compareString(titleBlob, op, value);
  }

  const def = FIELD_DEFS[field];
  const raw = student[field];
  if (def.type === 'number') return compareNumber(raw, op, value);
  if (op === 'in') return value.map(String).includes(String(raw ?? ''));
  return compareString(raw, op, value);
}

function evalGroup(student, group, context) {
  const { logic, conditions } = group;
  const results = conditions.map((c) => (
    c.conditions ? evalGroup(student, c, context) : evalCondition(student, c, context)
  ));
  return logic === 'or' ? results.some(Boolean) : results.every(Boolean);
}

export function applyStudentFilter(students, filter, context = {}) {
  if (!filter?.conditions?.length) return students;
  return students.filter((s) => evalGroup(s, filter, context));
}

export function studentToExportRow(student) {
  return {
    學生編號: student.student_code || student.student_id || '',
    中文姓名: student.name_zh || '',
    英文姓名: student.name_en || '',
    班別: student.class_name ? `${student.class_name}班` : '',
    性別: student.gender || '',
    國籍: student.nationality || '',
    就學狀態: student.status || '',
    年齡: student.age ?? '',
    出生日期: student.date_of_birth || '',
  };
}

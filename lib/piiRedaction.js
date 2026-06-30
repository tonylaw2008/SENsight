/**
 * PII redaction for outbound LLM requests.
 * Inbound: rehydrateForClient restores aliases to real values for display (no marker suffix).
 */

const PHONE_PATTERNS = [
  /(?:\+?852[\s-]?)?[569]\d{3}[\s-]?\d{4}/g,
  /(?:\+?852[\s-]?)?[23]\d{3}[\s-]?\d{4}/g,
  /(?:\+?853[\s-]?)?6\d{3}[\s-]?\d{4}/g,
  /(?:\+?86[\s-]?)?1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}/g,
  /\b\d{4}[\s-]?\d{4}\b/g,
];

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function maskPhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 4) return '****';
  const keepStart = Math.min(4, Math.floor(digits.length / 3));
  const keepEnd = 2;
  const midLen = digits.length - keepStart - keepEnd;
  if (midLen <= 0) return '*'.repeat(digits.length);
  return digits.slice(0, keepStart) + '*'.repeat(Math.min(midLen, 6)) + digits.slice(-keepEnd);
}

export function maskPhonesInText(text) {
  if (!text) return '';
  let out = String(text);
  for (const re of PHONE_PATTERNS) {
    out = out.replace(re, (m) => maskPhone(m));
  }
  out = out.replace(EMAIL_PATTERN, '[電郵已遮蔽]');
  return out;
}

export function resolveStudentAiAlias(student, index = 0) {
  if (student?.ai_public_id) return student.ai_public_id;
  if (student?.student_code) {
    const tail = String(student.student_code).match(/(\d+)\s*$/);
    if (tail) return `Stud${String(tail[1]).padStart(3, '0')}`;
  }
  const short = String(student?.id || index).replace(/-/g, '').slice(0, 6).toUpperCase();
  return `Stud_${short || String(index + 1).padStart(3, '0')}`;
}

export function resolveStaffAiAlias(user, index = 0) {
  if (user?.ai_public_id) return user.ai_public_id;
  const short = String(user?.id || user?.auth_user_id || index).replace(/-/g, '').slice(0, 8).toUpperCase();
  return `Teac_${short || String(index + 1).padStart(3, '0')}`;
}

export function buildAliasMaps({ students = [], staff = [] } = {}) {
  const tokenToReal = new Map();
  const realToToken = new Map();

  /** @param {boolean} forRehydrate - if false, only redact outbound (e.g. student_code) */
  const addPair = (real, token, forRehydrate = true) => {
    const r = String(real || '').trim();
    const t = String(token || '').trim();
    if (!r || !t || r.length < 2) return;
    if (!realToToken.has(r)) realToToken.set(r, t);
    if (forRehydrate && !tokenToReal.has(t)) tokenToReal.set(t, r);
  };

  students.forEach((s, i) => {
    const alias = resolveStudentAiAlias(s, i);
    if (s.name_zh) addPair(s.name_zh, alias, true);
    if (s.name_en) addPair(s.name_en, alias, true);
    if (s.student_code) addPair(s.student_code, alias, false);
    if (s.emergency_contact) addPair(s.emergency_contact, `${alias}_EC`, false);
    if (s.father_name) addPair(s.father_name, `${alias}_父`, false);
    if (s.mother_name) addPair(s.mother_name, `${alias}_母`, false);
  });

  staff.forEach((u, i) => {
    const alias = resolveStaffAiAlias(u, i);
    if (u.full_name) addPair(u.full_name, alias, true);
    if (u.email) addPair(u.email, `${alias}_email`, false);
  });

  return { tokenToReal, realToToken };
}

export function redactText(text, maps) {
  if (!text) return '';
  let out = String(text);
  if (maps?.realToToken?.size) {
    const entries = [...maps.realToToken.entries()].sort((a, b) => b[0].length - a[0].length);
    for (const [real, token] of entries) {
      out = out.replace(new RegExp(escapeRegExp(real), 'gi'), token);
    }
  }
  return maskPhonesInText(out);
}

function legacyAliasesForStudent(s) {
  const aliases = [];
  const code = String(s.student_code || '').replace(/[^A-Za-z0-9]/g, '');
  if (code.length >= 4) aliases.push(`Stud_${code.slice(-8)}`);
  return aliases;
}

function allAliasesForStudent(s) {
  const primary = s._aiAlias || resolveStudentAiAlias(s);
  return [...new Set([primary, ...legacyAliasesForStudent(s), ...(s._legacyAliases || [])])];
}

function findStudentForStudToken(matchedToken, students = []) {
  for (const s of students) {
    if (!s.name_zh) continue;
    for (const alias of allAliasesForStudent(s)) {
      if (alias && alias === matchedToken) return s;
    }
  }
  return null;
}

const STUD_TOKEN_RE = /Stud(?:_\w+|\d{3,})/g;

/** Pin 【學生】 line to the one matched DB row (prevents wrong alias rehydrate). */
export function pinSingleStudentHeader(text, students = []) {
  if (students.length !== 1 || !students[0]?.name_zh) return text || '';
  const s = students[0];
  const cls = s.class_name || '';
  const header = `【學生】${s.name_zh}（${cls}）`;
  let out = String(text);
  if (/【學生】/.test(out)) {
    out = out.replace(/【學生】[^\n]*/, header);
  } else if (/學生】/.test(out)) {
    out = out.replace(/學生】[^\n]*/, header);
  }
  return out;
}

/** Restore AI tokens to real values for client display (no suffix marker). */
export function rehydrateForClient(text, maps, students = []) {
  if (!text) return '';
  let out = String(text);

  if (maps?.tokenToReal?.size) {
    const entries = [...maps.tokenToReal.entries()].sort((a, b) => b[0].length - a[0].length);
    for (const [token, real] of entries) {
      if (!token || token.length < 2) continue;
      out = out.replace(new RegExp(escapeRegExp(token), 'g'), real);
    }
  }

  out = out.replace(STUD_TOKEN_RE, (matchedToken) => {
    if (maps?.tokenToReal?.has(matchedToken)) {
      return maps.tokenToReal.get(matchedToken);
    }
    const s = findStudentForStudToken(matchedToken, students);
    if (s?.name_zh) return s.name_zh;
    return matchedToken;
  });

  return pinSingleStudentHeader(out, students);
}

/** @deprecated use rehydrateForClient */
export const rehydrateWithMarkers = rehydrateForClient;

export function extractLocalNames(userMsg, students = []) {
  const msg = String(userMsg || '');
  if (!msg.trim()) return [];
  const found = [];
  const sorted = [...students].sort(
    (a, b) => (b.name_zh?.length || 0) - (a.name_zh?.length || 0),
  );
  for (const s of sorted) {
    if (s.name_zh && msg.includes(s.name_zh)) found.push(s.name_zh);
    if (s.name_en) {
      const en = String(s.name_en).trim();
      if (en.length >= 2 && msg.toLowerCase().includes(en.toLowerCase())) found.push(s.name_en);
    }
  }
  return [...new Set(found)];
}

/** Resolve student names mentioned in recent chat (for follow-ups without repeating the name). */
export function extractLocalNamesFromHistory(history = [], students = []) {
  const texts = (Array.isArray(history) ? history : [])
    .map((m) => String(m?.text || ''))
    .filter(Boolean)
    .join('\n');
  if (!texts.trim()) return [];

  const found = [];
  const headerMatches = texts.matchAll(/【學生】([^（\n]+)（[^）\n]+）/g);
  for (const match of headerMatches) {
    const name = String(match[1] || '').trim();
    if (!name || /^Stud/i.test(name)) continue;
    const hit = students.find((s) => s.name_zh === name || s.name_en === name);
    if (hit?.name_zh) found.push(hit.name_zh);
  }

  for (const name of extractLocalNames(texts, students)) {
    found.push(name);
  }
  return [...new Set(found)];
}

export function isDefinitionQuery(userMsg) {
  return /指的是什麼|是什麼意思|甚麼意思|什么意思|定義是|如何定義|什麼叫|何谓|何謂|是指什麼/i.test(
    String(userMsg || ''),
  );
}

function ageBand(dateString) {
  if (!dateString) return '未知';
  const today = new Date();
  const birth = new Date(dateString);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  if (age < 0) return '未知';
  if (age <= 6) return '6歲及以下';
  if (age <= 12) return '7–12歲';
  if (age <= 18) return '13–18歲';
  return '19歲及以上';
}

export function attachAiAliases(students, maps) {
  return students.map((s, i) => ({
    ...s,
    _aiAlias:
      (s.name_zh && maps?.realToToken?.get(s.name_zh)) ||
      resolveStudentAiAlias(s, i),
  }));
}

export function formatRedactedStudentContext(access, student, maps) {
  const s = student;
  const alias = s._aiAlias || resolveStudentAiAlias(s);
  const parts = [];

  if (access.basic) {
    parts.push(
      `學生代號：${alias}，班別：${s.class_name || '—'}，性別：${s.gender || '—'}，年齡段：${ageBand(s.date_of_birth)}，殘障類型：${s.disability_types?.join('、') || '—'}，緊急聯絡：${s.emergency_contact || s.emergency_phone ? '有紀錄（已遮蔽）' : '無'}`,
    );
  }
  if (access.medical) {
    const epilepsyDesc = s.epilepsy ? '有紀錄' : '無';
    parts.push(
      `醫療：${maskPhonesInText(s.medical_conditions || '無')}，服藥：${maskPhonesInText(s.medications || '無')}，癲癇：${epilepsyDesc}，吞嚥困難：${s.swallowing_disorder ? '有' : '無'}，飲食禁忌：${maskPhonesInText(s.dietary_restrictions || '無')}，飲食提示：${s.dietary_alert ? '⚠️是' : '否'}，過敏：藥物(${s.drug_allergy || '無'}) 食物(${s.food_allergy || '無'})`,
    );
  }
  if (access.pt) parts.push(`PT目標：${maskPhonesInText(redactText(s.pt_goals || '無', maps))}`);
  if (access.ot) parts.push(`OT目標：${maskPhonesInText(redactText(s.ot_goals || '無', maps))}`);
  if (access.st) parts.push(`ST目標：${maskPhonesInText(redactText(s.st_goals || '無', maps))}`);
  if (access.play_therapy || access.game_therapy) {
    const playGoals = s.play_therapy_goals || s.game_therapy_goals || '無';
    parts.push(`遊戲治療目標：${maskPhonesInText(redactText(playGoals, maps))}`);
  }
  if (access.emotion_therapy) {
    parts.push(`情緒治療目標：${maskPhonesInText(redactText(s.emotion_therapy_goals || '無', maps))}`);
  }
  if (access.behavior_therapy) {
    parts.push(`行為治療目標：${maskPhonesInText(redactText(s.behavior_therapy_goals || '無', maps))}`);
  }
  if (access.subjects) {
    parts.push(`學科目標：${maskPhonesInText(redactText(s.subject_goals || '無', maps))}`);
  }
  if (access.social) {
    parts.push(
      `家庭背景：${maskPhonesInText(redactText(s.family_background || '無', maps))}，社工備註：${maskPhonesInText(redactText(s.social_worker_notes || '無', maps))}`,
    );
  }
  if (access.academic) {
    parts.push(
      `學業程度：${s.academic_level || '無'}，座位需求：${s.seating_requirement || '無'}，復康重點：${s.weekly_rehab_focus?.join('、') || '無'}，行為備註：${maskPhonesInText(redactText(s.behavior_notes || '無', maps))}`,
    );
  }
  if (access.behavior) parts.push(`行為備註：${maskPhonesInText(redactText(s.behavior_notes || '無', maps))}`);
  if (access.transport) {
    parts.push(
      `交通：${s.transport_mode || '無'}，輪椅：${s.wheelchair ? '是' : '否'}，輔具：${s.mobility_aids || '無'}，交通備註：${maskPhonesInText(redactText(s.transport_notes || '無', maps))}`,
    );
  }
  return parts.join('；');
}

export function buildRedactedServerContext(access, students, maps) {
  return students.map((s) => formatRedactedStudentContext(access, s, maps)).join('\n');
}

function highlightForQuery(student, filters, access) {
  const parts = [];
  const f = filters || [];
  for (const filter of f) {
    const { field } = filter;
    if (field === 'epilepsy' && student.epilepsy === true) parts.push('⚠️ 有癲癇紀錄');
    else if (field === 'food_allergy' && student.food_allergy && student.food_allergy !== '無') {
      parts.push(`⚠️ 食物過敏：${student.food_allergy}`);
    } else if (field === 'drug_allergy' && student.drug_allergy && student.drug_allergy !== '無') {
      parts.push(`⚠️ 藥物過敏：${student.drug_allergy}`);
    } else if (field === 'swallowing_disorder' && student.swallowing_disorder === true) {
      parts.push('⚠️ 有吞嚥困難');
    } else if (field === 'wheelchair' && student.wheelchair === true) parts.push('需輪椅');
    else if (field === 'general_keyword' && filter.value) parts.push(`符合：${filter.value}`);
  }
  if (parts.length === 0 && access?.medical) {
    if (student.epilepsy) parts.push('⚠️ 有癲癇紀錄');
    else if (student.drug_allergy && student.drug_allergy !== '無') parts.push(`⚠️ 藥物過敏：${student.drug_allergy}`);
    else if (student.food_allergy && student.food_allergy !== '無') parts.push(`⚠️ 食物過敏：${student.food_allergy}`);
    else parts.push('符合查詢條件');
  }
  return parts.join('；') || '符合查詢條件';
}

/** List block for LLM advice only — uses aliases, no privacy marker. */
export function buildRedactedListResult(students, access, filters) {
  const n = students.length;
  if (n === 0) {
    return (
      '【結果】共 0 人\n\n' +
      '目前系統紀錄內無符合條件的學生。\n\n' +
      '【建議】請確認班別或學生代號，或改用其他關鍵字查詢。'
    );
  }
  const sorted = [...students].sort((a, b) => {
    const c = String(a.class_name || '').localeCompare(String(b.class_name || ''), 'zh-Hant');
    return c !== 0 ? c : String(a._aiAlias || '').localeCompare(String(b._aiAlias || ''), 'zh-Hant');
  });
  const lines = sorted.map((s) => {
    const alias = s._aiAlias || resolveStudentAiAlias(s);
    return `• ${alias}（${s.class_name}）— ${highlightForQuery(s, filters, access)}`;
  });
  return `【結果】共 ${n} 人\n\n${lines.join('\n')}`;
}

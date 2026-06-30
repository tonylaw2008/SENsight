/**
 * Case 51 — 5W1H validation helpers (server).
 */

export const W5H1H_FIELDS = ['who', 'what', 'when', 'where', 'why', 'how'];

export const W5H1H_LABELS_ZH = {
  who: 'Who（何人）',
  what: 'What（何事）',
  when: 'When（何時）',
  where: 'Where（何地）',
  why: 'Why（原因）',
  how: 'How（如何）',
};

export const W5H1H_PLACEHOLDERS = {
  who: '例：學生本人、家長、治療師、班主任…',
  what: '例：完成單腳站立 10 秒、首次獨立執筆…',
  when: '例：2026年6月上午課堂、本週三復康訓練…',
  where: '例：PT 室、課室、操場、家中…',
  why: '例：為提升平衡力、配合 IEP 目標…',
  how: '例：使用平行棒輔助、分三階段練習…',
};

export function isAiFormValidateEnabled() {
  return String(process.env.AI_FORM_VALIDATE_ENABLE || '').toLowerCase() === 'true';
}

export function emptyW5h1hFields() {
  return Object.fromEntries(W5H1H_FIELDS.map((k) => [k, '']));
}

export function validateW5h1hFields(fields) {
  const missing = W5H1H_FIELDS.filter((key) => !String(fields?.[key] || '').trim());
  const message = missing.length
    ? `請填寫完整的 5W1H：${missing.map((k) => W5H1H_LABELS_ZH[k]).join('、')}`
    : '';
  return { complete: missing.length === 0, missing, message };
}

export function formatW5h1hAsText(w5h1h) {
  if (!w5h1h || typeof w5h1h !== 'object') return '';
  if (w5h1h.text) return String(w5h1h.text).trim();
  const lines = W5H1H_FIELDS.map((key) => {
    const val = String(w5h1h[key] || '').trim();
    return val ? `${W5H1H_LABELS_ZH[key]}：${val}` : '';
  }).filter(Boolean);
  return lines.join('\n');
}

export function buildValidate5w1hPrompt({ text, context = '' }) {
  const ctx = context ? `\n【場景】${context}` : '';
  return `你是香港特殊學校（SEN）紀錄審查助手。請判斷以下備註是否涵蓋 5W1H 六要素（何人、何事、何時、何地、原因、如何）。${ctx}

【備註內容】
${text}

請只輸出 JSON（繁體中文 message）：
{
  "complete": true 或 false,
  "missing": ["who","what",...] 缺少的要素 key（無則 []）,
  "message": "給用戶的繁體中文提示，說明缺什麼或已完整"
}`;
}

export const VALIDATE_5W1H_JSON_SCHEMA = {
  type: 'object',
  properties: {
    complete: { type: 'boolean' },
    missing: { type: 'array', items: { type: 'string' } },
    message: { type: 'string' },
  },
  required: ['complete', 'missing', 'message'],
  additionalProperties: false,
};

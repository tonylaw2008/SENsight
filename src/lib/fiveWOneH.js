import { invokeLLM } from '@/api/integrations';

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
  return String(import.meta.env.VITE_AI_FORM_VALIDATE_ENABLE || '').toLowerCase() === 'true';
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

export async function validateW5h1hWithAi({ text, context }) {
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    return {
      complete: false,
      missing: [...W5H1H_FIELDS],
      message: '請填寫備註內容，並涵蓋 5W1H（何人、何事、何時、何地、原因、如何）。',
    };
  }
  const result = await invokeLLM({
    action: 'validate_5w1h',
    payload: { text: trimmed, context: context || '' },
  });
  if (typeof result === 'object' && result !== null) return result;
  try {
    return JSON.parse(String(result));
  } catch {
    return {
      complete: false,
      missing: [],
      message: 'AI 驗證失敗，請稍後再試或改用表單模式填寫。',
    };
  }
}

export function formatSupabaseError(error) {
  if (!error) return '儲存失敗，請稍後再試。';
  const msg = error.message || error.details || String(error);
  if (/row-level security|permission denied/i.test(msg)) {
    return '權限不足，無法儲存此記錄。請聯絡管理員確認您的「學習進度與里程碑」編輯權限。';
  }
  if (/w5h1h|column/i.test(msg)) {
    return '資料庫尚未套用 Case 51 欄位（w5h1h）。請在 Supabase 執行 migration 20260609100000_w5h1h_fields.sql。';
  }
  return msg;
}

export async function gateW5h1hSubmit({ aiMode, fields, aiText, context, skipAiRevalidate = false }) {
  if (aiMode) {
    if (skipAiRevalidate && String(aiText || '').trim()) {
      return { complete: true, missing: [], message: '' };
    }
    return validateW5h1hWithAi({ text: aiText, context });
  }
  return validateW5h1hFields(fields);
}

export function buildW5h1hPayload({ aiMode, fields, aiText }) {
  if (aiMode) {
    const text = String(aiText || '').trim();
    return { w5h1h: { text, mode: 'ai' }, text };
  }
  const normalized = Object.fromEntries(
    W5H1H_FIELDS.map((k) => [k, String(fields?.[k] || '').trim()]),
  );
  return { w5h1h: { ...normalized, mode: 'form' }, text: formatW5h1hAsText(normalized) };
}

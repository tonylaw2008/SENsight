/**
 * Case 46: AI translate missing training_library language fields.
 */

import { callChatCompletions } from './llmApiLog.js';

const TRANSLATE_SCHEMA = {
  stage: '',
  category: '',
  title: '',
  description: '',
  method: '',
};

export async function translateTrainingFields({ sourceLang, targetLang, fields, baseUrl, apiKey, model, meta }) {
  const from = sourceLang === 'zh-HK' ? '繁體中文' : 'English';
  const to = targetLang === 'zh-HK' ? '繁體中文' : 'English';

  const prompt = `你是香港特殊學校訓練目標資料翻譯助手。將以下訓練目標欄位由${from}翻譯為${to}。
只輸出 JSON 物件，鍵名必須為：stage, category, title, description, method。
空字串欄位保持空字串。專業術語保留 PT/OT/ST 等縮寫。
輸入：
${JSON.stringify({
  stage: fields.stage || fields.stage_en || '',
  category: fields.category || fields.category_en || '',
  title: fields.title || fields.title_en || '',
  description: fields.description || fields.description_en || '',
  method: fields.method || fields.method_en || '',
}, null, 2)}`;

  const result = await callChatCompletions({
    baseUrl,
    apiKey,
    requestBody: {
      model,
      temperature: 0.2,
      max_tokens: 800,
      stream: false,
      messages: [
        { role: 'system', content: '只輸出合法 JSON，不要 markdown。' },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
    },
    label: 'training_library_translate',
    meta,
  });

  if (!result.ok) {
    throw new Error(result.errorText || '翻譯服務暫時無法使用');
  }

  const content = result.data?.choices?.[0]?.message?.content || '{}';
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('翻譯結果格式錯誤');
  }

  return {
    stage: String(parsed.stage ?? '').trim(),
    category: String(parsed.category ?? '').trim(),
    title: String(parsed.title ?? '').trim(),
    description: String(parsed.description ?? '').trim(),
    method: String(parsed.method ?? '').trim(),
  };
}

export function applyTranslation(record, targetLang, translated) {
  if (targetLang === 'en-US') {
    return {
      ...record,
      stage_en: translated.stage || record.stage_en,
      category_en: translated.category || record.category_en,
      title_en: translated.title || record.title_en,
      description_en: translated.description || record.description_en,
      method_en: translated.method || record.method_en,
    };
  }
  return {
    ...record,
    stage: translated.stage || record.stage,
    category: translated.category || record.category,
    title: translated.title || record.title,
    description: translated.description || record.description,
    method: translated.method || record.method,
  };
}

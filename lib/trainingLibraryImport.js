/**
 * Case 46: parse, validate, import rows → training_library records (one row per language).
 */

import { DEFAULT_TRAINING_LIBRARY_LANGUAGE } from './trainingLibraryLanguages.js';

export const IMPORT_COLUMNS = [
  'item_key',
  'type',
  'stage',
  'stage_en',
  'stage_order',
  'category',
  'title',
  'description',
  'method',
  'language_code',
];

export const VALID_TRAINING_TYPES = [
  'PT',
  'OT',
  'ST',
  '遊戲治療',
  '情緒治療',
  '行為治療',
  '學科',
];

export const VALID_LANGUAGE_CODES = new Set(['zh-HK', 'en-US', 'zh', 'en', '中文', '英文', '繁體中文', 'English']);

const LANG_NORMALIZE = {
  'zh-hk': 'zh-HK',
  zh: 'zh-HK',
  '中文': 'zh-HK',
  '繁體中文': 'zh-HK',
  '繁体中文': 'zh-HK',
  'en-us': 'en-US',
  en: 'en-US',
  english: 'en-US',
  '英文': 'en-US',
};

export function normalizeLanguageCode(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const key = s.toLowerCase();
  return LANG_NORMALIZE[key] || (VALID_LANGUAGE_CODES.has(s) ? (LANG_NORMALIZE[key] || s) : '');
}

function normalizeHeader(h) {
  return String(h || '').trim().toLowerCase().replace(/\s+/g, '_');
}

function isHintRow(row) {
  const first = String(row[0] || '');
  return first.includes('必填') || first.includes('選填');
}

export function parseSheetRows(rawRows) {
  if (!rawRows?.length) return { rows: [], errors: ['工作表為空'] };

  let headerIdx = 0;
  for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
    const cells = (rawRows[i] || []).map((c) => normalizeHeader(c));
    if (cells.includes('type') && cells.includes('language_code')) {
      headerIdx = i;
      break;
    }
  }

  const headers = (rawRows[headerIdx] || []).map((c) => normalizeHeader(c));
  const colIndex = {};
  for (const col of IMPORT_COLUMNS) {
    const idx = headers.indexOf(col);
    if (idx >= 0) colIndex[col] = idx;
  }
  if (colIndex.type === undefined || colIndex.language_code === undefined) {
    return { rows: [], errors: ['找不到必要欄位 type 或 language_code，請使用官方範本'] };
  }

  const rows = [];
  const errors = [];

  for (let i = headerIdx + 1; i < rawRows.length; i++) {
    const line = rawRows[i];
    if (!line || line.every((c) => c === '' || c == null)) continue;
    if (isHintRow(line)) continue;

    const get = (col) => {
      const idx = colIndex[col];
      if (idx === undefined) return '';
      const v = line[idx];
      return v == null ? '' : String(v).trim();
    };

    const language_code = normalizeLanguageCode(get('language_code'));
    const row = {
      line: i + 1,
      item_key: get('item_key'),
      type: get('type'),
      stage: get('stage'),
      stage_en: get('stage_en'),
      stage_order: get('stage_order'),
      category: get('category'),
      title: get('title'),
      description: get('description'),
      method: get('method'),
      language_code,
    };
    rows.push(row);
  }

  return { rows, errors };
}

export function validateImportRow(row, { canEditType }) {
  const issues = [];
  if (!row.type) issues.push('缺少 type');
  else if (!VALID_TRAINING_TYPES.includes(row.type)) issues.push(`type「${row.type}」不允許`);
  else if (canEditType && !canEditType(row.type)) issues.push(`無權限匯入 type「${row.type}」`);

  if (!row.language_code) issues.push('language_code 須為 zh-HK 或 en-US');
  if (!row.title) issues.push('缺少 title');

  const hasStage = row.language_code === 'en-US'
    ? (row.stage_en || row.stage)
    : row.stage;
  if (!hasStage) issues.push(row.language_code === 'en-US' ? '缺少 stage_en 或 stage' : '缺少 stage');

  return issues;
}

/**
 * Group language rows into logical items.
 * Priority: item_key > consecutive pairing (same type + stage_order).
 */
export function groupImportRows(rows) {
  const groups = [];
  const keyMap = new Map();

  for (const row of rows) {
    if (row.item_key) {
      if (!keyMap.has(row.item_key)) {
        const g = { key: row.item_key, rows: [], lineStart: row.line };
        keyMap.set(row.item_key, g);
        groups.push(g);
      }
      keyMap.get(row.item_key).rows.push(row);
      continue;
    }

    const order = row.stage_order === '' ? 1 : Number(row.stage_order) || 1;
    const last = groups[groups.length - 1];
    const canJoinLast = last
      && !last.key
      && last.rows.length < 2
      && last.rows[0].type === row.type
      && (Number(last.rows[0].stage_order) || 1) === order
      && !last.rows.some((r) => r.language_code === row.language_code);

    if (canJoinLast) {
      last.rows.push(row);
    } else {
      groups.push({ key: null, rows: [row], lineStart: row.line });
    }
  }

  return groups;
}

export function importRowToRecord(row) {
  const stage = row.language_code === 'en-US'
    ? (row.stage_en || row.stage)
    : (row.stage || row.stage_en);
  return {
    type: row.type,
    stage_order: Number(row.stage_order) || 1,
    stage: stage || '',
    category: row.category || null,
    title: row.title || '',
    description: row.description || null,
    method: row.method || null,
    language_code: row.language_code,
    lineStart: row.line,
    item_key: row.item_key || null,
  };
}

/** @deprecated Merged bilingual row — use importRowToRecord per language */
export function mergeGroupToRecord(group) {
  const zh = group.rows.find((r) => r.language_code === 'zh-HK');
  const en = group.rows.find((r) => r.language_code === 'en-US');
  const primary = zh || en || group.rows[0];

  const stage_order = Number(primary.stage_order) || 1;

  return {
    type: primary.type,
    stage_order,
    stage: zh?.stage || primary.stage || '',
    stage_en: en?.stage_en || en?.stage || zh?.stage_en || '',
    category: zh?.category || primary.category || '',
    category_en: en?.category || '',
    title: zh?.title || '',
    title_en: en?.title || '',
    description: zh?.description || '',
    description_en: en?.description || '',
    method: zh?.method || '',
    method_en: en?.method || '',
    _meta: {
      lineStart: group.lineStart,
      languages: group.rows.map((r) => r.language_code),
      needsZh: !zh,
      needsEn: !en,
    },
  };
}

export function itemsMatchExisting(existing, record) {
  const langA = existing.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE;
  const langB = record.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE;
  if (existing.type !== record.type) return false;
  if (langA !== langB) return false;
  if ((existing.stage || '') !== (record.stage || '')) return false;
  return (existing.title || '') === (record.title || '');
}

async function recordsForGroup(group, translateMissing, translateFn) {
  const records = group.rows.map(importRowToRecord);
  if (!translateMissing || !translateFn) return records;

  const hasZh = group.rows.some((r) => r.language_code === 'zh-HK');
  const hasEn = group.rows.some((r) => r.language_code === 'en-US');
  if (hasZh && hasEn) return records;

  const merged = mergeGroupToRecord(group);
  const translated = await translateFn(merged);

  if (!hasEn && hasZh) {
    records.push({
      type: translated.type,
      stage_order: translated.stage_order,
      stage: translated.stage_en || '',
      category: translated.category_en || null,
      title: translated.title_en || '',
      description: translated.description_en || null,
      method: translated.method_en || null,
      language_code: 'en-US',
      lineStart: group.lineStart,
      item_key: group.key,
      translated: true,
    });
  }
  if (!hasZh && hasEn) {
    records.push({
      type: translated.type,
      stage_order: translated.stage_order,
      stage: translated.stage || '',
      category: translated.category || null,
      title: translated.title || '',
      description: translated.description || null,
      method: translated.method || null,
      language_code: 'zh-HK',
      lineStart: group.lineStart,
      item_key: group.key,
      translated: true,
    });
  }
  return records;
}

function resolveDuplicateAction(existing, duplicateStrategy) {
  if (!existing) return 'insert';
  if (duplicateStrategy === 'skip') return 'skip';
  if (duplicateStrategy === 'update') return 'update';
  return 'insert';
}

/**
 * Build preview rows; optionally run translateFn per merged record (Case 46 AI补語).
 */
export async function processTrainingLibraryImport({
  rows,
  canEditType,
  existingItems = [],
  duplicateStrategy = 'skip',
  translateMissing = false,
  translateFn,
}) {
  const groups = groupImportRows(rows);
  const errors = [];
  const preview = [];

  for (const group of groups) {
    let groupRowError = false;
    for (const row of group.rows) {
      const rowIssues = validateImportRow(row, { canEditType });
      if (rowIssues.length) {
        errors.push({ line: row.line, issues: rowIssues });
        groupRowError = true;
      }
    }

    let groupRecords;
    try {
      groupRecords = await recordsForGroup(group, translateMissing, translateFn);
    } catch (err) {
      errors.push({
        line: group.lineStart,
        issues: [`AI 翻譯失敗：${err.message || '未知錯誤'}`],
      });
      groupRowError = true;
      groupRecords = group.rows.map(importRowToRecord);
    }

    for (const record of groupRecords) {
      const recordIssues = [];
      if (!record.title) recordIssues.push('缺少 title');
      if (!record.stage) recordIssues.push('缺少 stage');

      const existing = existingItems.find((item) => itemsMatchExisting(item, record));
      const action = resolveDuplicateAction(existing, duplicateStrategy);

      preview.push({
        ...record,
        action,
        existingId: existing?.id || null,
        existingItemId: existing?.item_id || null,
        issues: recordIssues,
        status: groupRowError || recordIssues.length ? 'error' : 'ok',
      });
    }
  }

  return { preview, errors };
}

/** @deprecated use processTrainingLibraryImport */
export function buildImportPreview(groups, { canEditType, existingItems = [], duplicateStrategy = 'skip' }) {
  const preview = [];
  const errors = [];

  for (const group of groups) {
    for (const row of group.rows) {
      const rowIssues = validateImportRow(row, { canEditType });
      if (rowIssues.length) errors.push({ line: row.line, issues: rowIssues });
    }

    const record = mergeGroupToRecord(group);
    const recordIssues = [];
    if (!record.title && !record.title_en) recordIssues.push('合併後缺少中文或英文標題');
    if (!record.stage && !record.stage_en) recordIssues.push('合併後缺少階段名稱');

    const existing = existingItems.find((item) => itemsMatchExisting(item, record));
    const action = resolveDuplicateAction(existing, duplicateStrategy);

    preview.push({
      ...record,
      action,
      existingId: existing?.id || null,
      issues: recordIssues,
      status: recordIssues.length ? 'error' : 'ok',
    });
  }

  return { preview, errors };
}

export function recordToDbPayload(record, demoTenantId = null) {
  const payload = {
    type: record.type,
    stage: record.stage || '未命名階段',
    stage_order: record.stage_order || 1,
    category: record.category || null,
    title: record.title || '未命名項目',
    description: record.description || null,
    method: record.method || null,
    language_code: record.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE,
  };
  if (demoTenantId) payload.demo_tenant_id = demoTenantId;
  return payload;
}

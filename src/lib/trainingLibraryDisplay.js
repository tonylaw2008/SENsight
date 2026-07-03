import { DEFAULT_TRAINING_LIBRARY_LANGUAGE, TRAINING_LIBRARY_LANGUAGE_LABELS } from '@/lib/trainingLibraryLanguages';

function logicalItemKey(item) {
  return item?.item_id || item?.id;
}

function langOf(item) {
  return item?.language_code || DEFAULT_TRAINING_LIBRARY_LANGUAGE;
}

/** Group rows by item_id and pick the row for `language`, with zh-HK fallback. */
export function getLibraryItemsForLanguage(library, type, language) {
  const ofType = (library || []).filter((i) => i.type === type);
  const groups = new Map();

  for (const item of ofType) {
    const key = logicalItemKey(item);
    if (!groups.has(key)) groups.set(key, {});
    groups.get(key)[langOf(item)] = item;
  }

  const rows = [];
  for (const [, langs] of groups) {
    const primary = langs[language];
    const fallback = langs[DEFAULT_TRAINING_LIBRARY_LANGUAGE];
    const row = primary || fallback;
    if (!row) continue;
    const langLabel = TRAINING_LIBRARY_LANGUAGE_LABELS[language] || language;
    rows.push({
      ...row,
      _isLanguageFallback: !primary && Boolean(fallback),
      _missingLanguageLabel: !primary && fallback
        ? `（未提供${langLabel}版本，顯示繁體中文）`
        : '',
    });
  }

  return rows.sort((a, b) => {
    const order = (a.stage_order || 99) - (b.stage_order || 99);
    if (order !== 0) return order;
    return String(a.title).localeCompare(String(b.title));
  });
}

export function blankLocaleFields() {
  return { stage: '', category: '', title: '', description: '', method: '' };
}

export function buildEditBundleFromItem(item, library = []) {
  const itemId = item.item_id || item.id;
  const siblings = item.item_id
    ? library.filter((i) => i.item_id === item.item_id)
    : [item];

  const ids = { 'zh-HK': null, 'en-US': null };
  const locales = { 'zh-HK': blankLocaleFields(), 'en-US': blankLocaleFields() };

  for (const row of siblings) {
    const lang = langOf(row);
    ids[lang] = row.id;
    locales[lang] = {
      stage: row.stage || '',
      category: row.category || '',
      title: row.title || '',
      description: row.description || '',
      method: row.method || '',
    };
  }

  const base = siblings[0] || item;
  return {
    item_id: itemId,
    type: base.type,
    stage_order: base.stage_order ?? 1,
    ids,
    locales,
  };
}

export function buildNewEditBundle(type, activeLanguage) {
  return {
    item_id: crypto.randomUUID(),
    type,
    stage_order: 1,
    ids: { 'zh-HK': null, 'en-US': null },
    locales: { 'zh-HK': blankLocaleFields(), 'en-US': blankLocaleFields() },
    _startLang: activeLanguage,
  };
}

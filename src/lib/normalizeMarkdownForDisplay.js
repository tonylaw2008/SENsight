/**
 * Fixes common LLM markdown issues so remark-gfm can parse tables.
 * - Collapsed table rows on one line: "| a | b | |---| | c |"
 * - Table glued after paragraph text on the same line
 * - Missing blank line before table blocks
 */

const TABLE_SEPARATOR = /\|[\s:]*-{2,}[\s:]*\|/;

function pipeCount(line) {
  return (line.match(/\|/g) || []).length;
}

function looksLikeTableChunk(chunk) {
  const t = chunk.trim();
  if (!t.startsWith('|') || pipeCount(t) < 4) return false;
  return TABLE_SEPARATOR.test(t) || /^\|\s*年度\s*\|/u.test(t) || /^\|\s*---/u.test(t);
}

/** First pipe that starts a GFM table row (header, separator, or year row). */
function findTableStartIndex(line) {
  const patterns = [
    /\|\s*年度\s*\|/u,
    /\|\s*---/,
    /\|\s*\d{4}\s*\|/,
  ];
  let start = -1;
  for (const re of patterns) {
    const m = re.exec(line);
    if (m && (start < 0 || m.index < start)) start = m.index;
  }
  return start;
}

/**
 * Insert newlines between GFM table rows when collapsed on one line.
 */
export function splitCollapsedGfmTableLine(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|') || !TABLE_SEPARATOR.test(trimmed)) return line;
  if (pipeCount(trimmed) < 6) return line;

  return trimmed.replace(/\|\s+\|/g, '|\n|');
}

function splitInlineTableFromProse(line) {
  const idx = findTableStartIndex(line);
  if (idx <= 0) return null;

  const prose = line.slice(0, idx).trim();
  const tableRaw = line.slice(idx).trim();
  if (!prose || !looksLikeTableChunk(tableRaw)) return null;

  return `${prose}\n\n${splitCollapsedGfmTableLine(tableRaw)}`;
}

function normalizeMarkdownLine(line) {
  const inline = splitInlineTableFromProse(line);
  if (inline) return inline;
  return splitCollapsedGfmTableLine(line);
}

/** Blank line before first table row when previous line is non-table prose. */
function ensureBlankLineBeforeTables(text) {
  const lines = text.split('\n');
  const out = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const isTableLine = trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.includes('|');
    const prevTrimmed = out.length ? out[out.length - 1].trim() : '';
    const prevIsTable = prevTrimmed.startsWith('|') && prevTrimmed.endsWith('|');

    if (isTableLine && prevTrimmed && !prevIsTable) {
      out.push('');
    }
    out.push(lines[i]);
  }

  return out.join('\n');
}

/**
 * Normalize full markdown document for RichMarkdown rendering.
 */
export function normalizeMarkdownForDisplay(text) {
  if (text == null || text === '') return '';

  const byLine = String(text)
    .split('\n')
    .map((line) => normalizeMarkdownLine(line))
    .join('\n');

  return ensureBlankLineBeforeTables(byLine);
}

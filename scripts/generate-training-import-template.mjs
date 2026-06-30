/**
 * Case 46 — training_library bulk import Excel template.
 * Layout: fields in ROW 1 (horizontal). One row = one language record.
 * Run: node scripts/generate-training-import-template.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'requirement', 'templates');
const outFile = path.join(outDir, 'training_library_import_template.xlsx');

/** §2.1 — horizontal import columns (one language per row) */
/** Columns added in later migrations — retry without them when schema not yet applied. */
const COLUMNS = [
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

const HINTS = {
  item_key: '選填 · 相同鍵合併為一筆雙語項目',
  type: '必填 · PT/OT/ST/遊戲治療/情緒治療/行為治療/學科',
  stage: '必填(zh-HK列) · 發展階段繁中',
  stage_en: '選填(en-US列可填) · 發展階段英文',
  stage_order: '整數，預設 1',
  category: '子分類；學科時填科目',
  title: '必填 · 該語言的標題',
  description: '選填 · 該語言的描述',
  method: '選填 · 該語言的訓練方法',
  language_code: '必填 · zh-HK 或 en-US',
};

/**
 * Each logical item = 2 rows (zh-HK + en-US) with same type / stage_order / category.
 * Import 可只填一種語言；另一語言由系統 AI 翻譯補齊（Case 46.1，待實作）。
 */
const EXAMPLES = [
  {
    item_key: 'pt-1',
    type: 'PT',
    stage: '第一階段：體能及基礎能力',
    stage_en: '',
    stage_order: 1,
    category: '體能及基礎能力',
    title: '肌力及耐力',
    description: '評估及訓練學生的整體肌力與持續活動的耐力。',
    method: '阻力訓練、功能性活動、遊戲式訓練',
    language_code: 'zh-HK',
  },
  {
    item_key: 'pt-1',
    type: 'PT',
    stage: '',
    stage_en: 'Stage 1: Fitness and foundational skills',
    stage_order: 1,
    category: 'Fitness',
    title: 'Strength and endurance',
    description: 'Assess and train overall strength and activity endurance.',
    method: 'Resistance training, functional activities, play-based drills',
    language_code: 'en-US',
  },
  {
    type: 'ST',
    stage: '第一階段：語言理解',
    stage_en: '',
    stage_order: 1,
    category: '詞彙理解',
    title: '理解簡單指令',
    description: '能聽懂並回應兩步驟口語指令。',
    method: '圖卡配對、情境指令練習',
    language_code: 'zh-HK',
  },
  {
    type: '學科',
    stage: '第一階段：基礎識字',
    stage_en: '',
    stage_order: 1,
    category: '數學',
    title: '認識10以內數字',
    description: '能辨認及點數10以內物件數量。',
    method: '實物操作、數字卡、課堂遊戲',
    language_code: 'zh-HK',
  },
];

const INSTRUCTIONS = [
  ['Part4 Case 46 — 訓練目標批量匯入範本'],
  [],
  ['【重要】匯入工作表「匯入資料」欄位為橫向排列（第 1 列為欄位名，每一資料列為一條記錄）。'],
  ['本文件「說明」工作表僅供閱讀，勿在此填寫匯入資料。'],
  [],
  ['【語言模型】'],
  ['• 每一列 = 一條記錄 + 一種語言（language_code）。'],
  ['• 僅支援：zh-HK（繁體中文）、en-US（英文）。'],
  ['• 雙語項目：建議相鄰兩列（相同 type、stage_order、category）或相同 item_key，分別填 zh-HK 與 en-US。'],
  ['• 若只匯入一種語言，另一語言可由系統 AI 翻譯補錄（Case 46.1，待實作）。'],
  [],
  ['【必填】type、stage（或 en-US 列填 stage_en）、title、language_code'],
  ['【type 允許值】PT | OT | ST | 遊戲治療 | 情緒治療 | 行為治療 | 學科'],
  ['【學科 category】中國語文、英國語文、數學、公民與社會發展科、視覺藝術、科技與生活、'],
  ['  設計與應用科技、資訊及通訊科技、健康管理與社會關懷、體育、音樂'],
  ['【媒體】不在此範本；請使用 Upload Media 功能。'],
];

fs.mkdirSync(outDir, { recursive: true });

const wb = XLSX.utils.book_new();

// Main import sheet — horizontal headers
const headerRow = COLUMNS;
const hintRow = COLUMNS.map((c) => HINTS[c] || '');
const dataRows = EXAMPLES.map((r) => COLUMNS.map((c) => r[c] ?? ''));
const emptyRows = Array.from({ length: 10 }, () => COLUMNS.map(() => ''));

const wsMain = XLSX.utils.aoa_to_sheet([
  headerRow,
  hintRow,
  ...dataRows,
  ...emptyRows,
]);

wsMain['!cols'] = [
  { wch: 12 },
  { wch: 10 },
  { wch: 34 },
  { wch: 34 },
  { wch: 12 },
  { wch: 22 },
  { wch: 28 },
  { wch: 40 },
  { wch: 36 },
  { wch: 14 },
];

// Freeze header + hint rows
wsMain['!freeze'] = { xSplit: 0, ySplit: 2, topLeftCell: 'A3', activePane: 'bottomLeft' };

XLSX.utils.book_append_sheet(wb, wsMain, '匯入資料');

const wsInfo = XLSX.utils.aoa_to_sheet(INSTRUCTIONS);
wsInfo['!cols'] = [{ wch: 88 }];
XLSX.utils.book_append_sheet(wb, wsInfo, '說明');

XLSX.writeFile(wb, outFile);
console.log('Written:', outFile);

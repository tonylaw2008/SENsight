import * as XLSX from 'xlsx';
import { parseSheetRows } from '../../lib/trainingLibraryImport.js';

export function parseTrainingImportFile(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const sheetName = wb.SheetNames.find((n) => n === '匯入資料') || wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  if (!sheet) {
    return { rows: [], errors: ['找不到工作表'] };
  }
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  return parseSheetRows(rawRows);
}

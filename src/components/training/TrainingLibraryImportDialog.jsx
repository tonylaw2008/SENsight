import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, Loader2, Download, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { parseTrainingImportFile } from '@/lib/trainingLibraryImportClient';
import {
  previewTrainingLibraryImport,
  commitTrainingLibraryImport,
  buildImportLogCsv,
} from '@/api/trainingLibraryImport';

const ACTION_LABELS = {
  insert: '新增',
  update: '更新',
  skip: '略過',
};

export default function TrainingLibraryImportDialog({
  open,
  onOpenChange,
  impersonateRole,
  onSuccess,
}) {
  const fileRef = useRef(null);
  const [step, setStep] = useState('upload');
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState([]);
  const [parseErrors, setParseErrors] = useState([]);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [duplicateStrategy, setDuplicateStrategy] = useState('skip');
  const [translateMissing, setTranslateMissing] = useState(true);

  const reset = () => {
    setStep('upload');
    setFileName('');
    setParsedRows([]);
    setParseErrors([]);
    setPreview(null);
    setResult(null);
    setLoading(false);
    setError('');
    setDuplicateStrategy('skip');
    setTranslateMissing(true);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleClose = (nextOpen) => {
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const { rows, errors } = parseTrainingImportFile(buffer);
      if (!rows.length) {
        setError(errors[0] || '檔案中沒有可匯入的資料列');
        setLoading(false);
        return;
      }
      setFileName(file.name);
      setParsedRows(rows);
      setParseErrors(errors);
      setStep('options');
    } catch (err) {
      setError(err.message || '無法讀取檔案');
    } finally {
      setLoading(false);
    }
  };

  const runPreview = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await previewTrainingLibraryImport({
        rows: parsedRows,
        duplicateStrategy,
        translateMissing,
        impersonateRole,
      });
      setPreview(data);
      setStep('preview');
    } catch (err) {
      setError(err.message || '預覽失敗');
    } finally {
      setLoading(false);
    }
  };

  const runCommit = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await commitTrainingLibraryImport({
        rows: parsedRows,
        duplicateStrategy,
        translateMissing,
        impersonateRole,
      });
      setResult(data);
      setStep('done');
      onSuccess?.();
    } catch (err) {
      setError(err.message || '匯入失敗');
    } finally {
      setLoading(false);
    }
  };

  const downloadLog = () => {
    const log = result?.log || [];
    const errors = [...(result?.errors || []), ...parseErrors.map((m) => ({ line: 0, issues: [m] }))];
    const csv = buildImportLogCsv(log, errors);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `training_import_log_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            批量導入訓練目標
          </DialogTitle>
        </DialogHeader>

        {error && (
          <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'upload' && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              請使用官方範本填寫。每一列代表一種語言（zh-HK 或 en-US）；雙語項目請填相鄰兩列或使用相同 item_key。
            </p>
            <div
              className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:bg-muted/40 transition-colors"
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
              role="button"
              tabIndex={0}
            >
              <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="font-medium">點擊上傳 .xlsx 檔案</p>
              <p className="text-xs text-muted-foreground mt-1">支援「匯入資料」工作表</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        )}

        {step === 'options' && (
          <div className="space-y-4 py-2">
            <p className="text-sm">
              已讀取 <strong>{parsedRows.length}</strong> 列（{fileName}）
              {parseErrors.length > 0 && (
                <span className="text-amber-700 ml-2">（解析警告 {parseErrors.length} 項）</span>
              )}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>重複項目策略</Label>
                <Select value={duplicateStrategy} onValueChange={setDuplicateStrategy}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skip">略過重複（預設）</SelectItem>
                    <SelectItem value="update">更新現有項目</SelectItem>
                    <SelectItem value="insert">一律新增</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-start gap-2 pb-1">
                <input
                  id="translate-missing"
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border border-primary accent-primary"
                  checked={translateMissing}
                  onChange={(e) => setTranslateMissing(e.target.checked)}
                />
                <Label htmlFor="translate-missing" className="cursor-pointer leading-snug">
                  自動 AI 翻譯缺失語言（僅 zh-HK / en-US）
                </Label>
              </div>
            </div>
          </div>
        )}

        {step === 'preview' && preview && (
          <div className="space-y-3 min-h-0 flex-1 flex flex-col">
            <div className="flex flex-wrap gap-2 text-sm">
              <Badge variant="outline">共 {preview.summary?.total ?? 0} 項</Badge>
              <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                可匯入 {preview.summary?.ok ?? 0}
              </Badge>
              {(preview.summary?.error ?? 0) > 0 && (
                <Badge variant="destructive">錯誤 {preview.summary.error}</Badge>
              )}
              <Badge variant="secondary">新增 {preview.summary?.willInsert ?? 0}</Badge>
              <Badge variant="secondary">更新 {preview.summary?.willUpdate ?? 0}</Badge>
              <Badge variant="secondary">略過 {preview.summary?.willSkip ?? 0}</Badge>
            </div>
            <div className="flex-1 border rounded-md max-h-[45vh] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">行</TableHead>
                    <TableHead>類型</TableHead>
                    <TableHead>階段</TableHead>
                    <TableHead>語言</TableHead>
                    <TableHead>標題</TableHead>
                    <TableHead>操作</TableHead>
                    <TableHead>狀態</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(preview.preview || []).map((row, idx) => (
                    <TableRow key={idx} className={row.status === 'error' ? 'bg-red-50' : ''}>
                      <TableCell className="text-xs">{row.lineStart}</TableCell>
                      <TableCell>{row.type}</TableCell>
                      <TableCell className="max-w-[140px] truncate text-xs">
                        {row.stage}
                      </TableCell>
                      <TableCell className="text-xs">{row.language_code}</TableCell>
                      <TableCell className="max-w-[180px] truncate text-xs">
                        {row.title}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{ACTION_LABELS[row.action] || row.action}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-red-700">
                        {row.status === 'error' ? row.issues?.join('；') : 'OK'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {(preview.errors?.length ?? 0) > 0 && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-100 rounded p-2 max-h-24 overflow-auto">
                {preview.errors.map((e, i) => (
                  <div key={i}>
                    第 {e.line} 行：{e.issues?.join('；')}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 'done' && result && (
          <div className="space-y-4 py-4 text-center">
            <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto" />
            <div>
              <p className="font-semibold text-lg">匯入完成</p>
              <p className="text-sm text-muted-foreground mt-1">
                成功新增 {result.summary?.success ?? 0} 筆、更新 {result.summary?.updated ?? 0} 筆、
                略過 {result.summary?.skipped ?? 0} 筆、失敗 {result.summary?.failed ?? 0} 筆
              </p>
            </div>
            <Button variant="outline" size="sm" className="gap-2" onClick={downloadLog}>
              <Download className="w-4 h-4" />
              下載匯入記錄
            </Button>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          {step === 'upload' && (
            <Button variant="outline" onClick={() => handleClose(false)}>取消</Button>
          )}
          {step === 'options' && (
            <>
              <Button variant="outline" onClick={() => setStep('upload')}>重新選擇檔案</Button>
              <Button onClick={runPreview} disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                預覽
              </Button>
            </>
          )}
          {step === 'preview' && (
            <>
              <Button variant="outline" onClick={() => setStep('options')}>返回</Button>
              <Button
                onClick={runCommit}
                disabled={loading || (preview.summary?.ok ?? 0) === 0}
              >
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                確認匯入
              </Button>
            </>
          )}
          {step === 'done' && (
            <Button onClick={() => handleClose(false)}>關閉</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

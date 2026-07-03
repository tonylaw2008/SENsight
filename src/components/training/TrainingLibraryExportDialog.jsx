import React, { useState } from 'react';
import { FileOutput, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { exportTrainingLibrary } from '@/api/trainingLibraryImport';

export default function TrainingLibraryExportDialog({
  open,
  onOpenChange,
  activeType,
}) {
  const [scope, setScope] = useState('current');
  const [includeMediaPaths, setIncludeMediaPaths] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleClose = (next) => {
    if (!next) {
      setScope('current');
      setIncludeMediaPaths(false);
      setError('');
    }
    onOpenChange(next);
  };

  const runExport = async () => {
    setLoading(true);
    setError('');
    try {
      const blob = await exportTrainingLibrary({
        scope,
        type: scope === 'current' ? activeType : '',
        includeMediaPaths,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = scope === 'current' ? activeType : 'all';
      a.download = `訓練目標_${suffix}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      handleClose(false);
    } catch (err) {
      setError(err.message || '匯出失敗');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileOutput className="w-5 h-5" />
            匯出訓練目標
          </DialogTitle>
        </DialogHeader>

        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
            {error}
          </div>
        )}

        <div className="space-y-4 py-1">
          <div className="space-y-2">
            <Label>匯出範圍</Label>
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="current">當前類別（{activeType}）</SelectItem>
                <SelectItem value="all">全部類別</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-start gap-2">
            <input
              id="export-media-paths"
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border border-primary accent-primary"
              checked={includeMediaPaths}
              onChange={(e) => setIncludeMediaPaths(e.target.checked)}
            />
            <Label htmlFor="export-media-paths" className="cursor-pointer leading-snug font-normal">
              包含 media_paths 欄位（storage path，供備份參考）
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>取消</Button>
          <Button onClick={runExport} disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            匯出
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

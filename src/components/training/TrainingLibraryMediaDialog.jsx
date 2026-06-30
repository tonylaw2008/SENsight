import React, { useEffect, useState } from 'react';
import { Loader2, Upload, Trash2, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/api/supabaseClient';
import {
  createTrainingLibraryMedia,
  deleteTrainingLibraryMedia,
  listTrainingLibraryMedia,
} from '@/api/trainingLibraryImport';

function inferKind(fileName = '') {
  const n = fileName.toLowerCase();
  if (n.endsWith('.mp4') || n.endsWith('.webm')) return 'video';
  if (n.endsWith('.jpg') || n.endsWith('.jpeg') || n.endsWith('.png')) return 'image';
  if (n.endsWith('.xls') || n.endsWith('.xlsx')) return 'spreadsheet';
  if (n.endsWith('.doc') || n.endsWith('.docx') || n.endsWith('.pdf')) return 'document';
  return 'other';
}

export default function TrainingLibraryMediaDialog({
  open,
  onOpenChange,
  trainingItem,
  canEdit,
}) {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const itemId = trainingItem?.id;

  useEffect(() => {
    if (!open) {
      setItems([]);
      setError('');
      return;
    }
    if (!itemId) return;
    refreshMedia(itemId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, itemId]);

  async function refreshMedia(id = itemId) {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await listTrainingLibraryMedia(id);
      setItems(data);
    } catch (err) {
      setError(err.message || '載入媒體失敗');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(file) {
    if (!file || !itemId) return;
    setUploading(true);
    setError('');
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const tenantPrefix = trainingItem?.demo_tenant_id || 'public';
      const storagePath = `${tenantPrefix}/${itemId}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage.from('documents').upload(storagePath, file, { upsert: false });
      if (upErr) throw upErr;

      await createTrainingLibraryMedia({
        training_item_id: itemId,
        file_name: file.name,
        storage_path: storagePath,
        mime_type: file.type || null,
        file_size: file.size || null,
        media_kind: inferKind(file.name),
      });
      await refreshMedia(itemId);
    } catch (err) {
      setError(err.message || '上傳失敗');
    } finally {
      setUploading(false);
    }
  }

  async function removeMedia(media) {
    if (!media?.id) return;
    if (!confirm(`確定刪除「${media.file_name}」？`)) return;
    setError('');
    try {
      await deleteTrainingLibraryMedia(media.id);
      await refreshMedia(itemId);
    } catch (err) {
      setError(err.message || '刪除失敗');
    }
  }

  if (!trainingItem) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>upload item training goal media</DialogTitle>
          <p className="text-sm text-muted-foreground pt-1">
            {trainingItem.stage}
            {trainingItem.category ? ` · ${trainingItem.category}` : ''}
            {' · '}
            <span className="font-medium text-foreground">{trainingItem.title}</span>
          </p>
        </DialogHeader>

        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2">
          <label className="inline-flex">
            <input
              type="file"
              className="hidden"
              disabled={!canEdit || uploading}
              onChange={(e) => {
                handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
              accept=".mp4,.webm,.jpg,.jpeg,.png,.doc,.docx,.pdf,.xls,.xlsx"
            />
            <Button asChild disabled={!canEdit || uploading} className="gap-2">
              <span>
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                上傳媒體
              </span>
            </Button>
          </label>
          {!canEdit && <span className="text-xs text-muted-foreground">目前角色無上傳權限</span>}
        </div>

        <div className="border rounded-md mt-3 overflow-auto max-h-[50vh]">
          <div className="p-3 space-y-2">
            {loading ? (
              <div className="text-sm text-muted-foreground">載入中...</div>
            ) : items.length === 0 ? (
              <div className="text-sm text-muted-foreground">尚無媒體</div>
            ) : (
              items.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 border rounded px-3 py-2 bg-muted/20"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{m.file_name}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2"
                      title="開啟"
                      onClick={() => {
                        const { data } = supabase.storage.from('documents').getPublicUrl(m.storage_path);
                        window.open(data.publicUrl, '_blank', 'noopener');
                      }}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-destructive border-destructive/40 hover:bg-destructive/10"
                        onClick={() => removeMedia(m)}
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        delete
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

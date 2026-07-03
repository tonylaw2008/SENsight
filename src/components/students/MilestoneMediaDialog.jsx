import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Upload, Trash2, ExternalLink, Film, Image as ImageIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/api/supabaseClient';
import { createMilestoneMedia, deleteMilestoneMedia, listMilestoneMedia } from '@/api/milestoneMedia';

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'mp4', 'mov', 'm4v', 'webm', '3gp', '3gpp'];
const ACCEPT_VALUE = '.jpg,.jpeg,.png,.gif,.mp4,.mov,.m4v,.webm,.3gp,.3gpp';

function getUploadLimit() {
  const raw = Number(import.meta.env.VITE_MILESTONE_MEDIA_UPLOAD_LIMIT);
  if (!Number.isFinite(raw) || raw <= 0) return 3;
  return Math.floor(raw);
}

function extOf(fileName = '') {
  return String(fileName).toLowerCase().split('.').pop();
}

function isAllowed(fileName = '') {
  return ALLOWED_EXTENSIONS.includes(extOf(fileName));
}

function isVideo(fileName = '') {
  return ['mp4', 'mov', 'm4v', 'webm', '3gp', '3gpp'].includes(extOf(fileName));
}

export default function MilestoneMediaDialog({
  open,
  onOpenChange,
  milestone,
  studentId,
  canEdit,
}) {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const limit = useMemo(() => getUploadLimit(), []);

  useEffect(() => {
    if (!open) {
      setItems([]);
      setError('');
      return;
    }
    if (!milestone?.id) return;
    refresh(milestone.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, milestone?.id]);

  async function refresh(milestoneId = milestone?.id) {
    if (!milestoneId) return;
    setLoading(true);
    setError('');
    try {
      const data = await listMilestoneMedia(milestoneId);
      setItems(data);
    } catch (err) {
      setError(err.message || '載入媒體失敗');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(file) {
    if (!file || !milestone?.id) return;
    if (!isAllowed(file.name)) {
      setError('僅支援 jpg / png / gif / mp4 / mov 等手機影片格式。');
      return;
    }
    if (items.length >= limit) {
      setError(`此里程碑最多可上載 ${limit} 個媒體。`);
      return;
    }

    setUploading(true);
    setError('');
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `milestones/${studentId || 'unknown'}/${milestone.id}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage.from('documents').upload(storagePath, file, { upsert: false });
      if (upErr) throw upErr;

      await createMilestoneMedia({
        milestone_id: milestone.id,
        file_name: file.name,
        storage_path: storagePath,
        mime_type: file.type || null,
        file_size: file.size || null,
        media_kind: isVideo(file.name) ? 'video' : 'image',
      });
      await refresh(milestone.id);
    } catch (err) {
      setError(err.message || '上載失敗');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(item) {
    if (!item?.id) return;
    if (!confirm(`確定刪除「${item.file_name}」？`)) return;
    setError('');
    try {
      await deleteMilestoneMedia(item.id);
      await refresh(milestone.id);
    } catch (err) {
      setError(err.message || '刪除失敗');
    }
  }

  async function openMedia(storagePath) {
    const { data, error: signErr } = await supabase.storage.from('documents').createSignedUrl(storagePath, 60 * 10);
    if (signErr || !data?.signedUrl) {
      setError(signErr?.message || '開啟媒體失敗');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  if (!milestone) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>里程碑媒體附件</DialogTitle>
          <p className="text-sm text-muted-foreground pt-1">
            <span className="font-medium text-foreground">{milestone.title}</span>
            {' · '}
            {milestone.achieved_date || '未設定日期'}
            {' · '}
            已上載 {items.length}/{limit}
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
              disabled={!canEdit || uploading || items.length >= limit}
              onChange={(e) => {
                handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
              accept={ACCEPT_VALUE}
            />
            <Button asChild disabled={!canEdit || uploading || items.length >= limit} className="gap-2">
              <span>
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                上載媒體
              </span>
            </Button>
          </label>
          <span className="text-xs text-muted-foreground">支援 jpg/png/gif/mp4/mov，預設上限 {limit}</span>
        </div>

        <div className="border rounded-md mt-3 overflow-auto max-h-[50vh]">
          <div className="p-3 space-y-2">
            {loading ? (
              <div className="text-sm text-muted-foreground">載入中...</div>
            ) : items.length === 0 ? (
              <div className="text-sm text-muted-foreground">尚無媒體</div>
            ) : (
              items.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 border rounded px-3 py-2 bg-muted/20">
                  <div className="min-w-0 flex-1 flex items-center gap-2">
                    {m.media_kind === 'video' ? <Film className="w-4 h-4 text-muted-foreground" /> : <ImageIcon className="w-4 h-4 text-muted-foreground" />}
                    <p className="text-sm font-medium truncate">{m.file_name}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button size="sm" variant="ghost" className="h-8 px-2" title="開啟" onClick={() => openMedia(m.storage_path)}>
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-destructive border-destructive/40 hover:bg-destructive/10"
                        onClick={() => handleDelete(m)}
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        刪除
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

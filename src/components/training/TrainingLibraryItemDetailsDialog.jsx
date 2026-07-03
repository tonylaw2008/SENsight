import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TRAINING_LIBRARY_LANGUAGE_LABELS } from '@/lib/trainingLibraryLanguages';
import { listTrainingLibraryMedia } from '@/api/trainingLibraryImport';
import { openTrainingMediaUrl } from '@/lib/trainingMediaUrl';

export default function TrainingLibraryItemDetailsDialog({ open, onOpenChange, item }) {
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !item?.id) {
      setMedia([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    listTrainingLibraryMedia(item.id)
      .then((rows) => { if (!cancelled) setMedia(rows); })
      .catch(() => { if (!cancelled) setMedia([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, item?.id]);

  if (!item) return null;

  const langCode = item.language_code || 'zh-HK';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>訓練項目 Details</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div>
            <p className="font-medium text-base">{item.title}</p>
            <p className="text-muted-foreground mt-1">{item.stage}</p>
            {item.category && (
              <p className="text-xs text-muted-foreground mt-0.5">子分類：{item.category}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-muted-foreground">訓練類型</span>
              <p className="font-medium">{item.type}</p>
            </div>
            <div>
              <span className="text-muted-foreground">語言版本</span>
              <p className="font-medium">{TRAINING_LIBRARY_LANGUAGE_LABELS[langCode] || langCode}</p>
            </div>
          </div>

          {item._isLanguageFallback && item._missingLanguageLabel && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
              {item._missingLanguageLabel}
            </p>
          )}

          {item.description && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">內容說明</p>
              <p className="text-sm whitespace-pre-line">{item.description}</p>
            </div>
          )}

          {item.method && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">建議方法</p>
              <p className="text-sm whitespace-pre-line">{item.method}</p>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">媒體附件</p>
            {loading ? (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> 載入中...
              </p>
            ) : media.length === 0 ? (
              <p className="text-xs text-muted-foreground">無附件</p>
            ) : (
              <div className="space-y-1">
                {media.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="block w-full text-left text-xs underline text-primary truncate"
                    onClick={() => openTrainingMediaUrl(m.storage_path)}
                  >
                    {m.file_name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

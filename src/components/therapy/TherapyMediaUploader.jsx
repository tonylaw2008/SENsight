import React, { useRef, useState } from 'react';
import { Upload, X, Image, Film, Loader2 } from 'lucide-react';
import { uploadFile } from '@/api/integrations';

export default function TherapyMediaUploader({ mediaList = [], onChange }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files) => {
    const allowed = Array.from(files).filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (!allowed.length) return;
    setUploading(true);
    const results = [];
    for (const file of allowed) {
      const { file_url } = await uploadFile({ file });
      results.push({ url: file_url, type: file.type.startsWith('video/') ? 'video' : 'image', name: file.name });
    }
    onChange([...mediaList, ...results]);
    setUploading(false);
  };

  const remove = (idx) => onChange(mediaList.filter((_, i) => i !== idx));

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">訓練媒體附件（照片 / 影片）</p>

      {/* Existing media */}
      {mediaList.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {mediaList.map((m, i) => (
            <div key={i} className="relative group aspect-square rounded-lg overflow-hidden border bg-muted">
              {m.type === 'video' ? (
                <video src={m.url} className="w-full h-full object-cover" />
              ) : (
                <img src={m.url} alt={m.name} className="w-full h-full object-cover" />
              )}
              <div className="absolute top-1 left-1">
                {m.type === 'video'
                  ? <Film className="w-3.5 h-3.5 text-white drop-shadow" />
                  : <Image className="w-3.5 h-3.5 text-white drop-shadow" />}
              </div>
              <button
                onClick={() => remove(i)}
                className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="w-3 h-3 text-white" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      <button
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="flex items-center gap-2 px-3 py-2 border-2 border-dashed border-border rounded-lg text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors disabled:opacity-50 w-full justify-center"
      >
        {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {uploading ? '上傳中...' : '上傳照片或影片'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={e => handleFiles(e.target.files)}
      />
    </div>
  );
}
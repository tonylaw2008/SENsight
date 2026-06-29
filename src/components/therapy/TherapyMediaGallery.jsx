import React, { useState } from 'react';
import { Image, Film, X, ChevronLeft, ChevronRight } from 'lucide-react';

export default function TherapyMediaGallery({ mediaList = [] }) {
  const [lightbox, setLightbox] = useState(null); // index

  if (!mediaList.length) return null;

  const prev = () => setLightbox(i => (i - 1 + mediaList.length) % mediaList.length);
  const next = () => setLightbox(i => (i + 1) % mediaList.length);

  const current = lightbox !== null ? mediaList[lightbox] : null;

  return (
    <>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
          <Image className="w-3.5 h-3.5" /> 訓練媒體記錄 ({mediaList.length})
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {mediaList.map((m, i) => (
            <button
              key={i}
              onClick={() => setLightbox(i)}
              className="relative aspect-square rounded-lg overflow-hidden border bg-muted hover:opacity-90 transition-opacity group"
            >
              {m.type === 'video' ? (
                <>
                  <video src={m.url} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Film className="w-6 h-6 text-white" />
                  </div>
                </>
              ) : (
                <img src={m.url} alt={m.name || '訓練照片'} className="w-full h-full object-cover" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Lightbox */}
      {current && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center" onClick={() => setLightbox(null)}>
          <button onClick={e => { e.stopPropagation(); prev(); }} className="absolute left-4 text-white hover:text-primary p-2">
            <ChevronLeft className="w-8 h-8" />
          </button>
          <div onClick={e => e.stopPropagation()} className="max-w-3xl max-h-[80vh] rounded-xl overflow-hidden">
            {current.type === 'video' ? (
              <video src={current.url} controls className="max-h-[80vh] max-w-full" autoPlay />
            ) : (
              <img src={current.url} alt={current.name} className="max-h-[80vh] max-w-full object-contain" />
            )}
          </div>
          <button onClick={e => { e.stopPropagation(); next(); }} className="absolute right-4 text-white hover:text-primary p-2">
            <ChevronRight className="w-8 h-8" />
          </button>
          <button onClick={() => setLightbox(null)} className="absolute top-4 right-4 text-white hover:text-primary p-2">
            <X className="w-6 h-6" />
          </button>
          <p className="absolute bottom-4 text-white/60 text-sm">{lightbox + 1} / {mediaList.length}</p>
        </div>
      )}
    </>
  );
}
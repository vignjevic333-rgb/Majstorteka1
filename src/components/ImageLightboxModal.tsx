import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface ImageLightboxModalProps {
  images: string[];
  currentIndex: number;
  title?: string;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  images,
  currentIndex,
  title,
  onChangeIndex,
  onClose,
}) => {
  const safeIndex = Math.max(0, Math.min(currentIndex, images.length - 1));
  const hasMultiple = images.length > 1;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        onChangeIndex((safeIndex - 1 + images.length) % images.length);
      } else if (e.key === 'ArrowRight' && hasMultiple) {
        onChangeIndex((safeIndex + 1) % images.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasMultiple, images.length, onChangeIndex, onClose, safeIndex]);

  if (images.length === 0) return null;

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChangeIndex((safeIndex - 1 + images.length) % images.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChangeIndex((safeIndex + 1) % images.length);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/90 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Uvećani prikaz fotografije"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="w-full max-w-5xl flex items-center justify-between gap-4 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          {title && (
            <p className="text-sm sm:text-base font-semibold truncate">{title}</p>
          )}
          <p className="text-xs text-slate-300 tabular-nums">
            Slika {safeIndex + 1} od {images.length}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Zatvori uvećani prikaz"
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image + Left/Right Arrows */}
      <div
        className="relative flex-1 w-full max-w-5xl flex items-center justify-center my-4 min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {hasMultiple && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Prethodna slika"
            className="absolute left-1 sm:left-3 z-10 p-2.5 sm:p-3 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white border border-white/20 shadow-lg transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <img
          src={images[safeIndex]}
          alt={title ? `${title} — slika ${safeIndex + 1}` : `Slika ${safeIndex + 1}`}
          referrerPolicy="no-referrer"
          className="max-h-[72vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl select-none"
        />

        {hasMultiple && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Sledeća slika"
            className="absolute right-1 sm:right-3 z-10 p-2.5 sm:p-3 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white border border-white/20 shadow-lg transition-colors cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {hasMultiple && (
        <div
          className="flex items-center justify-center gap-2.5 overflow-x-auto max-w-full pb-1"
          onClick={(e) => e.stopPropagation()}
        >
          {images.map((src, idx) => (
            <button
              key={`lb-thumb-${idx}`}
              type="button"
              onClick={() => onChangeIndex(idx)}
              aria-label={`Prikaži sliku ${idx + 1}`}
              className={`w-14 h-11 sm:w-16 sm:h-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                idx === safeIndex
                  ? 'border-[#F97316] ring-2 ring-[#F97316]/40 scale-105'
                  : 'border-white/25 opacity-70 hover:opacity-100'
              }`}
            >
              <img
                src={src}
                alt={`Sličica ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

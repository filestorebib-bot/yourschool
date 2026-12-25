import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {
  CAMPUS_IMAGE_PRESETS,
  type SiteSettings,
  type SlideRecord,
} from '../lib/schoolData';
import { resolvePhotoSrc } from '../lib/imageHelpers';

interface HomeSliderProps {
  slides: SlideRecord[];
  settings: SiteSettings;
  loading: boolean;
  onOpenAdmin: () => void;
}

export function HomeSlider({
  slides,
  settings,
  loading,
  onOpenAdmin,
}: HomeSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0;

  useEffect(() => {
    if (activeIndex >= count && count > 0) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  useEffect(() => {
    if (!settings.sliderAutoplay || isPaused || count <= 1) return;
    const intervalMs = Math.max(3, Math.min(30, settings.sliderIntervalSec)) * 1000;
    const timer = window.setInterval(goNext, intervalMs);
    return () => window.clearInterval(timer);
  }, [settings.sliderAutoplay, settings.sliderIntervalSec, isPaused, count, goNext]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === ' ' && count > 1) {
      e.preventDefault();
      setIsPaused((prev) => !prev);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  if (loading) {
    return (
      <section
        aria-label="Campus showcase loading"
        className="relative w-full h-[calc(100svh-73px)] min-h-[460px] max-h-[900px] bg-[#EBE6DF] animate-pulse"
      />
    );
  }

  // Empty database state: keep Home visually dignified while clearly indicating no slides are published yet
  if (count === 0) {
    return (
      <section
        aria-label="Campus showcase"
        className="relative w-full h-[calc(100svh-73px)] min-h-[480px] max-h-[900px] overflow-hidden bg-[#1C1917]"
      >
        <img
          src={CAMPUS_IMAGE_PRESETS[0].url}
          alt={settings.schoolName}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
        <div className="relative z-10 h-full max-w-4xl mx-auto px-6 flex flex-col items-center justify-center text-center text-white">
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium tracking-tight text-balance mb-4">
            {settings.schoolName}
          </h1>
          <p className="text-sm sm:text-base text-white/85 max-w-md leading-relaxed mb-8">
            No slider images have been published yet. Sign in to the Admin Panel to add photos or load the starter campus gallery.
          </p>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="px-6 py-2.5 text-sm font-medium bg-white text-[#1C1917] hover:bg-[#F3EFE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Open Admin Panel
          </button>
        </div>
      </section>
    );
  }

  const currentSlide = slides[safeIndex];
  const padNum = (n: number) => String(n).padStart(2, '0');

  return (
    <section
      aria-roledescription="carousel"
      aria-label={`${settings.schoolName} image slider`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-[calc(100svh-73px)] min-h-[460px] max-h-[920px] overflow-hidden bg-[#1C1917] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A5F]"
    >
      {slides.map((slide, idx) => {
        const isCurrent = idx === safeIndex;
        const isBroken = Boolean(brokenIds[slide.id]);
        return (
          <div
            key={slide.id}
            aria-hidden={!isCurrent}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {isBroken ? (
              <div className="w-full h-full bg-gradient-to-br from-[#292524] via-[#1C1917] to-[#1E3A5F]/60 flex items-center justify-center px-6 text-center">
                <p className="font-serif text-2xl text-white/80">
                  {slide.caption || 'Image could not be loaded'}
                </p>
              </div>
            ) : (
              <img
                src={resolvePhotoSrc(slide.imageUrl)}
                alt={slide.caption || `${settings.schoolName} slide ${idx + 1}`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenIds((prev) => ({ ...prev, [slide.id]: true }))
                }
                className={`w-full h-full object-cover transition-transform duration-[1400ms] ease-out ${
                  isCurrent ? 'scale-100' : 'scale-[1.03]'
                }`}
              />
            )}
          </div>
        );
      })}

      {/* Bottom measured scrim for crisp captions & controls */}
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/70 via-black/30 to-transparent z-20 pointer-events-none" />

      {/* Minimal caption & slider controls anchored along the bottom edge */}
      <div className="absolute inset-x-0 bottom-0 z-30 px-6 sm:px-10 pb-7 sm:pb-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          {currentSlide.caption && (
            <p className="font-serif text-2xl sm:text-3xl lg:text-4xl font-medium text-white tracking-tight leading-snug text-balance drop-shadow-sm">
              {currentSlide.caption}
            </p>
          )}
        </div>

        <div className="flex items-center gap-4 shrink-0 self-start sm:self-end">
          {/* Slide progress segments */}
          {count > 1 && (
            <div
              className="hidden md:flex items-center gap-1.5 mr-2"
              role="tablist"
              aria-label="Choose slide"
            >
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Go to slide ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-0.5 transition-all duration-300 cursor-pointer ${
                    idx === safeIndex
                      ? 'w-8 bg-white'
                      : 'w-4 bg-white/40 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          )}

          <span className="font-mono text-xs text-white/90 tabular-nums whitespace-nowrap shrink-0">
            {padNum(safeIndex + 1)} / {padNum(count)}
          </span>

          {count > 1 && settings.sliderAutoplay && (
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
              className="w-10 h-10 flex items-center justify-center border border-white/35 bg-black/25 backdrop-blur-sm text-white hover:bg-white hover:text-[#1C1917] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Left / Right navigation arrows */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 flex items-center justify-center border border-white/30 bg-black/25 backdrop-blur-sm text-white hover:bg-white hover:text-[#1C1917] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 flex items-center justify-center border border-white/30 bg-black/25 backdrop-blur-sm text-white hover:bg-white hover:text-[#1C1917] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}
    </section>
  );
}

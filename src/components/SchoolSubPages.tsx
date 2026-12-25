import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { resolvePhotoSrc } from '../lib/imageHelpers';
import {
  GALLERY_CATEGORIES,
  NOTICE_CATEGORIES,
  type GalleryItemRecord,
  type NoticeRecord,
  type ProgramRecord,
  type SiteSettings,
} from '../lib/schoolData';

// --- ABOUT PAGE ---
export function AboutPage({
  settings,
  programs,
}: {
  settings: SiteSettings;
  programs: ProgramRecord[];
}) {
  return (
    <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5]">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-14 sm:py-20 space-y-16">
        <header className="border-b border-[#E5DFD5] pb-8">
          <p className="text-xs font-medium text-[#9A6A10] mb-2">
            About Us {settings.establishedYear ? `· Established ${settings.establishedYear}` : ''}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#1C1917] text-balance">
            {settings.schoolName}
          </h1>
          {settings.tagline && (
            <p className="text-base text-[#57534E] mt-3 max-w-2xl">
              {settings.tagline}
            </p>
          )}
        </header>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-serif text-3xl font-medium text-[#1C1917]">
              School Profile
            </h2>
            <p className="text-[15px] text-[#57534E] leading-relaxed whitespace-pre-line max-w-prose">
              {settings.aboutText}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
              <div className="border border-[#E5DFD5] bg-white p-6">
                <h3 className="font-serif text-2xl font-medium text-[#16325B] mb-2">
                  Our Vision
                </h3>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  {settings.vision}
                </p>
              </div>
              <div className="border border-[#E5DFD5] bg-white p-6">
                <h3 className="font-serif text-2xl font-medium text-[#16325B] mb-2">
                  Our Mission
                </h3>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  {settings.mission}
                </p>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5 border border-[#E5DFD5] bg-white p-6 sm:p-8 space-y-5">
            {settings.principalPhotoUrl && (
              <div className="w-full aspect-[4/3] border border-[#E5DFD5] bg-[#EBE6DF] overflow-hidden">
                <img
                  src={resolvePhotoSrc(settings.principalPhotoUrl)}
                  alt={settings.principalName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            )}
            <div>
              <h3 className="font-serif text-2xl font-medium text-[#1C1917]">
                {settings.principalName}
              </h3>
              <p className="text-xs text-[#9A6A10] font-medium mb-3">
                {settings.principalTitle || 'Principal'}
              </p>
              <p className="text-sm text-[#57534E] leading-relaxed whitespace-pre-line">
                {settings.principalMessage}
              </p>
            </div>
          </aside>
        </section>

        {programs.length > 0 && (
          <section className="border-t border-[#E5DFD5] pt-14">
            <h2 className="font-serif text-3xl font-medium text-[#1C1917] mb-8">
              Academic Programs
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {programs.map((prog, idx) => (
                <article key={prog.id} className="border border-[#E5DFD5] bg-white p-6">
                  <p className="font-mono text-xs text-[#9A6A10] tabular-nums mb-2">
                    {String(idx + 1).padStart(2, '0')} · {prog.level}
                  </p>
                  <h3 className="font-serif text-2xl font-medium text-[#1C1917] mb-2">
                    {prog.title}
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    {prog.description}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

// --- NOTICES PAGE ---
export function NoticesPage({
  notices,
  loading,
}: {
  notices: NoticeRecord[];
  loading: boolean;
}) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [activeNotice, setActiveNotice] = useState<NoticeRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
      if (q && !n.title.toLowerCase().includes(q) && !n.body.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notices, categoryFilter, search]);

  return (
    <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5]">
      <div className="max-w-5xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <header className="border-b border-[#E5DFD5] pb-8 mb-8">
          <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#1C1917]">
            Notice Board
          </h1>
          <p className="text-sm text-[#57534E] mt-2">
            Official school announcements, examination schedules, holidays, and admissions updates.
          </p>
        </header>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE8] border border-[#E5DFD5]">
            {['All', ...NOTICE_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-[#16325B] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notices..."
              aria-label="Search notices"
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5DFD5] bg-white focus:outline-none focus:border-[#16325B]"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 bg-[#EBE6DF] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-[#E5DFD5] bg-white p-12 text-center text-sm text-[#78716C]">
            No notices found matching your selection.
          </div>
        ) : (
          <div className="border border-[#E5DFD5] bg-white divide-y divide-[#E5DFD5]">
            {filtered.map((notice) => (
              <article
                key={notice.id}
                onClick={() => setActiveNotice(notice)}
                className="p-6 hover:bg-[#FBF9F5] transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-1.5">
                  <span className="font-mono tabular-nums">{notice.date}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9A6A10] font-medium">{notice.category}</span>
                  {notice.isPinned && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#16325B] font-medium">Pinned</span>
                    </>
                  )}
                </div>
                <h2 className="font-serif text-2xl font-medium text-[#1C1917] mb-1.5">
                  {notice.title}
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed line-clamp-2">
                  {notice.body}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>

      {activeNotice && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setActiveNotice(null)}
        >
          <div
            className="w-full max-w-xl bg-white border border-[#E5DFD5] p-6 sm:p-8 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD5] pb-4 mb-5">
              <div>
                <p className="text-xs text-[#78716C] mb-1">
                  <span className="font-mono tabular-nums">{activeNotice.date}</span> ·{' '}
                  <span className="text-[#9A6A10] font-medium">{activeNotice.category}</span>
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917]">
                  {activeNotice.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveNotice(null)}
                aria-label="Close notice"
                className="p-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line">
              {activeNotice.body}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

// --- GALLERY PAGE ---
export function GalleryPage({
  items,
  loading,
}: {
  items: GalleryItemRecord[];
  loading: boolean;
}) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return items;
    return items.filter((item) => item.category === categoryFilter);
  }, [items, categoryFilter]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') setActiveIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      if (e.key === 'ArrowLeft') setActiveIndex((prev) => (prev === null ? null : (prev - 1 + filtered.length) % filtered.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, filtered.length]);

  return (
    <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5]">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <header className="border-b border-[#E5DFD5] pb-8 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#1C1917]">
              Photo Gallery
            </h1>
            <p className="text-sm text-[#57534E] mt-2">
              Moments from campus life, academic studios, events, and athletics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3EFE8] border border-[#E5DFD5] shrink-0">
            {['All', ...GALLERY_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat);
                  setActiveIndex(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-[#16325B] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[4/3] bg-[#EBE6DF] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-[#E5DFD5] bg-white p-14 text-center text-sm text-[#78716C]">
            No gallery photos published yet in this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className="group relative aspect-[4/3] border border-[#E5DFD5] bg-[#EBE6DF] overflow-hidden text-left cursor-pointer"
              >
                <img
                  src={resolvePhotoSrc(item.imageUrl)}
                  alt={item.title || item.category}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4">
                  <p className="text-sm font-medium text-white truncate">
                    {item.title || item.category}
                  </p>
                  <p className="text-[11px] text-white/75">{item.category}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {activeIndex !== null && filtered[activeIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-4"
          onClick={() => setActiveIndex(null)}
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-5 right-5 p-2 text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((activeIndex - 1 + filtered.length) % filtered.length);
                }}
                className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 p-2.5 border border-white/30 bg-black/40 text-white hover:bg-white hover:text-[#1C1917] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((activeIndex + 1) % filtered.length);
                }}
                className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 p-2.5 border border-white/30 bg-black/40 text-white hover:bg-white hover:text-[#1C1917] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div className="max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <img
              src={resolvePhotoSrc(filtered[activeIndex].imageUrl)}
              alt={filtered[activeIndex].title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[78vh] object-contain mx-auto"
            />
            <p className="text-center text-white text-sm mt-4">
              {filtered[activeIndex].title || filtered[activeIndex].category}{' '}
              <span className="text-white/60 font-mono text-xs ml-2 tabular-nums">
                {String(activeIndex + 1).padStart(2, '0')} / {String(filtered.length).padStart(2, '0')}
              </span>
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

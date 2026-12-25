import { useMemo, useState } from 'react';
import { Search, User } from 'lucide-react';
import type { TeacherRecord } from '../lib/schoolData';
import { resolvePhotoSrc } from '../lib/imageHelpers';

interface TeachersPageProps {
  teachers: TeacherRecord[];
  loading: boolean;
  onOpenAdmin: () => void;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => !/^(dr|mr|mrs|ms|prof)\.?$/i.test(p));
  const source = parts.length > 0 ? parts : name.trim().split(/\s+/);
  return source
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function isPureEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isPurePhone(value: string): boolean {
  const trimmed = value.trim();
  return /^[+]?[\d\s().-]{7,}$/.test(trimmed);
}

export function TeachersPage({
  teachers,
  loading,
  onOpenAdmin,
}: TeachersPageProps) {
  const [brokenPhotos, setBrokenPhotos] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.role || '').toLowerCase().includes(q) ||
        t.contact.toLowerCase().includes(q),
    );
  }, [teachers, search]);

  return (
    <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5]">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <header className="border-b border-[#E5DFD5] pb-8 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#1C1917]">
              Teachers
            </h1>
            <p className="text-sm text-[#57534E] mt-2">
              Meet our dedicated educators and department faculty.
            </p>
          </div>
          {!loading && teachers.length > 0 && (
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search teachers..."
                aria-label="Search teachers"
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5DFD5] bg-white focus:outline-none focus:border-[#16325B]"
              />
            </div>
          )}
        </header>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {[0, 1, 2].map((item) => (
              <div key={item} className="animate-pulse">
                <div className="w-full aspect-[3/4] bg-[#EBE6DF] mb-4" />
                <div className="h-6 w-2/3 bg-[#EBE6DF] mb-2" />
                <div className="h-4 w-4/5 bg-[#EBE6DF]" />
              </div>
            ))}
          </div>
        ) : teachers.length === 0 ? (
          <div className="border border-[#E5DFD5] bg-white px-6 py-16 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 mx-auto mb-5 border border-[#E5DFD5] bg-[#F3EFE8] flex items-center justify-center text-[#78716C]">
              <User className="w-5 h-5" />
            </div>
            <h2 className="font-serif text-2xl text-[#1C1917] mb-2">
              No teachers published yet
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              Add faculty portraits, names, and contact details from the Admin Panel to populate this directory.
            </p>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-5 py-2.5 text-sm font-medium bg-[#16325B] text-white hover:bg-[#0F2442] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Admin Panel
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-[#E5DFD5] bg-white p-12 text-center text-sm text-[#78716C]">
            No teachers match your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {filtered.map((teacher) => {
              const showFallback = !teacher.photoUrl || Boolean(brokenPhotos[teacher.id]);
              const contactText = teacher.contact.trim();

              return (
                <article key={teacher.id} className="group flex flex-col">
                  <div className="w-full aspect-[3/4] bg-[#EBE6DF] overflow-hidden mb-5 border border-[#E5DFD5]">
                    {showFallback ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F3EFE8] to-[#E5DFD5] text-[#57534E]">
                        <span className="font-serif text-5xl tracking-wide text-[#1C1917]/70">
                          {getInitials(teacher.name) || 'T'}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={resolvePhotoSrc(teacher.photoUrl)}
                        alt={teacher.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenPhotos((prev) => ({
                            ...prev,
                            [teacher.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                      />
                    )}
                  </div>

                  <h2 className="font-serif text-2xl font-medium text-[#1C1917] leading-snug">
                    {teacher.name}
                  </h2>

                  {teacher.role && (
                    <p className="text-xs font-medium text-[#9A6A10] mt-0.5 mb-1">
                      {teacher.role}
                    </p>
                  )}

                  {isPureEmail(contactText) ? (
                    <a
                      href={`mailto:${contactText}`}
                      className="text-sm text-[#57534E] hover:text-[#16325B] underline-offset-4 hover:underline break-words transition-colors mt-1"
                    >
                      {contactText}
                    </a>
                  ) : isPurePhone(contactText) ? (
                    <a
                      href={`tel:${contactText.replace(/[^\d+]/g, '')}`}
                      className="text-sm text-[#57534E] hover:text-[#16325B] underline-offset-4 hover:underline tabular-nums transition-colors mt-1"
                    >
                      {contactText}
                    </a>
                  ) : (
                    <p className="text-sm text-[#57534E] leading-relaxed break-words mt-1">
                      {contactText}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

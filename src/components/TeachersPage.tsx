import { useState } from 'react';
import { User } from 'lucide-react';
import type { TeacherRecord } from '../lib/schoolData';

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

  return (
    <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5]">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <header className="border-b border-[#E5DFD5] pb-8 mb-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#1C1917] text-balance">
              Teachers
            </h1>
          </div>
          {!loading && teachers.length > 0 && (
            <p className="font-mono text-xs text-[#78716C] tabular-nums whitespace-nowrap shrink-0">
              {teachers.length} {teachers.length === 1 ? 'faculty member' : 'faculty members'}
            </p>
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
              className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Admin Panel
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {teachers.map((teacher) => {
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
                        src={teacher.photoUrl}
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

                  <h2 className="font-serif text-2xl font-medium text-[#1C1917] leading-snug mb-1.5">
                    {teacher.name}
                  </h2>

                  {isPureEmail(contactText) ? (
                    <a
                      href={`mailto:${contactText}`}
                      className="text-sm text-[#57534E] hover:text-[#1E3A5F] underline-offset-4 hover:underline break-words transition-colors"
                    >
                      {contactText}
                    </a>
                  ) : isPurePhone(contactText) ? (
                    <a
                      href={`tel:${contactText.replace(/[^\d+]/g, '')}`}
                      className="text-sm text-[#57534E] hover:text-[#1E3A5F] underline-offset-4 hover:underline tabular-nums transition-colors"
                    >
                      {contactText}
                    </a>
                  ) : (
                    <p className="text-sm text-[#57534E] leading-relaxed break-words">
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

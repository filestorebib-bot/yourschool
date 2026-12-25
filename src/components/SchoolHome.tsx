import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  Clock,
  Mail,
  MapPin,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { HomeSlider } from './HomeSlider';
import { resolvePhotoSrc } from '../lib/imageHelpers';
import {
  submitPublicMessage,
  validateMessageInput,
  type GalleryItemRecord,
  type NoticeRecord,
  type ProgramRecord,
  type SiteSettings,
  type SlideRecord,
  type TeacherRecord,
} from '../lib/schoolData';

export type PublicRoute = 'home' | 'about' | 'notices' | 'teachers' | 'gallery';

interface SchoolHomeProps {
  slides: SlideRecord[];
  slidesLoading: boolean;
  settings: SiteSettings;
  notices: NoticeRecord[];
  teachers: TeacherRecord[];
  programs: ProgramRecord[];
  gallery: GalleryItemRecord[];
  onNavigate: (route: PublicRoute) => void;
  onOpenAdmin: () => void;
}

export function SchoolHome({
  slides,
  slidesLoading,
  settings,
  notices,
  teachers,
  programs,
  gallery,
  onNavigate,
  onOpenAdmin,
}: SchoolHomeProps) {
  const [selectedNotice, setSelectedNotice] = useState<NoticeRecord | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Contact form state
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSent, setFormSent] = useState(false);

  const featuredNotice = notices[0] ?? null;
  const recentNotices = notices.slice(0, 3);
  const featuredTeachers = teachers.slice(0, 3);
  const previewGallery = gallery.slice(0, 6);

  const stats = [
    { label: 'Students Enrolled', value: settings.studentsCount || '—' },
    { label: 'Dedicated Faculty', value: settings.facultyCount || '—' },
    { label: 'Academic Programs', value: settings.programsCount || String(programs.length || '—') },
    { label: 'Years of Excellence', value: settings.yearsCount || '—' },
  ];

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateMessageInput({ senderName, senderContact, subject, body });
    if (err) {
      setFormError(err);
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await submitPublicMessage({ senderName, senderContact, subject, body });
      setSenderName('');
      setSenderContact('');
      setSubject('');
      setBody('');
      setFormSent(true);
    } catch {
      setFormError('Could not send your message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="bg-[#FBF9F5] text-[#1C1917]">
      {/* 1. Full-width Hero Image Slider */}
      <HomeSlider
        slides={slides}
        settings={settings}
        loading={slidesLoading}
        onOpenAdmin={onOpenAdmin}
      />

      {/* 2. Live Notice Highlight Ribbon */}
      {featuredNotice && (
        <div className="bg-[#16325B] text-white border-b border-[#0F2442]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedNotice(featuredNotice)}
              className="flex items-center gap-3 text-left min-w-0 group cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#E5B85B] shrink-0" />
              <span className="text-xs font-mono text-[#E5B85B] shrink-0">
                {featuredNotice.date}
              </span>
              <span className="text-sm font-medium truncate group-hover:underline underline-offset-4">
                {featuredNotice.title}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-xs font-medium text-white/85 hover:text-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Notices
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Key School Figures Row */}
      <section className="border-b border-[#E5DFD5] bg-white">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-10 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((item) => (
            <div key={item.label} className="text-center lg:text-left">
              <p className="font-serif text-3xl sm:text-4xl font-semibold text-[#16325B] tabular-nums">
                {item.value}
              </p>
              <p className="text-xs text-[#78716C] mt-1">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Principal's Message & School Welcome */}
      <section className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-5">
            <div className="w-full h-full min-h-[340px] max-h-[480px] border border-[#E5DFD5] bg-[#EBE6DF] overflow-hidden">
              {settings.principalPhotoUrl ? (
                <img
                  src={resolvePhotoSrc(settings.principalPhotoUrl)}
                  alt={settings.principalName || 'Principal'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-serif text-5xl text-[#57534E]">
                  {(settings.principalName || settings.schoolName)[0]}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#9A6A10] tracking-wide mb-3">
              Message from the {settings.principalTitle || 'Principal'}
              {settings.establishedYear ? ` · Est. ${settings.establishedYear}` : ''}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium text-[#1C1917] tracking-tight text-balance mb-5">
              {settings.tagline || settings.schoolName}
            </h2>
            <p className="text-[15px] text-[#57534E] leading-relaxed max-w-2xl mb-6 whitespace-pre-line">
              {settings.principalMessage || settings.aboutText}
            </p>
            <div className="border-t border-[#E5DFD5] pt-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-serif text-xl font-medium text-[#1C1917]">
                  {settings.principalName || 'School Administration'}
                </p>
                <p className="text-xs text-[#78716C]">
                  {settings.principalTitle || 'Principal'} · {settings.schoolName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="px-5 py-2.5 text-sm font-medium border border-[#16325B] text-[#16325B] hover:bg-[#16325B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                About Our School
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Academic Programs */}
      {programs.length > 0 && (
        <section className="border-y border-[#E5DFD5] bg-white">
          <div className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] tracking-tight">
                  Academic Programs
                </h2>
                <p className="text-sm text-[#57534E] mt-2">
                  Structured pathways from foundational learning to higher secondary studies.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {programs.map((prog, idx) => (
                <article
                  key={prog.id}
                  className="border border-[#E5DFD5] bg-[#FBF9F5] p-7 flex flex-col"
                >
                  <span className="font-mono text-xs text-[#9A6A10] tabular-nums mb-3">
                    {String(idx + 1).padStart(2, '0')} · {prog.level}
                  </span>
                  <h3 className="font-serif text-2xl font-medium text-[#1C1917] mb-3">
                    {prog.title}
                  </h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    {prog.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Latest Notices */}
      {recentNotices.length > 0 && (
        <section className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DFD5] pb-6 mb-8">
            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] tracking-tight">
              Notices & Announcements
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-sm font-medium text-[#16325B] hover:underline underline-offset-4 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All Notices
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-[#E5DFD5] border-b border-[#E5DFD5]">
            {recentNotices.map((notice) => (
              <article
                key={notice.id}
                onClick={() => setSelectedNotice(notice)}
                className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer group"
              >
                <div className="min-w-0 max-w-3xl">
                  <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1.5">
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
                  <h3 className="font-serif text-2xl font-medium text-[#1C1917] group-hover:text-[#16325B] transition-colors">
                    {notice.title}
                  </h3>
                  <p className="text-sm text-[#57534E] line-clamp-2 mt-1">
                    {notice.body}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#16325B] shrink-0 flex items-center gap-1">
                  Read Notice
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 7. Featured Faculty */}
      {featuredTeachers.length > 0 && (
        <section className="border-t border-[#E5DFD5] bg-white">
          <div className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] tracking-tight">
                  Our Faculty
                </h2>
                <p className="text-sm text-[#57534E] mt-2">
                  Meet the educators guiding our students every day.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('teachers')}
                className="text-sm font-medium text-[#16325B] hover:underline underline-offset-4 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View All Teachers
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredTeachers.map((teacher) => (
                <article key={teacher.id} className="flex flex-col">
                  <div className="w-full aspect-[3/4] border border-[#E5DFD5] bg-[#EBE6DF] overflow-hidden mb-4">
                    {teacher.photoUrl ? (
                      <img
                        src={resolvePhotoSrc(teacher.photoUrl)}
                        alt={teacher.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif text-5xl text-[#57534E]">
                        {teacher.name[0]?.toUpperCase() || 'T'}
                      </div>
                    )}
                  </div>
                  <h3 className="font-serif text-2xl font-medium text-[#1C1917]">
                    {teacher.name}
                  </h3>
                  {teacher.role && (
                    <p className="text-xs text-[#9A6A10] font-medium mt-0.5">
                      {teacher.role}
                    </p>
                  )}
                  <p className="text-sm text-[#57534E] mt-1 break-words">
                    {teacher.contact}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Campus Gallery Preview */}
      {previewGallery.length > 0 && (
        <section className="border-t border-[#E5DFD5] bg-[#FBF9F5]">
          <div className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] tracking-tight">
                Campus Gallery
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="text-sm font-medium text-[#16325B] hover:underline underline-offset-4 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Gallery
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {previewGallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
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
          </div>
        </section>
      )}

      {/* 9. Contact & Inquiry Section */}
      <section id="contact" className="border-t border-[#E5DFD5] bg-white">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] tracking-tight">
                Contact & Admissions
              </h2>
              <p className="text-sm text-[#57534E] leading-relaxed mt-2">
                Reach out to our office for admission inquiries, campus visits, or general questions.
              </p>
            </div>

            <dl className="space-y-4 text-sm">
              {settings.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#9A6A10] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-xs text-[#78716C]">Address</dt>
                    <dd className="text-[#1C1917]">{settings.address}</dd>
                  </div>
                </div>
              )}
              {settings.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#9A6A10] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-xs text-[#78716C]">Phone</dt>
                    <dd className="text-[#1C1917] tabular-nums">{settings.phone}</dd>
                  </div>
                </div>
              )}
              {settings.email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#9A6A10] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-xs text-[#78716C]">Email</dt>
                    <dd className="text-[#1C1917] break-words">{settings.email}</dd>
                  </div>
                </div>
              )}
              {settings.officeHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#9A6A10] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-xs text-[#78716C]">Office Hours</dt>
                    <dd className="text-[#1C1917]">{settings.officeHours}</dd>
                  </div>
                </div>
              )}
            </dl>
          </div>

          <form
            onSubmit={handleInquirySubmit}
            className="lg:col-span-7 border border-[#E5DFD5] bg-[#FBF9F5] p-6 sm:p-8 space-y-4"
          >
            <h3 className="font-serif text-2xl font-medium text-[#1C1917]">
              Send an Inquiry
            </h3>

            {formError && (
              <div className="border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {formError}
              </div>
            )}
            {formSent && (
              <div className="border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                Thank you! Your message has been delivered to our school office.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="inq-name" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Your Name
                </label>
                <input
                  id="inq-name"
                  type="text"
                  value={senderName}
                  onChange={(e) => {
                    setSenderName(e.target.value);
                    setFormSent(false);
                  }}
                  maxLength={100}
                  className="w-full border border-[#E5DFD5] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#16325B]"
                />
              </div>
              <div>
                <label htmlFor="inq-contact" className="block text-xs font-medium text-[#1C1917] mb-1">
                  Email or Phone
                </label>
                <input
                  id="inq-contact"
                  type="text"
                  value={senderContact}
                  onChange={(e) => {
                    setSenderContact(e.target.value);
                    setFormSent(false);
                  }}
                  maxLength={160}
                  className="w-full border border-[#E5DFD5] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#16325B]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inq-subject" className="block text-xs font-medium text-[#1C1917] mb-1">
                Subject
              </label>
              <input
                id="inq-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={120}
                placeholder="Admission inquiry, campus visit..."
                className="w-full border border-[#E5DFD5] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#16325B]"
              />
            </div>

            <div>
              <label htmlFor="inq-body" className="block text-xs font-medium text-[#1C1917] mb-1">
                Message
              </label>
              <textarea
                id="inq-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={2000}
                className="w-full border border-[#E5DFD5] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#16325B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 text-sm font-medium bg-[#16325B] text-white hover:bg-[#0F2442] disabled:opacity-60 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </section>

      {/* Notice Reader Modal */}
      {selectedNotice && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="w-full max-w-xl bg-white border border-[#E5DFD5] p-6 sm:p-8 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5DFD5] pb-4 mb-5">
              <div>
                <p className="text-xs text-[#78716C] mb-1">
                  <span className="font-mono tabular-nums">{selectedNotice.date}</span> ·{' '}
                  <span className="text-[#9A6A10] font-medium">{selectedNotice.category}</span>
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-medium text-[#1C1917]">
                  {selectedNotice.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                aria-label="Close notice"
                className="p-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line">
              {selectedNotice.body}
            </p>
          </div>
        </div>
      )}

      {/* Gallery Lightbox */}
      {lightboxIndex !== null && previewGallery[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-5 right-5 p-2 text-white/80 hover:text-white cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <img
              src={resolvePhotoSrc(previewGallery[lightboxIndex].imageUrl)}
              alt={previewGallery[lightboxIndex].title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[78vh] object-contain mx-auto"
            />
            <p className="text-center text-white text-sm mt-4">
              {previewGallery[lightboxIndex].title || previewGallery[lightboxIndex].category}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

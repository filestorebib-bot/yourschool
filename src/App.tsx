import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SchoolHome, type PublicRoute } from './components/SchoolHome';
import { AboutPage, GalleryPage, NoticesPage } from './components/SchoolSubPages';
import { TeachersPage } from './components/TeachersPage';
import { AdminPanel } from './components/AdminPanel';
import { auth, testConnection } from './lib/firebase';
import {
  checkIsVerifiedAdmin,
  DEFAULT_SITE_SETTINGS,
  subscribePublicGallery,
  subscribePublicNotices,
  subscribePublicPrograms,
  subscribePublicSettings,
  subscribePublicSlides,
  subscribePublicTeachers,
  type GalleryItemRecord,
  type NoticeRecord,
  type ProgramRecord,
  type SiteSettings,
  type SlideRecord,
  type TeacherRecord,
} from './lib/schoolData';

type RouteView = PublicRoute | 'admin';

function readHashRoute(): RouteView {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  if (hash === 'about') return 'about';
  if (hash === 'notices') return 'notices';
  if (hash === 'teachers') return 'teachers';
  if (hash === 'gallery') return 'gallery';
  if (hash === 'admin') return 'admin';
  return 'home';
}

const PUBLIC_NAV: Array<{ id: PublicRoute; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'notices', label: 'Notices' },
  { id: 'teachers', label: 'Teachers' },
  { id: 'gallery', label: 'Gallery' },
];

function SchoolApp() {
  const [route, setRoute] = useState<RouteView>(() => readHashRoute());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItemRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);

  const [slidesLoading, setSlidesLoading] = useState(true);
  const [teachersLoading, setTeachersLoading] = useState(true);
  const [noticesLoading, setNoticesLoading] = useState(true);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    void testConnection();
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setAdminChecking(true);
        try {
          setIsAdmin(await checkIsVerifiedAdmin(currentUser));
        } catch {
          setIsAdmin(false);
        } finally {
          setAdminChecking(false);
        }
      } else {
        setIsAdmin(false);
        setAdminChecking(false);
      }
    });
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const unsubs = [
      subscribePublicSettings(setSettings, (err) => setFatalError(err)),
      subscribePublicSlides(
        (rows) => {
          setSlides(rows);
          setSlidesLoading(false);
        },
        (err) => {
          setSlidesLoading(false);
          setFatalError(err);
        },
      ),
      subscribePublicTeachers(
        (rows) => {
          setTeachers(rows);
          setTeachersLoading(false);
        },
        (err) => {
          setTeachersLoading(false);
          setFatalError(err);
        },
      ),
      subscribePublicNotices(
        (rows) => {
          setNotices(rows);
          setNoticesLoading(false);
        },
        (err) => {
          setNoticesLoading(false);
          setFatalError(err);
        },
      ),
      subscribePublicGallery(
        (rows) => {
          setGallery(rows);
          setGalleryLoading(false);
        },
        (err) => {
          setGalleryLoading(false);
          setFatalError(err);
        },
      ),
      subscribePublicPrograms(setPrograms, (err) => setFatalError(err)),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, []);

  useEffect(() => {
    const labels: Record<RouteView, string> = {
      home: '',
      about: 'About',
      notices: 'Notices',
      teachers: 'Teachers',
      gallery: 'Gallery',
      admin: 'Admin Panel',
    };
    const sub = labels[route];
    document.title = sub ? `${sub} — ${settings.schoolName}` : settings.schoolName;
  }, [route, settings.schoolName]);

  const navigate = (next: RouteView) => {
    setRoute(next);
    window.location.hash = next === 'home' ? '' : next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Dedicated standalone full-viewport Admin Panel with left vertical sidebar
  if (route === 'admin') {
    return (
      <AdminPanel
        user={user}
        authReady={authReady}
        isAdmin={isAdmin}
        adminChecking={adminChecking}
        settings={settings}
        onExit={() => navigate('home')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Clean 3-zone public header */}
      <header className="sticky top-0 z-40 h-[73px] bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5DFD5]">
        <div className="max-w-7xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#16325B] whitespace-nowrap shrink-0 truncate max-w-[44vw]"
          >
            {settings.schoolName}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 lg:gap-8"
          >
            {PUBLIC_NAV.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.id);
                }}
                aria-current={route === item.id ? 'page' : undefined}
                className={`text-sm py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                  route === item.id
                    ? 'border-[#16325B] text-[#1C1917] font-medium'
                    : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => navigate('admin')}
            className="px-4 py-2 text-xs font-medium bg-[#16325B] text-white hover:bg-[#0F2442] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin Panel
          </button>
        </div>
      </header>

      {/* Compact mobile nav bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-b border-[#E5DFD5] bg-white px-4 py-2 flex items-center gap-4 overflow-x-auto"
      >
        {PUBLIC_NAV.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(item.id);
            }}
            className={`text-xs py-1 border-b whitespace-nowrap shrink-0 ${
              route === item.id
                ? 'border-[#16325B] text-[#16325B] font-semibold'
                : 'border-transparent text-[#57534E]'
            }`}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="flex-1">
        {route === 'home' && (
          <SchoolHome
            slides={slides}
            slidesLoading={slidesLoading}
            settings={settings}
            notices={notices}
            teachers={teachers}
            programs={programs}
            gallery={gallery}
            onNavigate={navigate}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {route === 'about' && (
          <AboutPage settings={settings} programs={programs} />
        )}

        {route === 'notices' && (
          <NoticesPage notices={notices} loading={noticesLoading} />
        )}

        {route === 'teachers' && (
          <TeachersPage
            teachers={teachers}
            loading={teachersLoading}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {route === 'gallery' && (
          <GalleryPage items={gallery} loading={galleryLoading} />
        )}
      </div>

      {/* Institutional Footer */}
      <footer className="bg-[#16325B] text-white/90 border-t border-[#0F2442]">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
          <div>
            <p className="font-serif text-2xl font-semibold text-white mb-2">
              {settings.schoolName}
            </p>
            <p className="text-xs text-white/75 leading-relaxed max-w-xs">
              {settings.tagline}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#E5B85B] mb-3">Quick Links</p>
            <ul className="space-y-2 text-xs text-white/80">
              {PUBLIC_NAV.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.id);
                    }}
                    className="hover:text-white hover:underline underline-offset-4"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('admin');
                  }}
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Admin Panel
                </a>
              </li>
            </ul>
          </div>

          <div className="text-xs text-white/80 space-y-2">
            <p className="text-xs font-semibold text-[#E5B85B] mb-3">Contact</p>
            {settings.address && <p>{settings.address}</p>}
            {settings.phone && <p className="tabular-nums">{settings.phone}</p>}
            {settings.email && <p>{settings.email}</p>}
            {settings.officeHours && <p className="text-white/65">{settings.officeHours}</p>}
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-6 text-center text-[11px] text-white/60">
          © {new Date().getFullYear()} {settings.schoolName}. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SchoolApp />
    </ErrorBoundary>
  );
}

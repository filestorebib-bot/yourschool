import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeSlider } from './components/HomeSlider';
import { TeachersPage } from './components/TeachersPage';
import { AdminPanel } from './components/AdminPanel';
import { auth, testConnection } from './lib/firebase';
import {
  checkIsVerifiedAdmin,
  DEFAULT_SITE_SETTINGS,
  subscribePublicSettings,
  subscribePublicSlides,
  subscribePublicTeachers,
  type SiteSettings,
  type SlideRecord,
  type TeacherRecord,
} from './lib/schoolData';

type RouteView = 'home' | 'teachers' | 'admin';

function readHashRoute(): RouteView {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  if (hash === 'teachers') return 'teachers';
  if (hash === 'admin') return 'admin';
  return 'home';
}

function SchoolApp() {
  const [route, setRoute] = useState<RouteView>(() => readHashRoute());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [slidesLoading, setSlidesLoading] = useState(true);
  const [teachersLoading, setTeachersLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  // Startup connectivity check and auth subscription
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setAdminChecking(true);
        try {
          const ok = await checkIsVerifiedAdmin(currentUser);
          setIsAdmin(ok);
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
    return unsub;
  }, []);

  // Sync URL hash navigation
  useEffect(() => {
    const onHashChange = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Public live subscriptions (strictly bounded & rule-scoped)
  useEffect(() => {
    const unsubSettings = subscribePublicSettings(
      (data) => setSettings(data),
      (err) => setFatalError(err),
    );
    const unsubSlides = subscribePublicSlides(
      (data) => {
        setSlides(data);
        setSlidesLoading(false);
      },
      (err) => {
        setSlidesLoading(false);
        setFatalError(err);
      },
    );
    const unsubTeachers = subscribePublicTeachers(
      (data) => {
        setTeachers(data);
        setTeachersLoading(false);
      },
      (err) => {
        setTeachersLoading(false);
        setFatalError(err);
      },
    );

    return () => {
      unsubSettings();
      unsubSlides();
      unsubTeachers();
    };
  }, []);

  // Sync document title with editable school name
  useEffect(() => {
    const sectionTitle =
      route === 'teachers'
        ? 'Teachers'
        : route === 'admin'
          ? 'Admin Panel'
          : '';
    document.title = sectionTitle
      ? `${sectionTitle} — ${settings.schoolName}`
      : settings.schoolName;
  }, [route, settings.schoolName]);

  const navigate = (next: RouteView) => {
    setRoute(next);
    window.location.hash = next === 'home' ? '' : next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Top Bar Contract: [Brand Wordmark] — [Home | Teachers] — [Admin Panel] */}
      <header className="sticky top-0 z-40 h-[73px] bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5DFD5]">
        <div className="max-w-7xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
            className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 truncate max-w-[46vw]"
          >
            {settings.schoolName}
          </a>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-8"
          >
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                navigate('home');
              }}
              aria-current={route === 'home' ? 'page' : undefined}
              className={`text-sm py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                route === 'home'
                  ? 'border-[#1E3A5F] text-[#1C1917] font-medium'
                  : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Home
            </a>
            <a
              href="#teachers"
              onClick={(e) => {
                e.preventDefault();
                navigate('teachers');
              }}
              aria-current={route === 'teachers' ? 'page' : undefined}
              className={`text-sm py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                route === 'teachers'
                  ? 'border-[#1E3A5F] text-[#1C1917] font-medium'
                  : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Teachers
            </a>
          </nav>

          <button
            type="button"
            onClick={() => navigate(route === 'admin' ? 'home' : 'admin')}
            className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
          >
            {route === 'admin' ? 'View Site' : 'Admin Panel'}
          </button>
        </div>
      </header>

      <div className="flex-1">
        {route === 'home' && (
          <HomeSlider
            slides={slides}
            settings={settings}
            loading={slidesLoading}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {route === 'teachers' && (
          <TeachersPage
            teachers={teachers}
            loading={teachersLoading}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {route === 'admin' && (
          <AdminPanel
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            adminChecking={adminChecking}
            settings={settings}
            onExit={() => navigate('home')}
          />
        )}
      </div>

      {/* Quiet footer strictly on Teachers page so Home stays strictly slider-only */}
      {route === 'teachers' && (
        <footer className="border-t border-[#E5DFD5] bg-[#FBF9F5]">
          <div className="max-w-6xl mx-auto px-6 sm:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
            <span>{settings.schoolName}</span>
            <span>© {new Date().getFullYear()} {settings.schoolName}</span>
          </div>
        </footer>
      )}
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

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  FIREBASE_PROJECT_ID,
  googleProvider,
} from '../lib/firebase';
import { describeImageSource, resolvePhotoSrc } from '../lib/imageHelpers';
import {
  CAMPUS_IMAGE_PRESETS,
  createSlide,
  createTeacher,
  deleteSlide,
  deleteTeacher,
  seedFullSchoolStarterContent,
  subscribeAdminGallery,
  subscribeAdminMembers,
  subscribeAdminMessages,
  subscribeAdminNotices,
  subscribeAdminPrograms,
  subscribeAdminSlides,
  subscribeAdminTeachers,
  swapOrderedDocs,
  TEACHER_PHOTO_PRESETS,
  updateSlide,
  updateTeacher,
  validateSlideInput,
  validateTeacherInput,
  type AdminMemberRecord,
  type ContactMessageRecord,
  type GalleryItemRecord,
  type NoticeRecord,
  type ProgramRecord,
  type SiteSettings,
  type SlideRecord,
  type TeacherRecord,
} from '../lib/schoolData';
import { PhotoInputField } from './PhotoInputField';
import {
  GalleryManager,
  MessagesManager,
  NoticesManager,
  ProgramsManager,
  SettingsAndAdminsManager,
} from './AdminSections';

type AdminTab =
  | 'overview'
  | 'slides'
  | 'notices'
  | 'teachers'
  | 'gallery'
  | 'programs'
  | 'messages'
  | 'settings';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminChecking: boolean;
  settings: SiteSettings;
  onExit: () => void;
}

function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain message
  }
  if (raw.includes('popup-closed-by-user')) return 'Sign-in window was closed before completing.';
  return raw || 'Operation failed. Please try again.';
}

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
  activeBg: string;
  iconBg: string;
}> = [
  {
    id: 'overview',
    label: 'Dashboard',
    subtitle: 'Overview & quick actions',
    icon: LayoutDashboard,
    activeBg: 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30',
    iconBg: 'bg-indigo-500/20 text-indigo-300',
  },
  {
    id: 'slides',
    label: 'Home Slider',
    subtitle: 'Manage hero carousel images',
    icon: SlidersHorizontal,
    activeBg: 'bg-blue-600 text-white shadow-md shadow-blue-900/30',
    iconBg: 'bg-blue-500/20 text-blue-300',
  },
  {
    id: 'notices',
    label: 'Notices',
    subtitle: 'Announcements & pinned ribbon',
    icon: Bell,
    activeBg: 'bg-amber-500 text-white shadow-md shadow-amber-900/30',
    iconBg: 'bg-amber-500/20 text-amber-300',
  },
  {
    id: 'teachers',
    label: 'Teachers',
    subtitle: 'Faculty photos, roles & contact',
    icon: Users,
    activeBg: 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30',
    iconBg: 'bg-emerald-500/20 text-emerald-300',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    subtitle: 'Campus & event photography',
    icon: Images,
    activeBg: 'bg-rose-600 text-white shadow-md shadow-rose-900/30',
    iconBg: 'bg-rose-500/20 text-rose-300',
  },
  {
    id: 'programs',
    label: 'Programs',
    subtitle: 'Academic tracks & grades',
    icon: BookOpen,
    activeBg: 'bg-violet-600 text-white shadow-md shadow-violet-900/30',
    iconBg: 'bg-violet-500/20 text-violet-300',
  },
  {
    id: 'messages',
    label: 'Messages',
    subtitle: 'Parent & admission inquiries',
    icon: MessageSquare,
    activeBg: 'bg-cyan-600 text-white shadow-md shadow-cyan-900/30',
    iconBg: 'bg-cyan-500/20 text-cyan-300',
  },
  {
    id: 'settings',
    label: 'About & Settings',
    subtitle: 'School info, principal & admins',
    icon: Settings,
    activeBg: 'bg-amber-600 text-white shadow-md shadow-amber-900/30',
    iconBg: 'bg-yellow-500/20 text-yellow-300',
  },
];

export function AdminPanel({
  user,
  authReady,
  isAdmin,
  adminChecking,
  settings,
  onExit,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItemRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMemberRecord[]>([]);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Slide form state
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideImageUrl, setSlideImageUrl] = useState('');
  const [slideCaption, setSlideCaption] = useState('');
  const [slideActive, setSlideActive] = useState(true);
  const [confirmDeleteSlideId, setConfirmDeleteSlideId] = useState<string | null>(null);

  // Teacher form state
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState('');
  const [teacherRole, setTeacherRole] = useState('');
  const [teacherContact, setTeacherContact] = useState('');
  const [teacherPhotoUrl, setTeacherPhotoUrl] = useState('');
  const [teacherActive, setTeacherActive] = useState(true);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [confirmDeleteTeacherId, setConfirmDeleteTeacherId] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;
    const onErr = (err: Error) => setPanelError(extractReadableError(err));
    const unsubs = [
      subscribeAdminSlides(setSlides, onErr),
      subscribeAdminTeachers(setTeachers, onErr),
      subscribeAdminNotices(setNotices, onErr),
      subscribeAdminGallery(setGallery, onErr),
      subscribeAdminPrograms(setPrograms, onErr),
      subscribeAdminMessages(setMessages, onErr),
      subscribeAdminMembers(setAdminMembers, onErr),
    ];
    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user, isAdmin]);

  const showNotice = (msg: string) => {
    setPanelError(null);
    setNoticeMsg(msg);
    window.setTimeout(() => setNoticeMsg((prev) => (prev === msg ? null : prev)), 3500);
  };

  const unreadCount = useMemo(
    () => messages.filter((m) => m.status === 'unread').length,
    [messages],
  );

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.role || '').toLowerCase().includes(q) ||
        t.contact.toLowerCase().includes(q),
    );
  }, [teachers, teacherSearch]);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(extractReadableError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSeedAll = async () => {
    if (!user) return;
    setBusyAction(true);
    setPanelError(null);
    try {
      await seedFullSchoolStarterContent(user.uid);
      showNotice('Full school starter content loaded into Firebase!');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const resetSlideForm = () => {
    setEditingSlideId(null);
    setSlideImageUrl('');
    setSlideCaption('');
    setSlideActive(true);
  };

  const handleSlideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const order =
      editingSlideId !== null
        ? (slides.find((s) => s.id === editingSlideId)?.order ?? 0)
        : slides.reduce((max, s) => Math.max(max, s.order), -1) + 1;
    const err = validateSlideInput({ imageUrl: slideImageUrl, caption: slideCaption, order });
    if (err) return setPanelError(err);
    setBusyAction(true);
    try {
      if (editingSlideId) {
        await updateSlide(editingSlideId, { imageUrl: slideImageUrl, caption: slideCaption, isActive: slideActive });
        showNotice('Slide updated.');
      } else {
        await createSlide({ imageUrl: slideImageUrl, caption: slideCaption, order, isActive: slideActive }, user.uid);
        showNotice('Slide added to Home slider.');
      }
      resetSlideForm();
    } catch (ex) {
      setPanelError(extractReadableError(ex));
    } finally {
      setBusyAction(false);
    }
  };

  const resetTeacherForm = () => {
    setEditingTeacherId(null);
    setTeacherName('');
    setTeacherRole('');
    setTeacherContact('');
    setTeacherPhotoUrl('');
    setTeacherActive(true);
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const order =
      editingTeacherId !== null
        ? (teachers.find((t) => t.id === editingTeacherId)?.order ?? 0)
        : teachers.reduce((max, t) => Math.max(max, t.order), -1) + 1;
    const err = validateTeacherInput({ name: teacherName, role: teacherRole, contact: teacherContact, photoUrl: teacherPhotoUrl, order });
    if (err) return setPanelError(err);
    setBusyAction(true);
    try {
      if (editingTeacherId) {
        await updateTeacher(editingTeacherId, { name: teacherName, role: teacherRole, contact: teacherContact, photoUrl: teacherPhotoUrl, isActive: teacherActive });
        showNotice('Teacher updated.');
      } else {
        await createTeacher({ name: teacherName, role: teacherRole, contact: teacherContact, photoUrl: teacherPhotoUrl, order, isActive: teacherActive }, user.uid);
        showNotice('Teacher added.');
      }
      resetTeacherForm();
    } catch (ex) {
      setPanelError(extractReadableError(ex));
    } finally {
      setBusyAction(false);
    }
  };

  const isEmptySite =
    slides.length === 0 &&
    teachers.length === 0 &&
    notices.length === 0 &&
    programs.length === 0 &&
    gallery.length === 0;

  // --- Loading / Sign-in / Restricted States ---
  if (!authReady || adminChecking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-8 text-center animate-pulse">
          <div className="h-7 w-48 mx-auto bg-white/20 rounded mb-3" />
          <div className="h-4 w-64 mx-auto bg-white/10 rounded" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0F1E3A] via-[#1E3A8A] to-[#312E81] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl p-8 sm:p-10">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white flex items-center justify-center mb-5 shadow-md">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-1.5">
            Admin Control Panel
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Sign in with your authorized Google account to manage <strong>{settings.schoolName}</strong>.
          </p>

          {authError && (
            <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 space-y-2.5">
              {authError.includes('unauthorized-domain') ? (
                <>
                  <p className="font-semibold">This domain is not authorized in Firebase Authentication.</p>
                  <p>Add this hostname under <strong>Authentication → Settings → Authorized domains</strong>:</p>
                  <div className="flex items-center justify-between gap-2 bg-white border border-rose-200 rounded px-2.5 py-2">
                    <code className="font-mono text-[11px] text-slate-900 break-all">
                      {typeof window !== 'undefined' ? window.location.hostname : ''}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(window.location.hostname);
                          setCopiedDomain(true);
                          window.setTimeout(() => setCopiedDomain(false), 2000);
                        } catch {
                          // ignore
                        }
                      }}
                      className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-800 flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedDomain ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <a
                    href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block underline font-medium text-indigo-700"
                  >
                    Open Firebase Authentication Settings
                  </a>
                </>
              ) : (
                <p>{authError}</p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="w-full px-5 py-3 text-sm font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 text-white hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 shadow-md transition-all cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="w-full mt-3 px-5 py-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Return to Website
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl p-8 sm:p-10">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Access Restricted</h1>
          <p className="text-sm text-slate-600 mb-5">
            Signed in as <strong>{user.email}</strong>. This account is not currently authorized as an administrator.
          </p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 mb-6">
            <p className="text-xs text-slate-500 mb-1">Your account UID</p>
            <div className="flex items-center justify-between gap-3">
              <code className="font-mono text-xs text-slate-900 break-all">{user.uid}</code>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(user.uid);
                    setCopiedUid(true);
                    window.setTimeout(() => setCopiedUid(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-300 bg-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUid ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => signOut(auth)} className="px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white cursor-pointer">Sign Out</button>
            <button type="button" onClick={onExit} className="px-5 py-2.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 cursor-pointer">Return to Website</button>
          </div>
        </div>
      </div>
    );
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const getTabCount = (id: AdminTab): number | null => {
    switch (id) {
      case 'slides': return slides.length;
      case 'notices': return notices.length;
      case 'teachers': return teachers.length;
      case 'gallery': return gallery.length;
      case 'programs': return programs.length;
      case 'messages': return unreadCount > 0 ? unreadCount : messages.length;
      default: return null;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0F172A] via-[#132247] to-[#0E1A35] text-slate-200">
      {/* Brand header */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center text-white shadow-md shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{settings.schoolName}</p>
            <p className="text-[11px] text-indigo-300">Admin Console</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Vertical Navigation */}
      <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const count = getTabCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
                setPanelError(null);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                active
                  ? item.activeBg
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : item.iconBg
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    active
                      ? 'text-white/90'
                      : item.id === 'messages' && unreadCount > 0
                        ? 'text-cyan-300 font-semibold'
                        : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile & Actions */}
      <div className="p-4 border-t border-white/10 space-y-2.5">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center shrink-0">
            {(user.email || 'A')[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{user.displayName || 'Administrator'}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-white/10 text-white hover:bg-white/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          View Live Website
        </button>
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-rose-500/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6FB] text-slate-900">
      {/* Fixed Left Vertical Sidebar (Desktop) */}
      <aside className="hidden lg:block lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 shadow-xl">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {activeNavMeta.label}
              </h1>
              <p className="text-xs text-slate-500 truncate">{activeNavMeta.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Site
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1400px] w-full mx-auto space-y-6">
          {/* Feedback Banners */}
          {panelError && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center justify-between gap-4">
              <span>{panelError}</span>
              <button type="button" onClick={() => setPanelError(null)} className="text-xs font-semibold underline shrink-0 cursor-pointer">Dismiss</button>
            </div>
          )}
          {noticeMsg && (
            <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{noticeMsg}</span>
            </div>
          )}

          {/* --- OVERVIEW DASHBOARD --- */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {isEmptySite && (
                <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 p-6 sm:p-8 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold">Welcome to your school control center</h2>
                    <p className="text-sm text-white/85 mt-1 max-w-xl">
                      Populate your Home slider, Notices, Teachers, Academic Programs, Gallery, and Principal message with one click, then customize everything.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleSeedAll}
                    className="px-6 py-3 text-sm font-semibold rounded-lg bg-white text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {busyAction ? 'Loading...' : 'Load Full Starter Content'}
                  </button>
                </div>
              )}

              {/* Colorful Gradient KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  { label: 'Home Slider', value: slides.length, sub: `${slides.filter((s) => s.isActive).length} published`, tab: 'slides' as AdminTab, gradient: 'from-blue-600 to-indigo-600', icon: SlidersHorizontal },
                  { label: 'Notices', value: notices.length, sub: `${notices.filter((n) => n.isPinned).length} pinned`, tab: 'notices' as AdminTab, gradient: 'from-amber-500 to-orange-500', icon: Bell },
                  { label: 'Teachers', value: teachers.length, sub: `${teachers.filter((t) => t.isActive).length} visible`, tab: 'teachers' as AdminTab, gradient: 'from-emerald-500 to-teal-600', icon: Users },
                  { label: 'Gallery Photos', value: gallery.length, sub: `${gallery.filter((g) => g.isActive).length} published`, tab: 'gallery' as AdminTab, gradient: 'from-rose-500 to-pink-600', icon: Images },
                  { label: 'Academic Programs', value: programs.length, sub: `${programs.filter((p) => p.isActive).length} active`, tab: 'programs' as AdminTab, gradient: 'from-violet-600 to-purple-600', icon: BookOpen },
                  { label: 'Inquiries Inbox', value: messages.length, sub: `${unreadCount} unread`, tab: 'messages' as AdminTab, gradient: 'from-cyan-500 to-sky-600', icon: MessageSquare },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => setActiveTab(card.tab)}
                      className={`group rounded-2xl bg-gradient-to-br ${card.gradient} p-6 text-left text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer`}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-white/80 group-hover:text-white">Manage →</span>
                      </div>
                      <p className="text-3xl font-bold tabular-nums">{card.value}</p>
                      <p className="text-sm font-semibold mt-1">{card.label}</p>
                      <p className="text-xs text-white/80 mt-0.5">{card.sub}</p>
                    </button>
                  );
                })}
              </div>

              {/* Quick Actions */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-semibold text-slate-900 mb-4">Quick Actions</h2>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => setActiveTab('slides')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer">+ Add Slider Image</button>
                  <button type="button" onClick={() => setActiveTab('notices')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer">+ Publish Notice</button>
                  <button type="button" onClick={() => setActiveTab('teachers')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer">+ Add Teacher</button>
                  <button type="button" onClick={() => setActiveTab('gallery')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 cursor-pointer">+ Upload Gallery Photo</button>
                  <button type="button" onClick={() => setActiveTab('settings')} className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer">Edit School Profile</button>
                </div>
              </div>
            </div>
          )}

          {/* --- HOME SLIDER TAB --- */}
          {activeTab === 'slides' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleSlideSubmit} className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">{editingSlideId ? 'Edit Slide' : 'Add Slide'}</h2>
                  {editingSlideId && <button type="button" onClick={resetSlideForm} className="text-xs font-medium text-blue-700 hover:underline cursor-pointer">Cancel</button>}
                </div>
                <PhotoInputField
                  id="slide-photo"
                  label="Photo Upload or GitHub Path"
                  value={slideImageUrl}
                  onChange={setSlideImageUrl}
                  onError={setPanelError}
                  onUploaded={(kb) => showNotice(`Photo ready (~${kb} KB).`)}
                  presets={CAMPUS_IMAGE_PRESETS}
                  onSelectPreset={(p) => { if (!slideCaption && p.caption) setSlideCaption(p.caption); }}
                  aspectClass="aspect-[16/9]"
                  maxDimension={1280}
                  targetMaxChars={340000}
                  disabled={busyAction}
                />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Caption (optional)</label>
                  <input type="text" value={slideCaption} onChange={(e) => setSlideCaption(e.target.value)} maxLength={120} placeholder="Leave blank for photo only" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500" />
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={slideActive} onChange={(e) => setSlideActive(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                  Published on Home page
                </label>
                <button type="submit" disabled={busyAction} className="px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs cursor-pointer">
                  <Plus className="w-4 h-4" />
                  {editingSlideId ? 'Save Slide' : 'Add Slide'}
                </button>
              </form>

              <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
                  <h2 className="text-base font-semibold text-slate-900">Slider Images</h2>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">{slides.length} slides</span>
                </div>
                {slides.length === 0 ? (
                  <p className="p-10 text-center text-sm text-slate-500">No slides added yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {slides.map((s, idx) => (
                      <li key={s.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-blue-50/30 transition-colors">
                        <div className="w-28 aspect-[16/9] rounded-md border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
                          <img src={resolvePhotoSrc(s.imageUrl)} alt={s.caption || `Slide ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">{s.caption || 'Untitled slide'}</p>
                          <p className="text-xs text-slate-500 truncate">{s.isActive ? 'Published' : 'Hidden'} · {describeImageSource(s.imageUrl)}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" disabled={idx === 0} onClick={() => swapOrderedDocs('slides', slides[idx], slides[idx - 1]).catch((ex) => setPanelError(extractReadableError(ex)))} aria-label="Move up" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                          <button type="button" disabled={idx === slides.length - 1} onClick={() => swapOrderedDocs('slides', slides[idx], slides[idx + 1]).catch((ex) => setPanelError(extractReadableError(ex)))} aria-label="Move down" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                          <button type="button" onClick={() => updateSlide(s.id, { isActive: !s.isActive }).catch((ex) => setPanelError(extractReadableError(ex)))} aria-label="Toggle visibility" className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer">{s.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}</button>
                          <button type="button" onClick={() => { setEditingSlideId(s.id); setSlideImageUrl(s.imageUrl); setSlideCaption(s.caption); setSlideActive(s.isActive); }} aria-label="Edit slide" className="p-2 text-slate-500 hover:text-indigo-600 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                          {confirmDeleteSlideId === s.id ? (
                            <div className="flex items-center gap-1">
                              <button type="button" onClick={async () => { try { await deleteSlide(s.id); setConfirmDeleteSlideId(null); showNotice('Slide deleted.'); } catch (ex) { setPanelError(extractReadableError(ex)); } }} className="px-2 py-1 text-xs rounded bg-rose-600 text-white cursor-pointer">Delete</button>
                              <button type="button" onClick={() => setConfirmDeleteSlideId(null)} className="px-2 py-1 text-xs text-slate-600 cursor-pointer">Cancel</button>
                            </div>
                          ) : (
                            <button type="button" onClick={() => setConfirmDeleteSlideId(s.id)} aria-label="Delete slide" className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* --- TEACHERS TAB --- */}
          {activeTab === 'teachers' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleTeacherSubmit} className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">{editingTeacherId ? 'Edit Teacher' : 'Add Teacher'}</h2>
                  {editingTeacherId && <button type="button" onClick={resetTeacherForm} className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer">Cancel</button>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input type="text" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} maxLength={100} placeholder="Dr. Elena Ward" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Designation / Subject (optional)</label>
                  <input type="text" value={teacherRole} onChange={(e) => setTeacherRole(e.target.value)} maxLength={80} placeholder="Mathematics Department" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Contact (Email or Phone)</label>
                  <input type="text" value={teacherContact} onChange={(e) => setTeacherContact(e.target.value)} maxLength={160} placeholder="e.ward@school.edu · (555) 210-4401" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" />
                </div>
                <PhotoInputField
                  id="teacher-photo"
                  label="Photo Upload or GitHub Path"
                  value={teacherPhotoUrl}
                  onChange={setTeacherPhotoUrl}
                  onError={setPanelError}
                  onUploaded={(kb) => showNotice(`Portrait ready (~${kb} KB).`)}
                  presets={TEACHER_PHOTO_PRESETS}
                  aspectClass="aspect-[3/4] max-w-[140px]"
                  previewObjectPosition="object-top"
                  maxDimension={640}
                  targetMaxChars={180000}
                  optionalNote="Optional."
                  disabled={busyAction}
                />
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={teacherActive} onChange={(e) => setTeacherActive(e.target.checked)} className="w-4 h-4 accent-emerald-600" />
                  Published on Teachers page
                </label>
                <button type="submit" disabled={busyAction} className="px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs cursor-pointer">
                  <Plus className="w-4 h-4" />
                  {editingTeacherId ? 'Save Teacher' : 'Add Teacher'}
                </button>
              </form>

              <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
                  <h2 className="text-base font-semibold text-slate-900">Faculty Directory</h2>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input type="search" value={teacherSearch} onChange={(e) => setTeacherSearch(e.target.value)} placeholder="Filter teachers..." className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-300 bg-white" />
                  </div>
                </div>
                {filteredTeachers.length === 0 ? (
                  <p className="p-10 text-center text-sm text-slate-500">No teachers found.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {filteredTeachers.map((t) => {
                      const gIdx = teachers.findIndex((x) => x.id === t.id);
                      const isFiltering = teacherSearch.trim().length > 0;
                      return (
                        <li key={t.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-emerald-50/30 transition-colors">
                          <div className="w-12 aspect-[3/4] rounded-md border border-slate-200 overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center">
                            {t.photoUrl ? (
                              <img src={resolvePhotoSrc(t.photoUrl)} alt={t.name} referrerPolicy="no-referrer" className="w-full h-full object-cover object-top" />
                            ) : (
                              <span className="font-semibold text-slate-500">{t.name[0]?.toUpperCase()}</span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-slate-900 truncate">{t.name}</p>
                            {t.role && <p className="text-xs text-emerald-700 font-medium truncate">{t.role}</p>}
                            <p className="text-xs text-slate-500 truncate">{t.contact} · {t.isActive ? 'Published' : 'Hidden'} · {describeImageSource(t.photoUrl)}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {!isFiltering && (
                              <>
                                <button type="button" disabled={gIdx === 0} onClick={() => swapOrderedDocs('teachers', teachers[gIdx], teachers[gIdx - 1]).catch((ex) => setPanelError(extractReadableError(ex)))} aria-label="Move up" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                                <button type="button" disabled={gIdx === teachers.length - 1} onClick={() => swapOrderedDocs('teachers', teachers[gIdx], teachers[gIdx + 1]).catch((ex) => setPanelError(extractReadableError(ex)))} aria-label="Move down" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                              </>
                            )}
                            <button type="button" onClick={() => updateTeacher(t.id, { isActive: !t.isActive }).catch((ex) => setPanelError(extractReadableError(ex)))} aria-label="Toggle visibility" className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer">{t.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}</button>
                            <button type="button" onClick={() => { setEditingTeacherId(t.id); setTeacherName(t.name); setTeacherRole(t.role || ''); setTeacherContact(t.contact); setTeacherPhotoUrl(t.photoUrl); setTeacherActive(t.isActive); }} aria-label="Edit teacher" className="p-2 text-slate-500 hover:text-indigo-600 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                            {confirmDeleteTeacherId === t.id ? (
                              <div className="flex items-center gap-1">
                                <button type="button" onClick={async () => { try { await deleteTeacher(t.id); setConfirmDeleteTeacherId(null); showNotice('Teacher removed.'); } catch (ex) { setPanelError(extractReadableError(ex)); } }} className="px-2 py-1 text-xs rounded bg-rose-600 text-white cursor-pointer">Delete</button>
                                <button type="button" onClick={() => setConfirmDeleteTeacherId(null)} className="px-2 py-1 text-xs text-slate-600 cursor-pointer">Cancel</button>
                              </div>
                            ) : (
                              <button type="button" onClick={() => setConfirmDeleteTeacherId(t.id)} aria-label="Delete teacher" className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notices' && (
            <NoticesManager notices={notices} uid={user.uid} onError={setPanelError} onNotice={showNotice} extractError={extractReadableError} />
          )}

          {activeTab === 'gallery' && (
            <GalleryManager items={gallery} uid={user.uid} onError={setPanelError} onNotice={showNotice} extractError={extractReadableError} />
          )}

          {activeTab === 'programs' && (
            <ProgramsManager programs={programs} uid={user.uid} onError={setPanelError} onNotice={showNotice} extractError={extractReadableError} />
          )}

          {activeTab === 'messages' && (
            <MessagesManager messages={messages} onError={setPanelError} onNotice={showNotice} extractError={extractReadableError} />
          )}

          {activeTab === 'settings' && (
            <SettingsAndAdminsManager settings={settings} adminMembers={adminMembers} uid={user.uid} onError={setPanelError} onNotice={showNotice} extractError={extractReadableError} />
          )}
        </main>
      </div>
    </div>
  );
}

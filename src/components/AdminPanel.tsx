import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  googleProvider,
} from '../lib/firebase';
import {
  addAdminMember,
  CAMPUS_IMAGE_PRESETS,
  createSlide,
  createTeacher,
  deleteSlide,
  deleteTeacher,
  removeAdminMember,
  saveSiteSettings,
  SCHEMA_LIMITS,
  seedStarterContent,
  subscribeAdminMembers,
  subscribeAdminSlides,
  subscribeAdminTeachers,
  swapSlideOrder,
  swapTeacherOrder,
  TEACHER_PHOTO_PRESETS,
  updateSlide,
  updateTeacher,
  validateAdminMemberInput,
  validateSettingsInput,
  validateSlideInput,
  validateTeacherInput,
  type AdminMemberRecord,
  type SiteSettings,
  type SlideRecord,
  type TeacherRecord,
} from '../lib/schoolData';

type AdminTab = 'slides' | 'teachers' | 'settings';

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

export function AdminPanel({
  user,
  authReady,
  isAdmin,
  adminChecking,
  settings,
  onExit,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('slides');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  // Admin-scoped live collections
  const [slides, setSlides] = useState<SlideRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMemberRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Slide form state
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideImageUrl, setSlideImageUrl] = useState('');
  const [slideCaption, setSlideCaption] = useState('');
  const [slideActive, setSlideActive] = useState(true);
  const [confirmDeleteSlideId, setConfirmDeleteSlideId] = useState<string | null>(null);
  const [slidePreviewBroken, setSlidePreviewBroken] = useState(false);

  // Teacher form state
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [teacherName, setTeacherName] = useState('');
  const [teacherContact, setTeacherContact] = useState('');
  const [teacherPhotoUrl, setTeacherPhotoUrl] = useState('');
  const [teacherActive, setTeacherActive] = useState(true);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [confirmDeleteTeacherId, setConfirmDeleteTeacherId] = useState<string | null>(null);
  const [teacherPreviewBroken, setTeacherPreviewBroken] = useState(false);

  // Settings form state
  const [draftSchoolName, setDraftSchoolName] = useState(settings.schoolName);
  const [draftAutoplay, setDraftAutoplay] = useState(settings.sliderAutoplay);
  const [draftIntervalSec, setDraftIntervalSec] = useState(settings.sliderIntervalSec);

  // Add Admin form state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [confirmRemoveAdminUid, setConfirmRemoveAdminUid] = useState<string | null>(null);

  useEffect(() => {
    setDraftSchoolName(settings.schoolName);
    setDraftAutoplay(settings.sliderAutoplay);
    setDraftIntervalSec(settings.sliderIntervalSec);
  }, [settings.schoolName, settings.sliderAutoplay, settings.sliderIntervalSec]);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setDataLoading(false);
      return;
    }
    setDataLoading(true);
    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= 3) setDataLoading(false);
    };

    const unsubSlides = subscribeAdminSlides(
      (rows) => {
        setSlides(rows);
        markReady();
      },
      (err) => {
        setPanelError(extractReadableError(err));
        markReady();
      },
    );
    const unsubTeachers = subscribeAdminTeachers(
      (rows) => {
        setTeachers(rows);
        markReady();
      },
      (err) => {
        setPanelError(extractReadableError(err));
        markReady();
      },
    );
    const unsubAdmins = subscribeAdminMembers(
      (rows) => {
        setAdminMembers(rows);
        markReady();
      },
      (err) => {
        setPanelError(extractReadableError(err));
        markReady();
      },
    );

    return () => {
      unsubSlides();
      unsubTeachers();
      unsubAdmins();
    };
  }, [authReady, user, isAdmin]);

  const showNotice = (msg: string) => {
    setPanelError(null);
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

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

  const handleSignOut = async () => {
    setPanelError(null);
    setNotice(null);
    await signOut(auth);
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSeedStarter = async () => {
    if (!user) return;
    setBusyAction(true);
    setPanelError(null);
    try {
      await seedStarterContent(user.uid);
      showNotice('Starter campus slides, teachers, and settings loaded into Firebase.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  // --- Slide actions ---
  const resetSlideForm = () => {
    setEditingSlideId(null);
    setSlideImageUrl('');
    setSlideCaption('');
    setSlideActive(true);
    setSlidePreviewBroken(false);
  };

  const startEditSlide = (slide: SlideRecord) => {
    setEditingSlideId(slide.id);
    setSlideImageUrl(slide.imageUrl);
    setSlideCaption(slide.caption);
    setSlideActive(slide.isActive);
    setSlidePreviewBroken(false);
    setPanelError(null);
  };

  const handleSubmitSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const nextOrder =
      editingSlideId !== null
        ? (slides.find((s) => s.id === editingSlideId)?.order ?? 0)
        : slides.reduce((max, s) => Math.max(max, s.order), -1) + 1;

    const validationError = validateSlideInput({
      imageUrl: slideImageUrl,
      caption: slideCaption,
      order: nextOrder,
    });
    if (validationError) {
      setPanelError(validationError);
      return;
    }

    setBusyAction(true);
    setPanelError(null);
    try {
      if (editingSlideId) {
        await updateSlide(editingSlideId, {
          imageUrl: slideImageUrl,
          caption: slideCaption,
          isActive: slideActive,
        });
        showNotice('Slide updated.');
      } else {
        await createSlide(
          {
            imageUrl: slideImageUrl,
            caption: slideCaption,
            order: nextOrder,
            isActive: slideActive,
          },
          user.uid,
        );
        showNotice('Slide added to Home slider.');
      }
      resetSlideForm();
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleSlide = async (slide: SlideRecord) => {
    setBusyAction(true);
    try {
      await updateSlide(slide.id, { isActive: !slide.isActive });
      showNotice(slide.isActive ? 'Slide hidden from Home page.' : 'Slide published.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleMoveSlide = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= slides.length) return;
    setBusyAction(true);
    try {
      await swapSlideOrder(slides[index], slides[targetIndex]);
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteSlide = async (id: string) => {
    setBusyAction(true);
    try {
      await deleteSlide(id);
      if (editingSlideId === id) resetSlideForm();
      setConfirmDeleteSlideId(null);
      showNotice('Slide deleted.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  // --- Teacher actions ---
  const resetTeacherForm = () => {
    setEditingTeacherId(null);
    setTeacherName('');
    setTeacherContact('');
    setTeacherPhotoUrl('');
    setTeacherActive(true);
    setTeacherPreviewBroken(false);
  };

  const startEditTeacher = (teacher: TeacherRecord) => {
    setEditingTeacherId(teacher.id);
    setTeacherName(teacher.name);
    setTeacherContact(teacher.contact);
    setTeacherPhotoUrl(teacher.photoUrl);
    setTeacherActive(teacher.isActive);
    setTeacherPreviewBroken(false);
    setPanelError(null);
  };

  const handleSubmitTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const nextOrder =
      editingTeacherId !== null
        ? (teachers.find((t) => t.id === editingTeacherId)?.order ?? 0)
        : teachers.reduce((max, t) => Math.max(max, t.order), -1) + 1;

    const validationError = validateTeacherInput({
      name: teacherName,
      contact: teacherContact,
      photoUrl: teacherPhotoUrl,
      order: nextOrder,
    });
    if (validationError) {
      setPanelError(validationError);
      return;
    }

    setBusyAction(true);
    setPanelError(null);
    try {
      if (editingTeacherId) {
        await updateTeacher(editingTeacherId, {
          name: teacherName,
          contact: teacherContact,
          photoUrl: teacherPhotoUrl,
          isActive: teacherActive,
        });
        showNotice('Teacher record updated.');
      } else {
        await createTeacher(
          {
            name: teacherName,
            contact: teacherContact,
            photoUrl: teacherPhotoUrl,
            order: nextOrder,
            isActive: teacherActive,
          },
          user.uid,
        );
        showNotice('Teacher added to directory.');
      }
      resetTeacherForm();
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleTeacher = async (teacher: TeacherRecord) => {
    setBusyAction(true);
    try {
      await updateTeacher(teacher.id, { isActive: !teacher.isActive });
      showNotice(teacher.isActive ? 'Teacher hidden from directory.' : 'Teacher published.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleMoveTeacher = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= teachers.length) return;
    setBusyAction(true);
    try {
      await swapTeacherOrder(teachers[index], teachers[targetIndex]);
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteTeacher = async (id: string) => {
    setBusyAction(true);
    try {
      await deleteTeacher(id);
      if (editingTeacherId === id) resetTeacherForm();
      setConfirmDeleteTeacherId(null);
      showNotice('Teacher removed.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) || t.contact.toLowerCase().includes(q),
    );
  }, [teachers, teacherSearch]);

  // --- Settings & Admins actions ---
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const intervalNum = Number(draftIntervalSec);
    const validationError = validateSettingsInput({
      schoolName: draftSchoolName,
      sliderIntervalSec: intervalNum,
    });
    if (validationError) {
      setPanelError(validationError);
      return;
    }

    setBusyAction(true);
    setPanelError(null);
    try {
      await saveSiteSettings(
        {
          schoolName: draftSchoolName,
          sliderAutoplay: draftAutoplay,
          sliderIntervalSec: intervalNum,
        },
        user.uid,
      );
      showNotice('School settings saved.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const validationError = validateAdminMemberInput({
      uid: newAdminUid,
      email: newAdminEmail,
      displayName: newAdminName,
    });
    if (validationError) {
      setPanelError(validationError);
      return;
    }

    setBusyAction(true);
    setPanelError(null);
    try {
      await addAdminMember(
        {
          uid: newAdminUid,
          email: newAdminEmail,
          displayName: newAdminName,
        },
        user.uid,
      );
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      showNotice('Administrator added.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    if (user?.uid === uid) {
      setPanelError('You cannot remove your own currently signed-in account.');
      return;
    }
    setBusyAction(true);
    try {
      await removeAdminMember(uid);
      setConfirmRemoveAdminUid(null);
      showNotice('Administrator removed.');
    } catch (err) {
      setPanelError(extractReadableError(err));
    } finally {
      setBusyAction(false);
    }
  };

  // --- Gate states ---
  if (!authReady || adminChecking) {
    return (
      <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-[#E5DFD5] bg-white p-8 text-center animate-pulse">
          <div className="h-7 w-48 mx-auto bg-[#EBE6DF] mb-3" />
          <div className="h-4 w-64 mx-auto bg-[#EBE6DF]" />
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-[#E5DFD5] bg-white p-8 sm:p-10">
          <h1 className="font-serif text-3xl font-medium text-[#1C1917] mb-2">
            Admin Panel
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed mb-7">
            Sign in with an authorized Google account to manage the Home page slider, Teachers directory, and school settings.
          </p>

          {authError && (
            <div className="mb-5 border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="w-full px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="w-full mt-3 px-5 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
          >
            Return to Website
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="w-full max-w-lg border border-[#E5DFD5] bg-white p-8 sm:p-10">
          <h1 className="font-serif text-3xl font-medium text-[#1C1917] mb-2">
            Access Restricted
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed mb-5">
            Signed in as <span className="font-medium text-[#1C1917]">{user.email}</span>. This account is not currently listed as a school administrator.
          </p>
          {!user.emailVerified && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#DC2626]/30 px-3 py-2 mb-5">
              Your email address must be verified before administrator access can be granted.
            </p>
          )}
          <div className="border border-[#E5DFD5] bg-[#FBF9F5] p-4 mb-6">
            <p className="text-xs text-[#78716C] mb-1">Your account UID</p>
            <div className="flex items-center justify-between gap-3">
              <code className="font-mono text-xs text-[#1C1917] break-all">
                {user.uid}
              </code>
              <button
                type="button"
                onClick={handleCopyUid}
                className="px-2.5 py-1.5 text-xs font-medium border border-[#E5DFD5] bg-white text-[#1C1917] hover:bg-[#F3EFE8] flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUid ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-5 py-2.5 text-sm font-medium border border-[#E5DFD5] text-[#1C1917] hover:bg-[#F3EFE8] transition-colors cursor-pointer"
            >
              Return to Website
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100svh-73px)] bg-[#FBF9F5]">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-10 sm:py-12">
        {/* Panel Top Bar */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-[#E5DFD5] pb-6 mb-8">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] tracking-tight">
              Admin Control Panel
            </h1>
            <p className="text-xs text-[#78716C] mt-1">
              Signed in as {user.email}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 text-xs font-medium border border-[#E5DFD5] bg-white text-[#1C1917] hover:bg-[#F3EFE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to Website
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 text-xs font-medium border border-[#E5DFD5] bg-white text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE8] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Feedback Banners */}
        {panelError && (
          <div
            role="alert"
            className="mb-6 border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B] flex items-center justify-between gap-4"
          >
            <span>{panelError}</span>
            <button
              type="button"
              onClick={() => setPanelError(null)}
              className="text-xs font-medium underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mb-6 border border-[#14532D]/25 bg-[#F0FDF4] px-4 py-3 text-sm text-[#14532D] flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Explicit one-click starter seed when database is empty */}
        {!dataLoading && slides.length === 0 && teachers.length === 0 && (
          <div className="mb-8 border border-[#E5DFD5] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-xl text-[#1C1917]">
                Your school database is empty
              </h2>
              <p className="text-sm text-[#57534E] mt-1">
                Load 3 campus slider photos and 3 sample teacher profiles to get started, or add your own below.
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleSeedStarter}
              className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busyAction ? 'Loading...' : 'Load Starter Content'}
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <nav
          aria-label="Admin sections"
          className="inline-flex items-center gap-1 p-1 bg-[#F3EFE8] border border-[#E5DFD5] mb-8"
        >
          {(
            [
              { id: 'slides', label: 'Home Slider', count: slides.length },
              { id: 'teachers', label: 'Teachers', count: teachers.length },
              { id: 'settings', label: 'Settings & Admins', count: null },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setPanelError(null);
                }}
                className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
                  active
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span className="font-mono text-[11px] text-[#78716C] tabular-nums">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* --- TAB 1: HOME SLIDER --- */}
        {activeTab === 'slides' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSubmitSlide}
              className="lg:col-span-5 border border-[#E5DFD5] bg-white p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  {editingSlideId ? 'Edit Slide' : 'Add Slide'}
                </h2>
                {editingSlideId && (
                  <button
                    type="button"
                    onClick={resetSlideForm}
                    className="text-xs text-[#57534E] hover:text-[#1C1917] underline cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="slide-image-url"
                  className="block text-xs font-medium text-[#1C1917] mb-1.5"
                >
                  Image URL
                </label>
                <input
                  id="slide-image-url"
                  type="text"
                  value={slideImageUrl}
                  onChange={(e) => {
                    setSlideImageUrl(e.target.value);
                    setSlidePreviewBroken(false);
                  }}
                  maxLength={SCHEMA_LIMITS.IMAGE_URL_MAX}
                  placeholder="https://example.com/campus.jpg"
                  className="w-full border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
                <div className="mt-2.5">
                  <p className="text-[11px] text-[#78716C] mb-1.5">
                    Or pick a campus photo:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CAMPUS_IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          setSlideImageUrl(preset.url);
                          if (!slideCaption) setSlideCaption(preset.caption);
                          setSlidePreviewBroken(false);
                        }}
                        className="px-2.5 py-1 text-xs border border-[#E5DFD5] bg-[#FBF9F5] text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE8] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live preview */}
              <div className="w-full aspect-[16/9] border border-[#E5DFD5] bg-[#F3EFE8] overflow-hidden flex items-center justify-center">
                {slideImageUrl.trim() && !slidePreviewBroken ? (
                  <img
                    src={slideImageUrl.trim()}
                    alt="Slide preview"
                    referrerPolicy="no-referrer"
                    onError={() => setSlidePreviewBroken(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-[#78716C] text-xs">
                    <ImageIcon className="w-5 h-5" />
                    <span>
                      {slidePreviewBroken ? 'Could not preview URL' : '16:9 image preview'}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="slide-caption"
                    className="block text-xs font-medium text-[#1C1917]"
                  >
                    Caption (optional)
                  </label>
                  <span className="font-mono text-[11px] text-[#78716C] tabular-nums">
                    {slideCaption.length}/{SCHEMA_LIMITS.SLIDE_CAPTION_MAX}
                  </span>
                </div>
                <input
                  id="slide-caption"
                  type="text"
                  value={slideCaption}
                  onChange={(e) => setSlideCaption(e.target.value)}
                  maxLength={SCHEMA_LIMITS.SLIDE_CAPTION_MAX}
                  placeholder="Leave blank for photo only"
                  className="w-full border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#1C1917] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={slideActive}
                  onChange={(e) => setSlideActive(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A5F]"
                />
                <span>Published on Home page</span>
              </label>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] disabled:opacity-60 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {editingSlideId ? 'Save Changes' : 'Add Slide'}
                </button>
                {editingSlideId && (
                  <button
                    type="button"
                    onClick={resetSlideForm}
                    className="px-4 py-2.5 text-sm font-medium border border-[#E5DFD5] text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 border border-[#E5DFD5] bg-white">
              <div className="px-6 py-4 border-b border-[#E5DFD5] flex items-center justify-between">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  Slider Images
                </h2>
                <span className="font-mono text-xs text-[#78716C] tabular-nums">
                  {slides.filter((s) => s.isActive).length} published
                </span>
              </div>

              {dataLoading ? (
                <div className="p-6 space-y-4">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-20 bg-[#F3EFE8] animate-pulse" />
                  ))}
                </div>
              ) : slides.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#78716C]">
                  No slider images added yet. Use the form on the left to publish your first slide.
                </div>
              ) : (
                <ul className="divide-y divide-[#E5DFD5]">
                  {slides.map((slide, index) => (
                    <li
                      key={slide.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#FBF9F5] transition-colors"
                    >
                      <span className="font-mono text-xs text-[#78716C] tabular-nums w-6 shrink-0 hidden sm:inline">
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <div className="w-28 aspect-[16/9] border border-[#E5DFD5] bg-[#F3EFE8] overflow-hidden shrink-0">
                        <img
                          src={slide.imageUrl}
                          alt={slide.caption || `Slide ${index + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#1C1917] truncate">
                          {slide.caption || 'Untitled slide'}
                        </p>
                        <p className="text-xs text-[#78716C] mt-0.5 flex items-center gap-1.5">
                          <span>{slide.isActive ? 'Published' : 'Hidden'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-mono text-[11px]">
                            {slide.imageUrl}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveSlide(index, -1)}
                          disabled={index === 0 || busyAction}
                          aria-label="Move slide up"
                          className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSlide(index, 1)}
                          disabled={index === slides.length - 1 || busyAction}
                          aria-label="Move slide down"
                          className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSlide(slide)}
                          disabled={busyAction}
                          aria-label={slide.isActive ? 'Hide slide' : 'Publish slide'}
                          className="p-2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                        >
                          {slide.isActive ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditSlide(slide)}
                          aria-label="Edit slide"
                          className="p-2 text-[#57534E] hover:text-[#1E3A5F] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        {confirmDeleteSlideId === slide.id ? (
                          <div className="flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteSlide(slide.id)}
                              disabled={busyAction}
                              className="px-2 py-1 text-xs font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlideId(null)}
                              className="px-2 py-1 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlideId(slide.id)}
                            aria-label="Delete slide"
                            className="p-2 text-[#57534E] hover:text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* --- TAB 2: TEACHERS --- */}
        {activeTab === 'teachers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSubmitTeacher}
              className="lg:col-span-5 border border-[#E5DFD5] bg-white p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  {editingTeacherId ? 'Edit Teacher' : 'Add Teacher'}
                </h2>
                {editingTeacherId && (
                  <button
                    type="button"
                    onClick={resetTeacherForm}
                    className="text-xs text-[#57534E] hover:text-[#1C1917] underline cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="teacher-name"
                  className="block text-xs font-medium text-[#1C1917] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="teacher-name"
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  maxLength={SCHEMA_LIMITS.TEACHER_NAME_MAX}
                  placeholder="Dr. Elena Ward"
                  className="w-full border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div>
                <label
                  htmlFor="teacher-contact"
                  className="block text-xs font-medium text-[#1C1917] mb-1.5"
                >
                  Contact (Email or Phone)
                </label>
                <input
                  id="teacher-contact"
                  type="text"
                  value={teacherContact}
                  onChange={(e) => setTeacherContact(e.target.value)}
                  maxLength={SCHEMA_LIMITS.TEACHER_CONTACT_MAX}
                  placeholder="e.ward@alderbrook.edu · (555) 210-4401"
                  className="w-full border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
                <p className="text-[11px] text-[#78716C] mt-1">
                  Displayed publicly on the Teachers page.
                </p>
              </div>

              <div>
                <label
                  htmlFor="teacher-photo"
                  className="block text-xs font-medium text-[#1C1917] mb-1.5"
                >
                  Photo URL (optional)
                </label>
                <input
                  id="teacher-photo"
                  type="text"
                  value={teacherPhotoUrl}
                  onChange={(e) => {
                    setTeacherPhotoUrl(e.target.value);
                    setTeacherPreviewBroken(false);
                  }}
                  maxLength={SCHEMA_LIMITS.IMAGE_URL_MAX}
                  placeholder="https://example.com/portrait.jpg"
                  className="w-full border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
                <div className="mt-2.5">
                  <p className="text-[11px] text-[#78716C] mb-1.5">
                    Or pick a sample portrait:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {TEACHER_PHOTO_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          setTeacherPhotoUrl(preset.url);
                          setTeacherPreviewBroken(false);
                        }}
                        className="px-2.5 py-1 text-xs border border-[#E5DFD5] bg-[#FBF9F5] text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE8] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="w-28 aspect-[3/4] border border-[#E5DFD5] bg-[#F3EFE8] overflow-hidden flex items-center justify-center">
                {teacherPhotoUrl.trim() && !teacherPreviewBroken ? (
                  <img
                    src={teacherPhotoUrl.trim()}
                    alt="Portrait preview"
                    referrerPolicy="no-referrer"
                    onError={() => setTeacherPreviewBroken(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[#78716C] text-[11px] text-center px-2">
                    <Users className="w-4 h-4" />
                    <span>{teacherPreviewBroken ? 'Invalid URL' : '3:4 portrait'}</span>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#1C1917] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={teacherActive}
                  onChange={(e) => setTeacherActive(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A5F]"
                />
                <span>Published on Teachers page</span>
              </label>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] disabled:opacity-60 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {editingTeacherId ? 'Save Changes' : 'Add Teacher'}
                </button>
                {editingTeacherId && (
                  <button
                    type="button"
                    onClick={resetTeacherForm}
                    className="px-4 py-2.5 text-sm font-medium border border-[#E5DFD5] text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 border border-[#E5DFD5] bg-white">
              <div className="px-6 py-4 border-b border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  Faculty Directory
                </h2>
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    placeholder="Filter teachers"
                    aria-label="Filter teachers"
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              {dataLoading ? (
                <div className="p-6 space-y-4">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-20 bg-[#F3EFE8] animate-pulse" />
                  ))}
                </div>
              ) : filteredTeachers.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#78716C]">
                  {teachers.length === 0
                    ? 'No teachers added yet. Add a teacher using the form.'
                    : 'No teachers match your filter.'}
                </div>
              ) : (
                <ul className="divide-y divide-[#E5DFD5]">
                  {filteredTeachers.map((teacher) => {
                    const globalIndex = teachers.findIndex((t) => t.id === teacher.id);
                    const isFiltering = teacherSearch.trim().length > 0;
                    return (
                      <li
                        key={teacher.id}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#FBF9F5] transition-colors"
                      >
                        <div className="w-14 aspect-[3/4] border border-[#E5DFD5] bg-[#F3EFE8] overflow-hidden shrink-0 flex items-center justify-center">
                          {teacher.photoUrl ? (
                            <img
                              src={teacher.photoUrl}
                              alt={teacher.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <span className="font-serif text-lg text-[#57534E]">
                              {teacher.name[0]?.toUpperCase() || 'T'}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#1C1917] truncate">
                            {teacher.name}
                          </p>
                          <p className="text-xs text-[#57534E] truncate mt-0.5">
                            {teacher.contact}
                          </p>
                          <p className="text-[11px] text-[#78716C] mt-0.5">
                            {teacher.isActive ? 'Published' : 'Hidden'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!isFiltering && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMoveTeacher(globalIndex, -1)}
                                disabled={globalIndex === 0 || busyAction}
                                aria-label="Move teacher up"
                                className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveTeacher(globalIndex, 1)}
                                disabled={
                                  globalIndex === teachers.length - 1 || busyAction
                                }
                                aria-label="Move teacher down"
                                className="p-2 text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleTeacher(teacher)}
                            disabled={busyAction}
                            aria-label={
                              teacher.isActive ? 'Hide teacher' : 'Publish teacher'
                            }
                            className="p-2 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                          >
                            {teacher.isActive ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditTeacher(teacher)}
                            aria-label="Edit teacher"
                            className="p-2 text-[#57534E] hover:text-[#1E3A5F] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          {confirmDeleteTeacherId === teacher.id ? (
                            <div className="flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteTeacher(teacher.id)}
                                disabled={busyAction}
                                className="px-2 py-1 text-xs font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTeacherId(null)}
                                className="px-2 py-1 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTeacherId(teacher.id)}
                              aria-label="Delete teacher"
                              className="p-2 text-[#57534E] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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

        {/* --- TAB 3: SETTINGS & ADMINS --- */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-5 border border-[#E5DFD5] bg-white p-6 space-y-5"
            >
              <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                School Settings
              </h2>

              <div>
                <label
                  htmlFor="settings-school-name"
                  className="block text-xs font-medium text-[#1C1917] mb-1.5"
                >
                  School Name
                </label>
                <input
                  id="settings-school-name"
                  type="text"
                  value={draftSchoolName}
                  onChange={(e) => setDraftSchoolName(e.target.value)}
                  maxLength={SCHEMA_LIMITS.SCHOOL_NAME_MAX}
                  className="w-full border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm text-[#1C1917] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draftAutoplay}
                  onChange={(e) => setDraftAutoplay(e.target.checked)}
                  className="w-4 h-4 accent-[#1E3A5F]"
                />
                <span>Automatically advance Home slider</span>
              </label>

              <div>
                <label
                  htmlFor="settings-interval"
                  className="block text-xs font-medium text-[#1C1917] mb-1.5"
                >
                  Slide Interval (seconds)
                </label>
                <input
                  id="settings-interval"
                  type="number"
                  min={SCHEMA_LIMITS.SLIDER_INTERVAL_MIN}
                  max={SCHEMA_LIMITS.SLIDER_INTERVAL_MAX}
                  step={1}
                  value={draftIntervalSec}
                  onChange={(e) => setDraftIntervalSec(Number(e.target.value))}
                  className="w-32 border border-[#E5DFD5] bg-[#FBF9F5] px-3 py-2 text-sm font-mono tabular-nums text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                />
                <p className="text-[11px] text-[#78716C] mt-1">
                  Allowed range: {SCHEMA_LIMITS.SLIDER_INTERVAL_MIN} to{' '}
                  {SCHEMA_LIMITS.SLIDER_INTERVAL_MAX} seconds.
                </p>
              </div>

              <button
                type="submit"
                disabled={busyAction}
                className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] disabled:opacity-60 transition-colors cursor-pointer"
              >
                Save Settings
              </button>
            </form>

            <div className="lg:col-span-7 border border-[#E5DFD5] bg-white">
              <div className="px-6 py-4 border-b border-[#E5DFD5]">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  Authorized Administrators
                </h2>
              </div>

              <ul className="divide-y divide-[#E5DFD5]">
                <li className="px-6 py-4 flex items-center justify-between gap-4 bg-[#FBF9F5]">
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">
                      {BOOTSTRAPPED_ADMIN_EMAIL}
                    </p>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      Primary owner
                    </p>
                  </div>
                </li>

                {adminMembers.map((member) => (
                  <li
                    key={member.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1917] truncate">
                        {member.displayName || member.email}
                      </p>
                      <p className="text-xs text-[#57534E] truncate">
                        {member.email} · <span className="font-mono">{member.uid}</span>
                      </p>
                    </div>

                    {member.uid !== user.uid && (
                      <div className="shrink-0">
                        {confirmRemoveAdminUid === member.uid ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRemoveAdmin(member.uid)}
                              disabled={busyAction}
                              className="px-2.5 py-1 text-xs font-medium bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveAdminUid(null)}
                              className="px-2.5 py-1 text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveAdminUid(member.uid)}
                            className="text-xs text-[#57534E] hover:text-[#DC2626] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              <form
                onSubmit={handleAddAdmin}
                className="p-6 border-t border-[#E5DFD5] bg-[#FBF9F5] space-y-4"
              >
                <h3 className="text-sm font-medium text-[#1C1917] flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#57534E]" />
                  Grant Admin Access
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase User UID"
                    maxLength={SCHEMA_LIMITS.ID_MAX}
                    className="border border-[#E5DFD5] bg-white px-3 py-2 text-xs font-mono text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <input
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Admin email address"
                    maxLength={SCHEMA_LIMITS.ADMIN_EMAIL_MAX}
                    className="border border-[#E5DFD5] bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Display name (optional)"
                    maxLength={SCHEMA_LIMITS.ADMIN_DISPLAY_NAME_MAX}
                    className="flex-1 border border-[#E5DFD5] bg-white px-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="px-4 py-2 text-xs font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Add Administrator
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

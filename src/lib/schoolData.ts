import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  isValidImageReference,
  MAX_DATA_IMAGE_LENGTH,
  normalizeGitHubInput,
} from './imageHelpers';

export const NOTICE_CATEGORIES = [
  'General',
  'Exam',
  'Holiday',
  'Admission',
  'Event',
] as const;
export type NoticeCategory = (typeof NOTICE_CATEGORIES)[number];

export const GALLERY_CATEGORIES = [
  'Campus',
  'Events',
  'Academics',
  'Sports',
] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

// Validation constants synchronized with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  SCHOOL_NAME_MAX: 80,
  SLIDER_INTERVAL_MIN: 3,
  SLIDER_INTERVAL_MAX: 30,
  TAGLINE_MAX: 160,
  EST_YEAR_MAX: 20,
  ABOUT_TEXT_MAX: 2500,
  VISION_MAX: 600,
  MISSION_MAX: 600,
  PRINCIPAL_NAME_MAX: 100,
  PRINCIPAL_TITLE_MAX: 80,
  PRINCIPAL_MESSAGE_MAX: 2000,
  ADDRESS_MAX: 200,
  PHONE_MAX: 80,
  EMAIL_MAX: 160,
  OFFICE_HOURS_MAX: 120,
  STAT_MAX: 20,
  IMAGE_URL_MAX: MAX_DATA_IMAGE_LENGTH,
  SLIDE_CAPTION_MAX: 120,
  ORDER_MIN: 0,
  ORDER_MAX: 10000,
  TEACHER_NAME_MAX: 100,
  TEACHER_ROLE_MAX: 80,
  TEACHER_CONTACT_MAX: 160,
  NOTICE_TITLE_MAX: 140,
  NOTICE_BODY_MAX: 3000,
  GALLERY_TITLE_MAX: 100,
  PROGRAM_TITLE_MAX: 100,
  PROGRAM_LEVEL_MAX: 60,
  PROGRAM_DESC_MAX: 500,
  MESSAGE_NAME_MAX: 100,
  MESSAGE_CONTACT_MAX: 160,
  MESSAGE_SUBJECT_MAX: 120,
  MESSAGE_BODY_MAX: 2000,
  ADMIN_EMAIL_MAX: 254,
  ADMIN_DISPLAY_NAME_MAX: 100,
  ID_MAX: 128,
} as const;

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SiteSettings {
  schoolName: string;
  sliderAutoplay: boolean;
  sliderIntervalSec: number;
  tagline: string;
  establishedYear: string;
  aboutText: string;
  vision: string;
  mission: string;
  principalName: string;
  principalTitle: string;
  principalMessage: string;
  principalPhotoUrl: string;
  address: string;
  phone: string;
  email: string;
  officeHours: string;
  studentsCount: string;
  facultyCount: string;
  programsCount: string;
  yearsCount: string;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
}

export interface SlideRecord {
  id: string;
  imageUrl: string;
  caption: string;
  order: number;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TeacherRecord {
  id: string;
  name: string;
  role?: string;
  contact: string;
  photoUrl: string;
  order: number;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
  date: string;
  isPinned: boolean;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface GalleryItemRecord {
  id: string;
  imageUrl: string;
  title: string;
  category: GalleryCategory;
  order: number;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProgramRecord {
  id: string;
  title: string;
  level: string;
  description: string;
  order: number;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ContactMessageRecord {
  id: string;
  senderName: string;
  senderContact: string;
  subject: string;
  body: string;
  status: 'unread' | 'read';
  createdAt?: Timestamp | null;
}

export interface AdminMemberRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAt?: Timestamp | null;
}

export const CAMPUS_IMAGE_PRESETS = [
  {
    label: 'Campus Courtyard',
    url: '/src/assets/images/slide_campus_courtyard_1798224016543.jpg',
    caption: 'Main Courtyard & North Hall',
  },
  {
    label: 'Library Reading Room',
    url: '/src/assets/images/slide_school_library_1798224016568.jpg',
    caption: 'The Timber Reading Room',
  },
  {
    label: 'Science Pavilion',
    url: '/src/assets/images/slide_science_studio_1798224016481.jpg',
    caption: 'Natural Sciences & Botanical Studio',
  },
] as const;

export const TEACHER_PHOTO_PRESETS = [
  {
    label: 'Dr. Elena Ward',
    url: '/src/assets/images/teacher_elena_ward_1798224015579.jpg',
    name: 'Dr. Elena Ward',
    role: 'Principal & Senior Faculty',
    contact: 'e.ward@school.edu · (555) 210-4401',
  },
  {
    label: 'Marcus Chen',
    url: '/src/assets/images/teacher_marcus_chen_1798224016099.jpg',
    name: 'Marcus Chen',
    role: 'Head of Mathematics & Physics',
    contact: 'm.chen@school.edu · (555) 210-4408',
  },
  {
    label: 'Priya Sharma',
    url: '/src/assets/images/teacher_priya_sharma_1798224017237.jpg',
    name: 'Priya Sharma',
    role: 'Department of Biological Sciences',
    contact: 'p.sharma@school.edu · (555) 210-4412',
  },
] as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  schoolName: 'Alderbrook Academy',
  sliderAutoplay: true,
  sliderIntervalSec: 6,
  tagline: 'Excellence in Learning, Character, and Community Service',
  establishedYear: '1988',
  aboutText:
    'We are a dedicated secondary school committed to cultivating curious minds, strong moral values, and practical readiness for higher education and civic life. Through attentive mentorship, modern laboratories, and vibrant co-curricular activities, students grow into confident lifelong learners.',
  vision:
    'To nurture disciplined, compassionate, and forward-thinking graduates prepared to contribute meaningfully to society.',
  mission:
    'To deliver rigorous, student-centered education anchored in academic excellence, integrity, and inclusive opportunity.',
  principalName: 'Dr. Elena Ward',
  principalTitle: 'Principal',
  principalMessage:
    'Welcome to our school community. Every student arrives with unique talents waiting to be discovered. Alongside our committed faculty and supportive families, we foster an environment where curiosity thrives, hard work is celebrated, and every learner feels known.',
  principalPhotoUrl: TEACHER_PHOTO_PRESETS[0].url,
  address: '142 Oakridge Campus Avenue, Valley View',
  phone: '+1 (555) 210-4400',
  email: 'info@alderbrook.edu',
  officeHours: 'Sunday – Friday, 8:00 AM – 4:00 PM',
  studentsCount: '1,200+',
  facultyCount: '65+',
  programsCount: '4',
  yearsCount: '38+',
};

export function generateSafeDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`.slice(0, SCHEMA_LIMITS.ID_MAX);
}

// --- Validation helpers ---
export function validateSlideInput(input: {
  imageUrl: string;
  caption: string;
  order: number;
}): string | null {
  const url = normalizeGitHubInput(input.imageUrl);
  if (!url) return 'Please upload a photo, enter a GitHub path, or pick a campus photo.';
  if (!isValidImageReference(url, false)) {
    return 'Enter a valid GitHub path (e.g. owner/repo/main/photo.jpg), upload a photo directly, or choose a preset.';
  }
  if (input.caption.trim().length > SCHEMA_LIMITS.SLIDE_CAPTION_MAX) {
    return `Caption must be ${SCHEMA_LIMITS.SLIDE_CAPTION_MAX} characters or fewer.`;
  }
  if (!Number.isInteger(input.order) || input.order < SCHEMA_LIMITS.ORDER_MIN || input.order > SCHEMA_LIMITS.ORDER_MAX) {
    return `Order must be a whole number between ${SCHEMA_LIMITS.ORDER_MIN} and ${SCHEMA_LIMITS.ORDER_MAX}.`;
  }
  return null;
}

export function validateTeacherInput(input: {
  name: string;
  role?: string;
  contact: string;
  photoUrl: string;
  order: number;
}): string | null {
  if (!input.name.trim()) return 'Please enter the teacher name.';
  if (input.name.trim().length > SCHEMA_LIMITS.TEACHER_NAME_MAX) {
    return `Name must be ${SCHEMA_LIMITS.TEACHER_NAME_MAX} characters or fewer.`;
  }
  if ((input.role || '').trim().length > SCHEMA_LIMITS.TEACHER_ROLE_MAX) {
    return `Designation must be ${SCHEMA_LIMITS.TEACHER_ROLE_MAX} characters or fewer.`;
  }
  if (!input.contact.trim()) return 'Please enter contact details (email or phone number).';
  if (input.contact.trim().length > SCHEMA_LIMITS.TEACHER_CONTACT_MAX) {
    return `Contact must be ${SCHEMA_LIMITS.TEACHER_CONTACT_MAX} characters or fewer.`;
  }
  if (!isValidImageReference(normalizeGitHubInput(input.photoUrl), true)) {
    return 'Enter a valid GitHub path (e.g. owner/repo/main/teacher.jpg), upload a photo directly, or leave blank.';
  }
  if (!Number.isInteger(input.order) || input.order < SCHEMA_LIMITS.ORDER_MIN || input.order > SCHEMA_LIMITS.ORDER_MAX) {
    return `Order must be a whole number between ${SCHEMA_LIMITS.ORDER_MIN} and ${SCHEMA_LIMITS.ORDER_MAX}.`;
  }
  return null;
}

export function validateNoticeInput(input: {
  title: string;
  body: string;
  category: string;
  date: string;
}): string | null {
  if (!input.title.trim()) return 'Notice title is required.';
  if (input.title.trim().length > SCHEMA_LIMITS.NOTICE_TITLE_MAX) {
    return `Title must be ${SCHEMA_LIMITS.NOTICE_TITLE_MAX} characters or fewer.`;
  }
  if (!input.body.trim()) return 'Notice details are required.';
  if (input.body.trim().length > SCHEMA_LIMITS.NOTICE_BODY_MAX) {
    return `Details must be ${SCHEMA_LIMITS.NOTICE_BODY_MAX} characters or fewer.`;
  }
  if (!NOTICE_CATEGORIES.includes(input.category as NoticeCategory)) {
    return 'Please select a valid notice category.';
  }
  if (!input.date.trim() || input.date.trim().length < 8 || input.date.trim().length > 20) {
    return 'Please select a valid notice date.';
  }
  return null;
}

export function validateGalleryInput(input: {
  imageUrl: string;
  title: string;
  category: string;
  order: number;
}): string | null {
  const url = normalizeGitHubInput(input.imageUrl);
  if (!url) return 'Please upload a photo, enter a GitHub path, or pick a preset.';
  if (!isValidImageReference(url, false)) {
    return 'Enter a valid GitHub path (without https://) or upload an image directly.';
  }
  if (input.title.trim().length > SCHEMA_LIMITS.GALLERY_TITLE_MAX) {
    return `Title must be ${SCHEMA_LIMITS.GALLERY_TITLE_MAX} characters or fewer.`;
  }
  if (!GALLERY_CATEGORIES.includes(input.category as GalleryCategory)) {
    return 'Please select a valid gallery category.';
  }
  if (!Number.isInteger(input.order) || input.order < 0 || input.order > SCHEMA_LIMITS.ORDER_MAX) {
    return 'Order must be a whole number between 0 and 10000.';
  }
  return null;
}

export function validateProgramInput(input: {
  title: string;
  level: string;
  description: string;
  order: number;
}): string | null {
  if (!input.title.trim()) return 'Program title is required.';
  if (input.title.trim().length > SCHEMA_LIMITS.PROGRAM_TITLE_MAX) {
    return `Title must be ${SCHEMA_LIMITS.PROGRAM_TITLE_MAX} characters or fewer.`;
  }
  if (!input.level.trim()) return 'Grade level / track is required.';
  if (input.level.trim().length > SCHEMA_LIMITS.PROGRAM_LEVEL_MAX) {
    return `Level must be ${SCHEMA_LIMITS.PROGRAM_LEVEL_MAX} characters or fewer.`;
  }
  if (!input.description.trim()) return 'Program description is required.';
  if (input.description.trim().length > SCHEMA_LIMITS.PROGRAM_DESC_MAX) {
    return `Description must be ${SCHEMA_LIMITS.PROGRAM_DESC_MAX} characters or fewer.`;
  }
  return null;
}

export function validateMessageInput(input: {
  senderName: string;
  senderContact: string;
  subject: string;
  body: string;
}): string | null {
  if (!input.senderName.trim()) return 'Please enter your name.';
  if (input.senderName.trim().length > SCHEMA_LIMITS.MESSAGE_NAME_MAX) return 'Name is too long.';
  if (!input.senderContact.trim()) return 'Please enter your email or phone number.';
  if (input.senderContact.trim().length > SCHEMA_LIMITS.MESSAGE_CONTACT_MAX) return 'Contact info is too long.';
  if (!input.subject.trim()) return 'Please enter a subject.';
  if (input.subject.trim().length > SCHEMA_LIMITS.MESSAGE_SUBJECT_MAX) return 'Subject is too long.';
  if (!input.body.trim()) return 'Please enter your message.';
  if (input.body.trim().length > SCHEMA_LIMITS.MESSAGE_BODY_MAX) return 'Message is too long (max 2000 characters).';
  return null;
}

export function validateSettingsInput(input: Partial<SiteSettings>): string | null {
  const name = (input.schoolName || '').trim();
  if (!name) return 'School name is required.';
  if (name.length > SCHEMA_LIMITS.SCHOOL_NAME_MAX) {
    return `School name must be ${SCHEMA_LIMITS.SCHOOL_NAME_MAX} characters or fewer.`;
  }
  const interval = Number(input.sliderIntervalSec);
  if (
    !Number.isInteger(interval) ||
    interval < SCHEMA_LIMITS.SLIDER_INTERVAL_MIN ||
    interval > SCHEMA_LIMITS.SLIDER_INTERVAL_MAX
  ) {
    return `Slide interval must be between ${SCHEMA_LIMITS.SLIDER_INTERVAL_MIN} and ${SCHEMA_LIMITS.SLIDER_INTERVAL_MAX} seconds.`;
  }
  if (
    input.principalPhotoUrl !== undefined &&
    !isValidImageReference(normalizeGitHubInput(input.principalPhotoUrl), true)
  ) {
    return 'Principal photo must be a valid uploaded image or GitHub path (without https://).';
  }
  return null;
}

export function validateAdminMemberInput(input: {
  uid: string;
  email: string;
  displayName: string;
}): string | null {
  const uid = input.uid.trim();
  const email = input.email.trim();
  if (!uid || uid.length > SCHEMA_LIMITS.ID_MAX || !VALID_ID_REGEX.test(uid)) {
    return 'Firebase User UID must contain only letters, numbers, underscores, or hyphens.';
  }
  if (!email || email.length > SCHEMA_LIMITS.ADMIN_EMAIL_MAX || !EMAIL_REGEX.test(email)) {
    return 'Please enter a valid email address.';
  }
  if (input.displayName.trim().length > SCHEMA_LIMITS.ADMIN_DISPLAY_NAME_MAX) {
    return `Display name must be ${SCHEMA_LIMITS.ADMIN_DISPLAY_NAME_MAX} characters or fewer.`;
  }
  return null;
}

// --- Auth helper ---
export async function checkIsVerifiedAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
  }
}

// --- Live subscriptions ---
function mergeSettings(raw: Record<string, unknown>): SiteSettings {
  const str = (key: string, fallback: string) =>
    typeof raw[key] === 'string' ? (raw[key] as string) : fallback;
  return {
    schoolName: str('schoolName', DEFAULT_SITE_SETTINGS.schoolName) || DEFAULT_SITE_SETTINGS.schoolName,
    sliderAutoplay: typeof raw.sliderAutoplay === 'boolean' ? raw.sliderAutoplay : DEFAULT_SITE_SETTINGS.sliderAutoplay,
    sliderIntervalSec: typeof raw.sliderIntervalSec === 'number' ? raw.sliderIntervalSec : DEFAULT_SITE_SETTINGS.sliderIntervalSec,
    tagline: str('tagline', DEFAULT_SITE_SETTINGS.tagline),
    establishedYear: str('establishedYear', DEFAULT_SITE_SETTINGS.establishedYear),
    aboutText: str('aboutText', DEFAULT_SITE_SETTINGS.aboutText),
    vision: str('vision', DEFAULT_SITE_SETTINGS.vision),
    mission: str('mission', DEFAULT_SITE_SETTINGS.mission),
    principalName: str('principalName', DEFAULT_SITE_SETTINGS.principalName),
    principalTitle: str('principalTitle', DEFAULT_SITE_SETTINGS.principalTitle),
    principalMessage: str('principalMessage', DEFAULT_SITE_SETTINGS.principalMessage),
    principalPhotoUrl: str('principalPhotoUrl', DEFAULT_SITE_SETTINGS.principalPhotoUrl),
    address: str('address', DEFAULT_SITE_SETTINGS.address),
    phone: str('phone', DEFAULT_SITE_SETTINGS.phone),
    email: str('email', DEFAULT_SITE_SETTINGS.email),
    officeHours: str('officeHours', DEFAULT_SITE_SETTINGS.officeHours),
    studentsCount: str('studentsCount', DEFAULT_SITE_SETTINGS.studentsCount),
    facultyCount: str('facultyCount', DEFAULT_SITE_SETTINGS.facultyCount),
    programsCount: str('programsCount', DEFAULT_SITE_SETTINGS.programsCount),
    yearsCount: str('yearsCount', DEFAULT_SITE_SETTINGS.yearsCount),
    updatedAt: (raw.updatedAt as Timestamp | null) ?? null,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

function wrapSnapshotError(error: unknown, op: OperationType, path: string, onError: (e: Error) => void) {
  try {
    handleFirestoreError(error, op, path);
  } catch (wrapped) {
    onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
  }
}

export function subscribePublicSettings(
  onData: (settings: SiteSettings) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => onData(snap.exists() ? mergeSettings(snap.data() as Record<string, unknown>) : DEFAULT_SITE_SETTINGS),
    (err) => wrapSnapshotError(err, OperationType.GET, 'settings/site', onError),
  );
}

export function subscribePublicSlides(
  onData: (rows: SlideRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'slides'), where('isActive', '==', true), limit(50)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SlideRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'slides', onError),
  );
}

export function subscribeAdminSlides(
  onData: (rows: SlideRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'slides'), limit(100)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SlideRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'slides', onError),
  );
}

export function subscribePublicTeachers(
  onData: (rows: TeacherRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'teachers'), where('isActive', '==', true), limit(100)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'teachers', onError),
  );
}

export function subscribeAdminTeachers(
  onData: (rows: TeacherRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'teachers'), limit(150)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'teachers', onError),
  );
}

export function subscribePublicNotices(
  onData: (rows: NoticeRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'notices'), where('isActive', '==', true), limit(60)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeRecord, 'id'>) }));
      rows.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.date.localeCompare(a.date));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'notices', onError),
  );
}

export function subscribeAdminNotices(
  onData: (rows: NoticeRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'notices'), limit(120)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NoticeRecord, 'id'>) }));
      rows.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.date.localeCompare(a.date));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'notices', onError),
  );
}

export function subscribePublicGallery(
  onData: (rows: GalleryItemRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'gallery'), where('isActive', '==', true), limit(60)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItemRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'gallery', onError),
  );
}

export function subscribeAdminGallery(
  onData: (rows: GalleryItemRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'gallery'), limit(100)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItemRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'gallery', onError),
  );
}

export function subscribePublicPrograms(
  onData: (rows: ProgramRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'programs'), where('isActive', '==', true), limit(30)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProgramRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'programs', onError),
  );
}

export function subscribeAdminPrograms(
  onData: (rows: ProgramRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'programs'), limit(50)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProgramRecord, 'id'>) }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'programs', onError),
  );
}

export function subscribeAdminMessages(
  onData: (rows: ContactMessageRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'messages'), limit(100)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessageRecord, 'id'>) }));
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'messages', onError),
  );
}

export function subscribeAdminMembers(
  onData: (rows: AdminMemberRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'admins'), limit(50)),
    (snap) => {
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminMemberRecord, 'id'>) }));
      rows.sort((a, b) => a.email.localeCompare(b.email));
      onData(rows);
    },
    (err) => wrapSnapshotError(err, OperationType.LIST, 'admins', onError),
  );
}

// --- CRUD Operations ---
export async function saveSiteSettings(input: Partial<SiteSettings>, uid: string): Promise<void> {
  const path = 'settings/site';
  const ref = doc(db, 'settings', 'site');
  const payload = {
    schoolName: (input.schoolName ?? DEFAULT_SITE_SETTINGS.schoolName).trim(),
    sliderAutoplay: Boolean(input.sliderAutoplay ?? DEFAULT_SITE_SETTINGS.sliderAutoplay),
    sliderIntervalSec: Math.round(input.sliderIntervalSec ?? DEFAULT_SITE_SETTINGS.sliderIntervalSec),
    tagline: (input.tagline ?? '').trim(),
    establishedYear: (input.establishedYear ?? '').trim(),
    aboutText: (input.aboutText ?? '').trim(),
    vision: (input.vision ?? '').trim(),
    mission: (input.mission ?? '').trim(),
    principalName: (input.principalName ?? '').trim(),
    principalTitle: (input.principalTitle ?? '').trim(),
    principalMessage: (input.principalMessage ?? '').trim(),
    principalPhotoUrl: normalizeGitHubInput(input.principalPhotoUrl ?? ''),
    address: (input.address ?? '').trim(),
    phone: (input.phone ?? '').trim(),
    email: (input.email ?? '').trim(),
    officeHours: (input.officeHours ?? '').trim(),
    studentsCount: (input.studentsCount ?? '').trim(),
    facultyCount: (input.facultyCount ?? '').trim(),
    programsCount: (input.programsCount ?? '').trim(),
    yearsCount: (input.yearsCount ?? '').trim(),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createSlide(input: { imageUrl: string; caption: string; order: number; isActive: boolean }, uid: string): Promise<string> {
  const id = generateSafeDocId('slide');
  try {
    await setDoc(doc(db, 'slides', id), {
      imageUrl: normalizeGitHubInput(input.imageUrl),
      caption: input.caption.trim(),
      order: Math.round(input.order),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `slides/${id}`);
  }
}

export async function updateSlide(id: string, input: Partial<{ imageUrl: string; caption: string; order: number; isActive: boolean }>): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.imageUrl !== undefined) updates.imageUrl = normalizeGitHubInput(input.imageUrl);
  if (input.caption !== undefined) updates.caption = input.caption.trim();
  if (input.order !== undefined) updates.order = Math.round(input.order);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'slides', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `slides/${id}`);
  }
}

export async function deleteSlide(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'slides', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `slides/${id}`);
  }
}

export async function swapOrderedDocs(collectionName: 'slides' | 'teachers' | 'gallery' | 'programs', a: { id: string; order: number }, b: { id: string; order: number }): Promise<void> {
  const batch = writeBatch(db);
  const newOrderA = b.order === a.order ? b.order + 1 : b.order;
  batch.update(doc(db, collectionName, a.id), { order: newOrderA, updatedAt: serverTimestamp() });
  batch.update(doc(db, collectionName, b.id), { order: a.order, updatedAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, collectionName);
  }
}

export async function createTeacher(input: { name: string; role?: string; contact: string; photoUrl: string; order: number; isActive: boolean }, uid: string): Promise<string> {
  const id = generateSafeDocId('teacher');
  try {
    await setDoc(doc(db, 'teachers', id), {
      name: input.name.trim(),
      role: (input.role ?? '').trim(),
      contact: input.contact.trim(),
      photoUrl: normalizeGitHubInput(input.photoUrl),
      order: Math.round(input.order),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teachers/${id}`);
  }
}

export async function updateTeacher(id: string, input: Partial<{ name: string; role: string; contact: string; photoUrl: string; order: number; isActive: boolean }>): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.role !== undefined) updates.role = input.role.trim();
  if (input.contact !== undefined) updates.contact = input.contact.trim();
  if (input.photoUrl !== undefined) updates.photoUrl = normalizeGitHubInput(input.photoUrl);
  if (input.order !== undefined) updates.order = Math.round(input.order);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'teachers', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teachers/${id}`);
  }
}

export async function deleteTeacher(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teachers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teachers/${id}`);
  }
}

export async function createNotice(input: { title: string; body: string; category: NoticeCategory; date: string; isPinned: boolean; isActive: boolean }, uid: string): Promise<string> {
  const id = generateSafeDocId('notice');
  try {
    await setDoc(doc(db, 'notices', id), {
      title: input.title.trim(),
      body: input.body.trim(),
      category: input.category,
      date: input.date.trim(),
      isPinned: Boolean(input.isPinned),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notices/${id}`);
  }
}

export async function updateNotice(id: string, input: Partial<{ title: string; body: string; category: NoticeCategory; date: string; isPinned: boolean; isActive: boolean }>): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.body !== undefined) updates.body = input.body.trim();
  if (input.category !== undefined) updates.category = input.category;
  if (input.date !== undefined) updates.date = input.date.trim();
  if (input.isPinned !== undefined) updates.isPinned = Boolean(input.isPinned);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'notices', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notices/${id}`);
  }
}

export async function deleteNotice(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notices', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notices/${id}`);
  }
}

export async function createGalleryItem(input: { imageUrl: string; title: string; category: GalleryCategory; order: number; isActive: boolean }, uid: string): Promise<string> {
  const id = generateSafeDocId('gallery');
  try {
    await setDoc(doc(db, 'gallery', id), {
      imageUrl: normalizeGitHubInput(input.imageUrl),
      title: input.title.trim(),
      category: input.category,
      order: Math.round(input.order),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `gallery/${id}`);
  }
}

export async function updateGalleryItem(id: string, input: Partial<{ imageUrl: string; title: string; category: GalleryCategory; order: number; isActive: boolean }>): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.imageUrl !== undefined) updates.imageUrl = normalizeGitHubInput(input.imageUrl);
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.category !== undefined) updates.category = input.category;
  if (input.order !== undefined) updates.order = Math.round(input.order);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'gallery', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gallery/${id}`);
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gallery', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
  }
}

export async function createProgram(input: { title: string; level: string; description: string; order: number; isActive: boolean }, uid: string): Promise<string> {
  const id = generateSafeDocId('program');
  try {
    await setDoc(doc(db, 'programs', id), {
      title: input.title.trim(),
      level: input.level.trim(),
      description: input.description.trim(),
      order: Math.round(input.order),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `programs/${id}`);
  }
}

export async function updateProgram(id: string, input: Partial<{ title: string; level: string; description: string; order: number; isActive: boolean }>): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.level !== undefined) updates.level = input.level.trim();
  if (input.description !== undefined) updates.description = input.description.trim();
  if (input.order !== undefined) updates.order = Math.round(input.order);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'programs', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `programs/${id}`);
  }
}

export async function deleteProgram(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'programs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `programs/${id}`);
  }
}

export async function submitPublicMessage(input: { senderName: string; senderContact: string; subject: string; body: string }): Promise<string> {
  const id = generateSafeDocId('msg');
  try {
    await setDoc(doc(db, 'messages', id), {
      senderName: input.senderName.trim(),
      senderContact: input.senderContact.trim(),
      subject: input.subject.trim(),
      body: input.body.trim(),
      status: 'unread',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `messages/${id}`);
  }
}

export async function setMessageStatus(id: string, status: 'unread' | 'read'): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `messages/${id}`);
  }
}

export async function deleteMessage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `messages/${id}`);
  }
}

export async function addAdminMember(input: { uid: string; email: string; displayName: string }, currentAdminUid: string): Promise<void> {
  const cleanUid = input.uid.trim();
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      addedBy: currentAdminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function removeAdminMember(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// Explicit admin-triggered full school starter data (run in 2 compact batches)
export async function seedFullSchoolStarterContent(uid: string): Promise<void> {
  const batchA = writeBatch(db);
  batchA.set(doc(db, 'settings', 'site'), {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

  CAMPUS_IMAGE_PRESETS.forEach((p, idx) => {
    batchA.set(doc(db, 'slides', `slide_starter_${idx + 1}`), {
      imageUrl: p.url,
      caption: p.caption,
      order: idx,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  TEACHER_PHOTO_PRESETS.forEach((p, idx) => {
    batchA.set(doc(db, 'teachers', `teacher_starter_${idx + 1}`), {
      name: p.name,
      role: p.role,
      contact: p.contact,
      photoUrl: p.url,
      order: idx,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  await batchA.commit();

  const today = new Date().toISOString().slice(0, 10);
  const batchB = writeBatch(db);

  const starterNotices: Array<{ title: string; body: string; category: NoticeCategory; isPinned: boolean }> = [
    {
      title: 'Admissions Open for Academic Session 2026/27',
      body: 'Applications are now open for Grades 1 through 10 and Higher Secondary (+2 Science & Management). Parents and guardians may collect forms from the main administration office during office hours or send an inquiry through the contact form below.',
      category: 'Admission',
      isPinned: true,
    },
    {
      title: 'First Terminal Examination Schedule Published',
      body: 'First terminal examinations will commence next month. Detailed subject-wise routines and hall seating charts have been distributed to class teachers and posted on the main campus notice board.',
      category: 'Exam',
      isPinned: false,
    },
    {
      title: 'Annual Science & Arts Exhibition',
      body: 'Families are warmly invited to visit our student-led science, robotics, botanical, and fine arts showcase in the Science Pavilion from 10:00 AM to 3:00 PM this Friday.',
      category: 'Event',
      isPinned: false,
    },
  ];

  starterNotices.forEach((n, idx) => {
    batchB.set(doc(db, 'notices', `notice_starter_${idx + 1}`), {
      ...n,
      date: today,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const starterPrograms = [
    {
      title: 'Primary & Basic Level',
      level: 'Grades 1 – 8',
      description: 'Strong foundations in literacy, numeracy, science inquiry, arts, and character building in a supportive environment.',
    },
    {
      title: 'Secondary Level',
      level: 'Grades 9 – 10',
      description: 'Comprehensive curriculum with laboratory practicals, guided exam preparation, leadership clubs, and athletics.',
    },
    {
      title: 'Higher Secondary (+2)',
      level: 'Grades 11 – 12 · Science & Management',
      description: 'Focused university-preparatory tracks in Science, Computer Studies, and Management mentored by senior faculty.',
    },
  ];

  starterPrograms.forEach((pr, idx) => {
    batchB.set(doc(db, 'programs', `program_starter_${idx + 1}`), {
      ...pr,
      order: idx,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const starterGallery: Array<{ url: string; title: string; category: GalleryCategory }> = [
    { url: CAMPUS_IMAGE_PRESETS[0].url, title: 'Main Courtyard & North Hall', category: 'Campus' },
    { url: CAMPUS_IMAGE_PRESETS[1].url, title: 'Timber Library Reading Room', category: 'Academics' },
    { url: CAMPUS_IMAGE_PRESETS[2].url, title: 'Natural Sciences Studio', category: 'Academics' },
  ];

  starterGallery.forEach((g, idx) => {
    batchB.set(doc(db, 'gallery', `gallery_starter_${idx + 1}`), {
      imageUrl: g.url,
      title: g.title,
      category: g.category,
      order: idx,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batchB.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedFullSchoolStarterContent');
  }
}

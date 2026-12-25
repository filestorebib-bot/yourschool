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

// Validation constants synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  SCHOOL_NAME_MIN: 1,
  SCHOOL_NAME_MAX: 80,
  SLIDER_INTERVAL_MIN: 3,
  SLIDER_INTERVAL_MAX: 30,
  IMAGE_URL_MAX: 2048,
  SLIDE_CAPTION_MAX: 120,
  ORDER_MIN: 0,
  ORDER_MAX: 10000,
  TEACHER_NAME_MIN: 1,
  TEACHER_NAME_MAX: 100,
  TEACHER_CONTACT_MIN: 1,
  TEACHER_CONTACT_MAX: 160,
  ADMIN_EMAIL_MIN: 3,
  ADMIN_EMAIL_MAX: 254,
  ADMIN_DISPLAY_NAME_MAX: 100,
  ID_MAX: 128,
} as const;

export const IMAGE_URL_REGEX =
  /^(https?:\/\/[^\s]+|\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp))$/;
export const OPTIONAL_PHOTO_URL_REGEX =
  /^(|https?:\/\/[^\s]+|\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp))$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SiteSettings {
  schoolName: string;
  sliderAutoplay: boolean;
  sliderIntervalSec: number;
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
  contact: string;
  photoUrl: string;
  order: number;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AdminMemberRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAt?: Timestamp | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  schoolName: 'Alderbrook Academy',
  sliderAutoplay: true,
  sliderIntervalSec: 6,
};

// Generated high-resolution assets located under /src/assets/images/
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
    label: 'Portrait 1 (Dr. Elena Ward)',
    url: '/src/assets/images/teacher_elena_ward_1798224015579.jpg',
    name: 'Dr. Elena Ward',
    contact: 'e.ward@alderbrook.edu · (555) 210-4401',
  },
  {
    label: 'Portrait 2 (Marcus Chen)',
    url: '/src/assets/images/teacher_marcus_chen_1798224016099.jpg',
    name: 'Marcus Chen',
    contact: 'm.chen@alderbrook.edu · (555) 210-4408',
  },
  {
    label: 'Portrait 3 (Priya Sharma)',
    url: '/src/assets/images/teacher_priya_sharma_1798224017237.jpg',
    name: 'Priya Sharma',
    contact: 'p.sharma@alderbrook.edu · (555) 210-4412',
  },
] as const;

export function generateSafeDocId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`.slice(0, SCHEMA_LIMITS.ID_MAX);
}

export function validateSlideInput(input: {
  imageUrl: string;
  caption: string;
  order: number;
}): string | null {
  const url = input.imageUrl.trim();
  const caption = input.caption.trim();
  if (!url) return 'Please provide an image URL or choose a campus photo.';
  if (url.length > SCHEMA_LIMITS.IMAGE_URL_MAX) {
    return `Image URL must be ${SCHEMA_LIMITS.IMAGE_URL_MAX} characters or fewer.`;
  }
  if (!IMAGE_URL_REGEX.test(url)) {
    return 'Image URL must start with https://, http://, or use a built-in campus photo.';
  }
  if (caption.length > SCHEMA_LIMITS.SLIDE_CAPTION_MAX) {
    return `Caption must be ${SCHEMA_LIMITS.SLIDE_CAPTION_MAX} characters or fewer.`;
  }
  if (!Number.isInteger(input.order) || input.order < SCHEMA_LIMITS.ORDER_MIN || input.order > SCHEMA_LIMITS.ORDER_MAX) {
    return `Order must be a whole number between ${SCHEMA_LIMITS.ORDER_MIN} and ${SCHEMA_LIMITS.ORDER_MAX}.`;
  }
  return null;
}

export function validateTeacherInput(input: {
  name: string;
  contact: string;
  photoUrl: string;
  order: number;
}): string | null {
  const name = input.name.trim();
  const contact = input.contact.trim();
  const photoUrl = input.photoUrl.trim();
  if (!name) return 'Please enter the teacher name.';
  if (name.length > SCHEMA_LIMITS.TEACHER_NAME_MAX) {
    return `Name must be ${SCHEMA_LIMITS.TEACHER_NAME_MAX} characters or fewer.`;
  }
  if (!contact) return 'Please enter contact details (email or phone number).';
  if (contact.length > SCHEMA_LIMITS.TEACHER_CONTACT_MAX) {
    return `Contact must be ${SCHEMA_LIMITS.TEACHER_CONTACT_MAX} characters or fewer.`;
  }
  if (photoUrl.length > SCHEMA_LIMITS.IMAGE_URL_MAX) {
    return `Photo URL must be ${SCHEMA_LIMITS.IMAGE_URL_MAX} characters or fewer.`;
  }
  if (!OPTIONAL_PHOTO_URL_REGEX.test(photoUrl)) {
    return 'Photo URL must start with https://, http://, use a preset portrait, or be left blank.';
  }
  if (!Number.isInteger(input.order) || input.order < SCHEMA_LIMITS.ORDER_MIN || input.order > SCHEMA_LIMITS.ORDER_MAX) {
    return `Order must be a whole number between ${SCHEMA_LIMITS.ORDER_MIN} and ${SCHEMA_LIMITS.ORDER_MAX}.`;
  }
  return null;
}

export function validateSettingsInput(input: {
  schoolName: string;
  sliderIntervalSec: number;
}): string | null {
  const name = input.schoolName.trim();
  if (!name) return 'School name is required.';
  if (name.length > SCHEMA_LIMITS.SCHOOL_NAME_MAX) {
    return `School name must be ${SCHEMA_LIMITS.SCHOOL_NAME_MAX} characters or fewer.`;
  }
  if (
    !Number.isInteger(input.sliderIntervalSec) ||
    input.sliderIntervalSec < SCHEMA_LIMITS.SLIDER_INTERVAL_MIN ||
    input.sliderIntervalSec > SCHEMA_LIMITS.SLIDER_INTERVAL_MAX
  ) {
    return `Slide interval must be between ${SCHEMA_LIMITS.SLIDER_INTERVAL_MIN} and ${SCHEMA_LIMITS.SLIDER_INTERVAL_MAX} seconds.`;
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
  const displayName = input.displayName.trim();
  if (!uid || uid.length > SCHEMA_LIMITS.ID_MAX || !VALID_ID_REGEX.test(uid)) {
    return 'Firebase User UID must contain only letters, numbers, underscores, or hyphens.';
  }
  if (!email || email.length > SCHEMA_LIMITS.ADMIN_EMAIL_MAX || !EMAIL_REGEX.test(email)) {
    return 'Please enter a valid email address.';
  }
  if (displayName.length > SCHEMA_LIMITS.ADMIN_DISPLAY_NAME_MAX) {
    return `Display name must be ${SCHEMA_LIMITS.ADMIN_DISPLAY_NAME_MAX} characters or fewer.`;
  }
  return null;
}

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

export function subscribePublicSettings(
  onData: (settings: SiteSettings) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'settings/site';
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        onData({
          schoolName:
            typeof data.schoolName === 'string' && data.schoolName.trim()
              ? data.schoolName
              : DEFAULT_SITE_SETTINGS.schoolName,
          sliderAutoplay:
            typeof data.sliderAutoplay === 'boolean'
              ? data.sliderAutoplay
              : DEFAULT_SITE_SETTINGS.sliderAutoplay,
          sliderIntervalSec:
            typeof data.sliderIntervalSec === 'number'
              ? data.sliderIntervalSec
              : DEFAULT_SITE_SETTINGS.sliderIntervalSec,
          updatedAt: data.updatedAt ?? null,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        });
      } else {
        onData(DEFAULT_SITE_SETTINGS);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribePublicSlides(
  onData: (slides: SlideRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'slides';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SlideRecord, 'id'>),
      }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAdminSlides(
  onData: (slides: SlideRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'slides';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SlideRecord, 'id'>),
      }));
      rows.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribePublicTeachers(
  onData: (teachers: TeacherRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'teachers';
  const q = query(collection(db, path), where('isActive', '==', true), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TeacherRecord, 'id'>),
      }));
      rows.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAdminTeachers(
  onData: (teachers: TeacherRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'teachers';
  const q = query(collection(db, path), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TeacherRecord, 'id'>),
      }));
      rows.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAdminMembers(
  onData: (admins: AdminMemberRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = 'admins';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminMemberRecord, 'id'>),
      }));
      rows.sort((a, b) => a.email.localeCompare(b.email));
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveSiteSettings(
  input: { schoolName: string; sliderAutoplay: boolean; sliderIntervalSec: number },
  uid: string,
): Promise<void> {
  const path = 'settings/site';
  const ref = doc(db, 'settings', 'site');
  const payload = {
    schoolName: input.schoolName.trim(),
    sliderAutoplay: Boolean(input.sliderAutoplay),
    sliderIntervalSec: Math.round(input.sliderIntervalSec),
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

export async function createSlide(
  input: { imageUrl: string; caption: string; order: number; isActive: boolean },
  uid: string,
): Promise<string> {
  const id = generateSafeDocId('slide');
  const path = `slides/${id}`;
  try {
    await setDoc(doc(db, 'slides', id), {
      imageUrl: input.imageUrl.trim(),
      caption: input.caption.trim(),
      order: Math.round(input.order),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSlide(
  id: string,
  input: Partial<{ imageUrl: string; caption: string; order: number; isActive: boolean }>,
): Promise<void> {
  const path = `slides/${id}`;
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.imageUrl !== undefined) updates.imageUrl = input.imageUrl.trim();
  if (input.caption !== undefined) updates.caption = input.caption.trim();
  if (input.order !== undefined) updates.order = Math.round(input.order);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'slides', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSlide(id: string): Promise<void> {
  const path = `slides/${id}`;
  try {
    await deleteDoc(doc(db, 'slides', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function swapSlideOrder(a: SlideRecord, b: SlideRecord): Promise<void> {
  const batch = writeBatch(db);
  const newOrderA = b.order === a.order ? b.order + 1 : b.order;
  const newOrderB = a.order;
  batch.update(doc(db, 'slides', a.id), { order: newOrderA, updatedAt: serverTimestamp() });
  batch.update(doc(db, 'slides', b.id), { order: newOrderB, updatedAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'slides');
  }
}

export async function createTeacher(
  input: { name: string; contact: string; photoUrl: string; order: number; isActive: boolean },
  uid: string,
): Promise<string> {
  const id = generateSafeDocId('teacher');
  const path = `teachers/${id}`;
  try {
    await setDoc(doc(db, 'teachers', id), {
      name: input.name.trim(),
      contact: input.contact.trim(),
      photoUrl: input.photoUrl.trim(),
      order: Math.round(input.order),
      isActive: Boolean(input.isActive),
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeacher(
  id: string,
  input: Partial<{ name: string; contact: string; photoUrl: string; order: number; isActive: boolean }>,
): Promise<void> {
  const path = `teachers/${id}`;
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.contact !== undefined) updates.contact = input.contact.trim();
  if (input.photoUrl !== undefined) updates.photoUrl = input.photoUrl.trim();
  if (input.order !== undefined) updates.order = Math.round(input.order);
  if (input.isActive !== undefined) updates.isActive = Boolean(input.isActive);
  try {
    await updateDoc(doc(db, 'teachers', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacher(id: string): Promise<void> {
  const path = `teachers/${id}`;
  try {
    await deleteDoc(doc(db, 'teachers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function swapTeacherOrder(a: TeacherRecord, b: TeacherRecord): Promise<void> {
  const batch = writeBatch(db);
  const newOrderA = b.order === a.order ? b.order + 1 : b.order;
  const newOrderB = a.order;
  batch.update(doc(db, 'teachers', a.id), { order: newOrderA, updatedAt: serverTimestamp() });
  batch.update(doc(db, 'teachers', b.id), { order: newOrderB, updatedAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'teachers');
  }
}

export async function addAdminMember(
  input: { uid: string; email: string; displayName: string },
  currentAdminUid: string,
): Promise<void> {
  const cleanUid = input.uid.trim();
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      addedBy: currentAdminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminMember(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Explicit admin-triggered starter seed (<= 10 docs, single batch)
export async function seedStarterContent(uid: string): Promise<void> {
  const batch = writeBatch(db);
  const settingsRef = doc(db, 'settings', 'site');
  batch.set(settingsRef, {
    schoolName: DEFAULT_SITE_SETTINGS.schoolName,
    sliderAutoplay: DEFAULT_SITE_SETTINGS.sliderAutoplay,
    sliderIntervalSec: DEFAULT_SITE_SETTINGS.sliderIntervalSec,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

  CAMPUS_IMAGE_PRESETS.forEach((preset, idx) => {
    const id = `slide_starter_${idx + 1}`;
    batch.set(doc(db, 'slides', id), {
      imageUrl: preset.url,
      caption: preset.caption,
      order: idx,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  TEACHER_PHOTO_PRESETS.forEach((preset, idx) => {
    const id = `teacher_starter_${idx + 1}`;
    batch.set(doc(db, 'teachers', id), {
      name: preset.name,
      contact: preset.contact,
      photoUrl: preset.url,
      order: idx,
      isActive: true,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedStarterContent');
  }
}

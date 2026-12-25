import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Mail,
  MailOpen,
  Pencil,
  Pin,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { PhotoInputField } from './PhotoInputField';
import { describeImageSource, resolvePhotoSrc } from '../lib/imageHelpers';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import {
  addAdminMember,
  CAMPUS_IMAGE_PRESETS,
  createGalleryItem,
  createNotice,
  createProgram,
  deleteGalleryItem,
  deleteMessage,
  deleteNotice,
  deleteProgram,
  GALLERY_CATEGORIES,
  NOTICE_CATEGORIES,
  removeAdminMember,
  saveSiteSettings,
  SCHEMA_LIMITS,
  setMessageStatus,
  swapOrderedDocs,
  TEACHER_PHOTO_PRESETS,
  updateGalleryItem,
  updateNotice,
  updateProgram,
  validateAdminMemberInput,
  validateGalleryInput,
  validateNoticeInput,
  validateProgramInput,
  validateSettingsInput,
  type AdminMemberRecord,
  type ContactMessageRecord,
  type GalleryCategory,
  type GalleryItemRecord,
  type NoticeCategory,
  type NoticeRecord,
  type ProgramRecord,
  type SiteSettings,
} from '../lib/schoolData';

interface SharedSectionProps {
  uid: string;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
  extractError: (err: unknown) => string;
}

// --- NOTICES MANAGER (Amber Theme) ---
export function NoticesManager({
  notices,
  uid,
  onError,
  onNotice,
  extractError,
}: SharedSectionProps & { notices: NoticeRecord[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('General');
  const [date, setDate] = useState(today);
  const [isPinned, setIsPinned] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setCategory('General');
    setDate(today);
    setIsPinned(false);
    setIsActive(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateNoticeInput({ title, body, category, date });
    if (err) return onError(err);
    setBusy(true);
    try {
      if (editingId) {
        await updateNotice(editingId, { title, body, category, date, isPinned, isActive });
        onNotice('Notice updated.');
      } else {
        await createNotice({ title, body, category, date, isPinned, isActive }, uid);
        onNotice('Notice published.');
      }
      reset();
    } catch (ex) {
      onError(extractError(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Notice' : 'Publish Notice'}
          </h2>
          {editingId && (
            <button type="button" onClick={reset} className="text-xs font-medium text-amber-700 hover:underline cursor-pointer">
              Cancel
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Notice Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={SCHEMA_LIMITS.NOTICE_TITLE_MAX}
            placeholder="First Terminal Exam Routine"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NoticeCategory)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            >
              {NOTICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Notice Details</label>
          <textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={SCHEMA_LIMITS.NOTICE_BODY_MAX}
            placeholder="Write the full announcement details here..."
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-700">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} className="w-4 h-4 accent-amber-600" />
            Pin to top ribbon
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 accent-amber-600" />
            Published
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {editingId ? 'Save Notice' : 'Publish Notice'}
        </button>
      </form>

      <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
          <h2 className="text-base font-semibold text-slate-900">All Notices</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{notices.length} total</span>
        </div>
        {notices.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No notices published yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notices.map((n) => (
              <li key={n.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-amber-50/30 transition-colors">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-0.5">
                    <span className="font-mono tabular-nums">{n.date}</span>
                    <span>·</span>
                    <span className="font-medium text-amber-700">{n.category}</span>
                    {n.isPinned && <span className="text-indigo-700 font-medium inline-flex items-center gap-0.5"><Pin className="w-3 h-3" /> Pinned</span>}
                    <span>·</span>
                    <span>{n.isActive ? 'Published' : 'Hidden'}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 truncate">{n.title}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => updateNotice(n.id, { isPinned: !n.isPinned }).catch((ex) => onError(extractError(ex)))} aria-label="Toggle pin" className={`p-2 rounded-md cursor-pointer ${n.isPinned ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-700'}`}>
                    <Pin className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => updateNotice(n.id, { isActive: !n.isActive }).catch((ex) => onError(extractError(ex)))} aria-label="Toggle visibility" className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer">
                    {n.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button type="button" onClick={() => { setEditingId(n.id); setTitle(n.title); setBody(n.body); setCategory(n.category); setDate(n.date); setIsPinned(n.isPinned); setIsActive(n.isActive); }} aria-label="Edit notice" className="p-2 text-slate-500 hover:text-indigo-600 cursor-pointer">
                    <Pencil className="w-4 h-4" />
                  </button>
                  {confirmDeleteId === n.id ? (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={async () => { try { await deleteNotice(n.id); setConfirmDeleteId(null); onNotice('Notice deleted.'); } catch (ex) { onError(extractError(ex)); } }} className="px-2 py-1 text-xs rounded bg-rose-600 text-white cursor-pointer">Delete</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 text-xs text-slate-600 cursor-pointer">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(n.id)} aria-label="Delete notice" className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer">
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
  );
}

// --- GALLERY MANAGER (Rose Theme) ---
export function GalleryManager({
  items,
  uid,
  onError,
  onNotice,
  extractError,
}: SharedSectionProps & { items: GalleryItemRecord[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GalleryCategory>('Campus');
  const [isActive, setIsActive] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setEditingId(null);
    setImageUrl('');
    setTitle('');
    setCategory('Campus');
    setIsActive(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = editingId !== null ? (items.find((i) => i.id === editingId)?.order ?? 0) : items.reduce((m, i) => Math.max(m, i.order), -1) + 1;
    const err = validateGalleryInput({ imageUrl, title, category, order });
    if (err) return onError(err);
    setBusy(true);
    try {
      if (editingId) {
        await updateGalleryItem(editingId, { imageUrl, title, category, isActive });
        onNotice('Gallery photo updated.');
      } else {
        await createGalleryItem({ imageUrl, title, category, order, isActive }, uid);
        onNotice('Photo added to Gallery.');
      }
      reset();
    } catch (ex) {
      onError(extractError(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Gallery Photo' : 'Add Gallery Photo'}
          </h2>
          {editingId && (
            <button type="button" onClick={reset} className="text-xs font-medium text-rose-700 hover:underline cursor-pointer">
              Cancel
            </button>
          )}
        </div>

        <PhotoInputField
          id="gallery-photo"
          label="Photo Upload or GitHub Path"
          value={imageUrl}
          onChange={setImageUrl}
          onError={onError}
          onUploaded={(kb) => onNotice(`Photo ready (~${kb} KB).`)}
          presets={CAMPUS_IMAGE_PRESETS}
          onSelectPreset={(p) => { if (!title && p.caption) setTitle(p.caption); }}
          aspectClass="aspect-[4/3]"
          maxDimension={1200}
          targetMaxChars={300000}
          disabled={busy}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title / Caption</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Science Exhibition" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as GalleryCategory)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500">
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 accent-rose-600" />
          Published in Gallery
        </label>

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-r from-rose-500 to-pink-600 text-white hover:from-rose-600 hover:to-pink-700 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {editingId ? 'Save Photo' : 'Add to Gallery'}
        </button>
      </form>

      <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
          <h2 className="text-base font-semibold text-slate-900">Gallery Photos</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{items.length} photos</span>
        </div>
        {items.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No gallery photos added yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((item, idx) => (
              <li key={item.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-rose-50/30 transition-colors">
                <div className="w-24 aspect-[4/3] rounded-md border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
                  <img src={resolvePhotoSrc(item.imageUrl)} alt={item.title || item.category} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.title || 'Untitled photo'}</p>
                  <p className="text-xs text-slate-500 truncate">
                    <span className="text-rose-700 font-medium">{item.category}</span> · {item.isActive ? 'Published' : 'Hidden'} · {describeImageSource(item.imageUrl)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" disabled={idx === 0} onClick={() => swapOrderedDocs('gallery', items[idx], items[idx - 1]).catch((ex) => onError(extractError(ex)))} aria-label="Move up" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" disabled={idx === items.length - 1} onClick={() => swapOrderedDocs('gallery', items[idx], items[idx + 1]).catch((ex) => onError(extractError(ex)))} aria-label="Move down" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                  <button type="button" onClick={() => updateGalleryItem(item.id, { isActive: !item.isActive }).catch((ex) => onError(extractError(ex)))} aria-label="Toggle visibility" className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer">{item.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}</button>
                  <button type="button" onClick={() => { setEditingId(item.id); setImageUrl(item.imageUrl); setTitle(item.title); setCategory(item.category); setIsActive(item.isActive); }} aria-label="Edit photo" className="p-2 text-slate-500 hover:text-indigo-600 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={async () => { try { await deleteGalleryItem(item.id); setConfirmDeleteId(null); onNotice('Photo deleted.'); } catch (ex) { onError(extractError(ex)); } }} className="px-2 py-1 text-xs rounded bg-rose-600 text-white cursor-pointer">Delete</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 text-xs text-slate-600 cursor-pointer">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(item.id)} aria-label="Delete photo" className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// --- ACADEMIC PROGRAMS MANAGER (Violet Theme) ---
export function ProgramsManager({
  programs,
  uid,
  onError,
  onNotice,
  extractError,
}: SharedSectionProps & { programs: ProgramRecord[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setLevel('');
    setDescription('');
    setIsActive(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = editingId !== null ? (programs.find((p) => p.id === editingId)?.order ?? 0) : programs.reduce((m, p) => Math.max(m, p.order), -1) + 1;
    const err = validateProgramInput({ title, level, description, order });
    if (err) return onError(err);
    setBusy(true);
    try {
      if (editingId) {
        await updateProgram(editingId, { title, level, description, isActive });
        onNotice('Program updated.');
      } else {
        await createProgram({ title, level, description, order, isActive }, uid);
        onNotice('Program added.');
      }
      reset();
    } catch (ex) {
      onError(extractError(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSubmit} className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{editingId ? 'Edit Program' : 'Add Academic Program'}</h2>
          {editingId && <button type="button" onClick={reset} className="text-xs font-medium text-violet-700 hover:underline cursor-pointer">Cancel</button>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Program Name</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Higher Secondary (+2)" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Grade Level / Track</label>
          <input type="text" value={level} onChange={(e) => setLevel(e.target.value)} maxLength={60} placeholder="Grades 11 – 12 · Science & Management" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Short Description</label>
          <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500" />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="w-4 h-4 accent-violet-600" />
          Published on website
        </label>
        <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:from-violet-700 hover:to-purple-700 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs cursor-pointer">
          <Plus className="w-4 h-4" />
          {editingId ? 'Save Program' : 'Add Program'}
        </button>
      </form>

      <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60">
          <h2 className="text-base font-semibold text-slate-900">Academic Programs</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{programs.length} programs</span>
        </div>
        {programs.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No academic programs added yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {programs.map((pr, idx) => (
              <li key={pr.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-violet-50/30 transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-violet-700">{pr.level} · {pr.isActive ? 'Published' : 'Hidden'}</p>
                  <p className="text-sm font-semibold text-slate-900">{pr.title}</p>
                  <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{pr.description}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" disabled={idx === 0} onClick={() => swapOrderedDocs('programs', programs[idx], programs[idx - 1]).catch((ex) => onError(extractError(ex)))} aria-label="Move up" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" disabled={idx === programs.length - 1} onClick={() => swapOrderedDocs('programs', programs[idx], programs[idx + 1]).catch((ex) => onError(extractError(ex)))} aria-label="Move down" className="p-2 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                  <button type="button" onClick={() => updateProgram(pr.id, { isActive: !pr.isActive }).catch((ex) => onError(extractError(ex)))} aria-label="Toggle visibility" className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer">{pr.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}</button>
                  <button type="button" onClick={() => { setEditingId(pr.id); setTitle(pr.title); setLevel(pr.level); setDescription(pr.description); setIsActive(pr.isActive); }} aria-label="Edit program" className="p-2 text-slate-500 hover:text-indigo-600 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                  {confirmDeleteId === pr.id ? (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={async () => { try { await deleteProgram(pr.id); setConfirmDeleteId(null); onNotice('Program deleted.'); } catch (ex) { onError(extractError(ex)); } }} className="px-2 py-1 text-xs rounded bg-rose-600 text-white cursor-pointer">Delete</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1 text-xs text-slate-600 cursor-pointer">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(pr.id)} aria-label="Delete program" className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// --- MESSAGES INBOX (Cyan Theme) ---
export function MessagesManager({
  messages,
  onError,
  onNotice,
  extractError,
}: Omit<SharedSectionProps, 'uid'> & { messages: ContactMessageRecord[] }) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visible = messages.filter((m) => filter === 'all' || m.status === filter);

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
        <h2 className="text-base font-semibold text-slate-900">Contact Inquiries</h2>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70">
          {(['all', 'unread', 'read'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${filter === f ? 'bg-white text-cyan-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="p-12 text-center text-sm text-slate-500">No inquiries in this view yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visible.map((msg) => (
            <li key={msg.id} className={`p-6 transition-colors ${msg.status === 'unread' ? 'bg-cyan-50/40' : 'hover:bg-slate-50'}`}>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
                <div>
                  <p className="text-xs font-medium text-cyan-800">
                    {msg.status === 'unread' ? 'Unread' : 'Read'} · {msg.senderName} · {msg.senderContact}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">{msg.subject}</h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMessageStatus(msg.id, msg.status === 'unread' ? 'read' : 'unread').catch((ex) => onError(extractError(ex)))}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {msg.status === 'unread' ? <MailOpen className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
                    {msg.status === 'unread' ? 'Mark Read' : 'Mark Unread'}
                  </button>
                  {confirmDeleteId === msg.id ? (
                    <div className="flex items-center gap-1 ml-1">
                      <button type="button" onClick={async () => { try { await deleteMessage(msg.id); setConfirmDeleteId(null); onNotice('Message deleted.'); } catch (ex) { onError(extractError(ex)); } }} className="px-2 py-1.5 text-xs rounded-md bg-rose-600 text-white cursor-pointer">Delete</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-1.5 text-xs text-slate-600 cursor-pointer">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(msg.id)} aria-label="Delete message" className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{msg.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// --- FULL SITE SETTINGS & ADMINS MANAGER (Gold/Indigo Theme) ---
export function SettingsAndAdminsManager({
  settings,
  adminMembers,
  uid,
  onError,
  onNotice,
  extractError,
}: SharedSectionProps & { settings: SiteSettings; adminMembers: AdminMemberRecord[] }) {
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [busy, setBusy] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateSettingsInput(draft);
    if (err) return onError(err);
    setBusy(true);
    try {
      await saveSiteSettings(draft, uid);
      onNotice('All school settings and profile details saved.');
    } catch (ex) {
      onError(extractError(ex));
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateAdminMemberInput({ uid: newAdminUid, email: newAdminEmail, displayName: newAdminName });
    if (err) return onError(err);
    setBusy(true);
    try {
      await addAdminMember({ uid: newAdminUid, email: newAdminEmail, displayName: newAdminName }, uid);
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      onNotice('Administrator added.');
    } catch (ex) {
      onError(extractError(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">School Profile, Principal & Contact Settings</h2>
            <p className="text-xs text-slate-500 mt-0.5">Changes update the live public website immediately.</p>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 text-sm font-medium rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 text-white hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Save All Settings
          </button>
        </div>

        {/* Identity & Slider */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">School Name</label>
            <input type="text" value={draft.schoolName} onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })} maxLength={80} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Established Year</label>
            <input type="text" value={draft.establishedYear} onChange={(e) => setDraft({ ...draft, establishedYear: e.target.value })} maxLength={20} placeholder="1988" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Slider Interval (sec)</label>
            <input type="number" min={3} max={30} value={draft.sliderIntervalSec} onChange={(e) => setDraft({ ...draft, sliderIntervalSec: Number(e.target.value) })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums" />
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">School Tagline / Welcome Headline</label>
            <input type="text" value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} maxLength={160} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer md:col-span-2">
            <input type="checkbox" checked={draft.sliderAutoplay} onChange={(e) => setDraft({ ...draft, sliderAutoplay: e.target.checked })} className="w-4 h-4 accent-indigo-600" />
            Automatically advance Home page slider
          </label>
        </div>

        {/* School Stats */}
        <div className="border-t border-slate-200 pt-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">School Figures (Home Page Strip)</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Students</label>
              <input type="text" value={draft.studentsCount} onChange={(e) => setDraft({ ...draft, studentsCount: e.target.value })} maxLength={20} placeholder="1,200+" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Faculty</label>
              <input type="text" value={draft.facultyCount} onChange={(e) => setDraft({ ...draft, facultyCount: e.target.value })} maxLength={20} placeholder="65+" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Programs</label>
              <input type="text" value={draft.programsCount} onChange={(e) => setDraft({ ...draft, programsCount: e.target.value })} maxLength={20} placeholder="4" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Years</label>
              <input type="text" value={draft.yearsCount} onChange={(e) => setDraft({ ...draft, yearsCount: e.target.value })} maxLength={20} placeholder="38+" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
          </div>
        </div>

        {/* Principal Message & Photo */}
        <div className="border-t border-slate-200 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <PhotoInputField
              id="principal-photo"
              label="Principal Photo (Upload or GitHub Path)"
              value={draft.principalPhotoUrl}
              onChange={(val) => setDraft({ ...draft, principalPhotoUrl: val })}
              onError={onError}
              onUploaded={(kb) => onNotice(`Principal photo ready (~${kb} KB). Click Save All Settings.`)}
              presets={TEACHER_PHOTO_PRESETS}
              aspectClass="aspect-[3/4]"
              previewObjectPosition="object-top"
              maxDimension={640}
              targetMaxChars={180000}
              disabled={busy}
            />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Principal Name</label>
                <input type="text" value={draft.principalName} onChange={(e) => setDraft({ ...draft, principalName: e.target.value })} maxLength={100} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                <input type="text" value={draft.principalTitle} onChange={(e) => setDraft({ ...draft, principalTitle: e.target.value })} maxLength={80} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Principal Message</label>
              <textarea rows={5} value={draft.principalMessage} onChange={(e) => setDraft({ ...draft, principalMessage: e.target.value })} maxLength={2000} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        {/* About, Vision, Mission */}
        <div className="border-t border-slate-200 pt-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">About Page Content</h3>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">About Us / School History</label>
            <textarea rows={4} value={draft.aboutText} onChange={(e) => setDraft({ ...draft, aboutText: e.target.value })} maxLength={2500} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vision</label>
              <textarea rows={3} value={draft.vision} onChange={(e) => setDraft({ ...draft, vision: e.target.value })} maxLength={600} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mission</label>
              <textarea rows={3} value={draft.mission} onChange={(e) => setDraft({ ...draft, mission: e.target.value })} maxLength={600} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        {/* Contact Details */}
        <div className="border-t border-slate-200 pt-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Contact Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input type="text" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} maxLength={200} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input type="text" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} maxLength={80} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input type="text" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} maxLength={160} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Office Hours</label>
              <input type="text" value={draft.officeHours} onChange={(e) => setDraft({ ...draft, officeHours: e.target.value })} maxLength={120} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>
      </form>

      {/* Authorized Administrators */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/60">
          <h2 className="text-base font-semibold text-slate-900">Authorized Administrators</h2>
        </div>
        <ul className="divide-y divide-slate-100">
          <li className="px-6 py-4 flex items-center justify-between bg-indigo-50/40">
            <div>
              <p className="text-sm font-semibold text-slate-900">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
              <p className="text-xs text-indigo-700">Primary owner</p>
            </div>
          </li>
          {adminMembers.map((m) => (
            <li key={m.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{m.displayName || m.email}</p>
                <p className="text-xs text-slate-500 truncate">{m.email} · <span className="font-mono">{m.uid}</span></p>
              </div>
              {m.uid !== uid && (
                confirmRemoveUid === m.uid ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={async () => { try { await removeAdminMember(m.uid); setConfirmRemoveUid(null); onNotice('Administrator removed.'); } catch (ex) { onError(extractError(ex)); } }} className="px-2.5 py-1 text-xs rounded bg-rose-600 text-white cursor-pointer">Remove</button>
                    <button type="button" onClick={() => setConfirmRemoveUid(null)} className="px-2.5 py-1 text-xs text-slate-600 cursor-pointer">Cancel</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmRemoveUid(m.uid)} className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer shrink-0">Remove</button>
                )
              )}
            </li>
          ))}
        </ul>

        <form onSubmit={handleAddAdmin} className="p-6 border-t border-slate-200 bg-slate-50 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-indigo-600" />
            Grant Admin Access
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" value={newAdminUid} onChange={(e) => setNewAdminUid(e.target.value)} placeholder="Firebase User UID" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono" />
            <input type="email" value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="Email address" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs" />
            <input type="text" value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} placeholder="Display name (optional)" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs" />
          </div>
          <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
            Add Administrator
          </button>
        </form>
      </div>
    </div>
  );
}

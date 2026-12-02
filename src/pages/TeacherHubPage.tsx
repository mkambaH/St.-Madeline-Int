import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch, type UserSession } from '../lib/api';
import { WEBSITE_IMAGES } from '../components/website/websiteData';
import type { HubComment, HubEvent, HubPost } from './ParentGalleryHubPage';

interface TeacherIncomingNote {
  id: number;
  user_id: number;
  parent_name: string;
  child_and_studio: string;
  tag: string;
  message: string;
  acknowledged: number;
  created_at: string;
  acknowledged_by_name: string | null;
}

interface ChecklistItem {
  id: number;
  label: string;
  done: number;
  created_at: string;
}

interface TeacherHubResponse {
  incomingNotes: TeacherIncomingNote[];
  attendanceSnapshot: {
    date: string;
    totalRoll: number;
    presentCount: number;
    classes: Array<{ id: number; name: string; age_group: string; room: string }>;
  };
  checklist: ChecklistItem[];
}

interface GalleryResponse {
  posts: HubPost[];
  events: HubEvent[];
}

const STUDIO_OPTIONS = [
  'Little Explorers',
  'Nursery Atelier',
  'Pre-K Discovery',
  'Courtyard Garden',
];

const CATEGORY_OPTIONS = [
  'Art & Nature',
  'Outdoor Play',
  'Music & Rhythm',
  'Global Inquiry',
  'Sensory Play',
];

const CAMPUS_PHOTO_PRESETS = [
  { label: 'Nursery Watercolor Atelier', value: WEBSITE_IMAGES.studioNursery },
  { label: 'Courtyard Herb Garden', value: WEBSITE_IMAGES.campusGarden },
  { label: 'Pre-K Discovery Library', value: WEBSITE_IMAGES.studioPrek },
  { label: 'Little Explorers Sensory Room', value: WEBSITE_IMAGES.studioToddlers },
  { label: 'Sunlit Main Classroom', value: WEBSITE_IMAGES.heroClassroom },
  { label: 'Text Update Only (No Photo)', value: '' },
];

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMin = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function resizeImageToJpegDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a supported image'));
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function TeacherHubPage({
  user,
  onNavigate,
}: {
  user: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [gallery, setGallery] = useState<GalleryResponse | null>(null);
  const [teacherData, setTeacherData] = useState<TeacherHubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Publish photo/moment form
  const [studio, setStudio] = useState('Nursery Atelier');
  const [category, setCategory] = useState('Art & Nature');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('All Parents');
  const [imageUrl, setImageUrl] = useState<string>(WEBSITE_IMAGES.studioNursery);
  const [publishing, setPublishing] = useState(false);
  const [publishFeedback, setPublishFeedback] = useState('');
  const [publishError, setPublishError] = useState('');

  // Teacher comment reply map
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  // Checklist input
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [gRes, tRes] = await Promise.all([
        apiFetch<GalleryResponse>('/api/hub/gallery'),
        apiFetch<TeacherHubResponse>('/api/hub/teacher'),
      ]);
      setGallery(gRes);
      setTeacherData(tRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Teacher Hub');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPublishError('');
    try {
      const dataUrl = await resizeImageToJpegDataUrl(file);
      setImageUrl(dataUrl);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Could not process uploaded photo');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPublishing(true);
    setPublishError('');
    setPublishFeedback('');
    try {
      await apiFetch<{ id: number }>('/api/hub/posts', {
        method: 'POST',
        body: JSON.stringify({
          studio,
          category,
          title: title.trim(),
          body: body.trim(),
          audience,
          image_url: imageUrl,
        }),
      });
      setTitle('');
      setBody('');
      setPublishFeedback('Classroom moment published live to the Parent Gallery.');
      await loadAll();
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Failed to publish post');
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    try {
      await apiFetch(`/api/hub/posts/${postId}`, { method: 'DELETE' });
      setGallery((prev) =>
        prev ? { ...prev, posts: prev.posts.filter((p) => p.id !== postId) } : prev
      );
    } catch {
      // ignore error
    }
  };

  const handleReplyComment = async (e: React.FormEvent, postId: number) => {
    e.preventDefault();
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    try {
      const res = await apiFetch<{ comment: HubComment }>(
        `/api/hub/posts/${postId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ body: text }),
        }
      );
      setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
      setGallery((prev) =>
        prev
          ? {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === postId ? { ...p, comments: [...p.comments, res.comment] } : p
              ),
            }
          : prev
      );
    } catch {
      // ignore error
    }
  };

  const handleAckNote = async (noteId: number) => {
    try {
      const res = await apiFetch<{ ok: boolean; acknowledged_by_name: string }>(
        `/api/hub/notes/${noteId}/ack`,
        { method: 'POST' }
      );
      setTeacherData((prev) =>
        prev
          ? {
              ...prev,
              incomingNotes: prev.incomingNotes.map((n) =>
                n.id === noteId
                  ? { ...n, acknowledged: 1, acknowledged_by_name: res.acknowledged_by_name }
                  : n
              ),
            }
          : prev
      );
    } catch {
      // ignore error
    }
  };

  const handleToggleChecklist = async (itemId: number) => {
    try {
      const res = await apiFetch<{ ok: boolean; done: number }>(
        `/api/hub/checklist/${itemId}`,
        { method: 'PATCH', body: JSON.stringify({}) }
      );
      setTeacherData((prev) =>
        prev
          ? {
              ...prev,
              checklist: prev.checklist.map((item) =>
                item.id === itemId ? { ...item, done: res.done } : item
              ),
            }
          : prev
      );
    } catch {
      // ignore error
    }
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskLabel.trim();
    if (!trimmed) return;
    setAddingTask(true);
    try {
      const res = await apiFetch<{ item: ChecklistItem }>('/api/hub/checklist', {
        method: 'POST',
        body: JSON.stringify({ label: trimmed }),
      });
      setNewTaskLabel('');
      setTeacherData((prev) =>
        prev ? { ...prev, checklist: [...prev.checklist, res.item] } : prev
      );
    } finally {
      setAddingTask(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-[#635758]">
        Loading Teacher Hub &amp; Parent Gallery controls…
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-[#E8E1DC] rounded-xl p-6 text-sm text-[#9B1621]">
        {error}
      </div>
    );
  }

  const unreadNotesCount = (teacherData?.incomingNotes || []).filter((n) => !n.acknowledged).length;
  const att = teacherData?.attendanceSnapshot;

  return (
    <div className="space-y-6">
      {/* Top Snapshot Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#FFF0EF] via-white to-[#FAF8F6] border border-[#E1BFBC]/70 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <p className="text-xs font-semibold text-[#003F52] uppercase tracking-wider">
            Educator &amp; Leadership Hub
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#261817] mt-1">
            Classroom Gallery Studio &amp; Parent Inbox
          </h2>
          <p className="text-sm text-[#59413F] mt-1 max-w-2xl">
            Publish classroom photos directly to signed-in parents, reply to family comments, and
            acknowledge incoming pickup or wellness notes.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/60 text-center">
            <div className="font-heading text-xl font-bold text-[#7A0012] tabular-nums">
              {gallery?.posts.length ?? 0}
            </div>
            <div className="text-[11px] font-medium text-[#59413F]">Gallery Moments</div>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/60 text-center">
            <div className="font-heading text-xl font-bold text-[#003F52] tabular-nums">
              {unreadNotesCount}
            </div>
            <div className="text-[11px] font-medium text-[#59413F]">Pending Notes</div>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/60 text-center">
            <div className="font-heading text-xl font-bold text-[#261817] tabular-nums">
              {att ? `${att.presentCount}/${att.totalRoll}` : '—'}
            </div>
            <div className="text-[11px] font-medium text-[#59413F]">Present Roll</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Publish Classroom Moment + Live Parent Gallery Moderation */}
        <div className="lg:col-span-7 space-y-6">
          {/* Publish Classroom Photo / Update */}
          <form
            onSubmit={handlePublish}
            className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#7A0012] shrink-0" aria-hidden="true" />
                <h3 className="font-heading text-xl font-semibold text-[#261817]">
                  Publish to Parent Gallery
                </h3>
              </div>
              <span className="text-xs font-medium text-[#003F52]">Visible to all Parents</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Studio</span>
                <select
                  value={studio}
                  onChange={(e) => setStudio(e.target.value)}
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
                >
                  {STUDIO_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Audience</span>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
                >
                  <option>All Parents</option>
                  <option>All Studios</option>
                  <option>Little Explorers Families</option>
                  <option>Nursery Atelier Families</option>
                  <option>Pre-K Discovery Families</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[#261817]">Moment Title</span>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Afternoon Clay Sculpting & Leaf Prints"
                className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[#261817]">Classroom Story</span>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share a warm story, learning discovery, or reminder for families…"
                className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Campus Photo Preset</span>
                <select
                  value={
                    CAMPUS_PHOTO_PRESETS.some((p) => p.value === imageUrl) ? imageUrl : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') setImageUrl(e.target.value);
                  }}
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
                >
                  {CAMPUS_PHOTO_PRESETS.map((p) => (
                    <option key={p.label} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                  {!CAMPUS_PHOTO_PRESETS.some((p) => p.value === imageUrl) && (
                    <option value="custom">Uploaded Photo Ready</option>
                  )}
                </select>
              </label>

              <label className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-full bg-[#FFF0EF] text-[#7A0012] border border-[#E1BFBC] hover:bg-[#FFE9E7] text-xs font-semibold cursor-pointer transition-colors">
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Upload Photo from Device</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            {imageUrl && (
              <div className="rounded-xl overflow-hidden border border-[#E1BFBC]/60 bg-[#FFF8F7]">
                <img
                  src={imageUrl}
                  alt="Preview of classroom photo"
                  className="w-full h-44 object-cover"
                />
              </div>
            )}

            {publishError && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]">
                {publishError}
              </div>
            )}
            {publishFeedback && (
              <div className="p-3 rounded-lg bg-[#E3F2F7] border border-[#8CCDE9]/60 text-xs font-medium text-[#003F52]">
                {publishFeedback}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={publishing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full bg-[#7A0012] text-white text-sm font-semibold hover:bg-[#9E1B24] disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{publishing ? 'Publishing…' : 'Publish to Parent Gallery'}</span>
              </button>
            </div>
          </form>

          {/* Published Gallery Feed with Teacher Reply & Delete */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-xl font-semibold text-[#261817]">
                Live Parent Gallery Feed ({gallery?.posts.length ?? 0})
              </h3>
              <span className="text-xs text-[#635758]">
                Parent likes and replies update live
              </span>
            </div>

            {(gallery?.posts || []).map((post) => {
              const canDelete =
                user.role === 'owner' || user.role === 'admin' || post.author_id === user.id;
              return (
                <article
                  key={post.id}
                  className="p-5 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#003F52]">
                        {post.studio} · {post.category} · {formatRelativeTime(post.created_at)}
                      </p>
                      <h4 className="font-heading text-lg font-semibold text-[#261817] mt-0.5">
                        {post.title}
                      </h4>
                      <p className="text-xs text-[#635758]">
                        By {post.author_name} · {post.audience}
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        aria-label={`Remove post ${post.title}`}
                        className="p-2 rounded-full text-[#635758] hover:text-[#9B1621] hover:bg-[#FFF0EF] transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {post.image_url ? (
                    <img
                      src={post.image_url}
                      alt={post.title}
                      className="w-full h-48 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="px-3 py-2 rounded-lg bg-[#FFF8F7] text-xs text-[#59413F] flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 opacity-60" aria-hidden="true" />
                      <span>Text-only classroom announcement</span>
                    </div>
                  )}

                  <p className="text-sm text-[#59413F] leading-relaxed">{post.body}</p>

                  <div className="flex items-center gap-4 text-xs font-semibold text-[#59413F] pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[#7A0012] tabular-nums">
                      <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                      {post.like_count} family hearts
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#003F52] tabular-nums">
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      {post.comments.length} comments
                    </span>
                  </div>

                  {post.comments.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[#E1BFBC]/40">
                      {post.comments.map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl bg-[#FFF8F7] text-xs text-[#59413F]"
                        >
                          <span className="font-semibold text-[#261817]">
                            {c.author_name} ({c.author_role}):{' '}
                          </span>
                          <span>{c.body}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleReplyComment(e, post.id)}
                    className="flex items-center gap-2 pt-2"
                  >
                    <input
                      type="text"
                      value={replyDrafts[post.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      maxLength={500}
                      placeholder="Reply to parents on this moment…"
                      className="flex-1 px-3 py-2 min-h-[38px] rounded-full border border-[#E1BFBC] bg-[#FFF8F7] text-xs text-[#261817] focus:outline-none focus:border-[#7A0012]"
                    />
                    <button
                      type="submit"
                      disabled={!(replyDrafts[post.id] || '').trim()}
                      className="px-3.5 py-2 min-h-[38px] rounded-full bg-[#003F52] text-white text-xs font-semibold hover:bg-[#002D3B] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      Reply
                    </button>
                  </form>
                </article>
              );
            })}
          </div>
        </div>

        {/* Right: Incoming Parent Notes + Daily Checklist + Attendance & Events */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Incoming Parent Notes */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-semibold text-[#261817]">
                Incoming Parent Notes
              </h3>
              <span className="text-xs font-semibold text-[#7A0012] tabular-nums">
                {unreadNotesCount} pending
              </span>
            </div>

            <div className="space-y-3">
              {(teacherData?.incomingNotes || []).map((note) => (
                <div
                  key={note.id}
                  className={`p-3.5 rounded-xl border ${
                    note.acknowledged
                      ? 'bg-[#FAF8F6] border-[#E8E1DC] opacity-85'
                      : 'bg-[#FFF8F7] border-[#E1BFBC]'
                  } space-y-2`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#261817]">
                        {note.child_and_studio}
                      </p>
                      <p className="text-[11px] text-[#635758]">
                        From {note.parent_name} · {note.tag} · {formatRelativeTime(note.created_at)}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[#59413F] leading-relaxed">“{note.message}”</p>
                  <div className="flex items-center justify-end">
                    {note.acknowledged ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#003F52]">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          Acknowledged
                          {note.acknowledged_by_name ? ` by ${note.acknowledged_by_name}` : ''}
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAckNote(note.id)}
                        className="px-3.5 py-1.5 min-h-[34px] rounded-full bg-[#7A0012] text-white text-xs font-semibold hover:bg-[#9E1B24] whitespace-nowrap"
                      >
                        Acknowledge Note
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Daily Educator Checklist */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-semibold text-[#261817]">
                Daily Educator Checklist
              </h3>
              <ClipboardList className="w-4 h-4 text-[#003F52]" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              {(teacherData?.checklist || []).map((item) => (
                <label
                  key={item.id}
                  className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#FFF8F7] hover:bg-[#FFF0EF] cursor-pointer text-sm transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() => handleToggleChecklist(item.id)}
                    className="mt-0.5 accent-[#7A0012]"
                  />
                  <span
                    className={`text-xs sm:text-sm ${
                      item.done ? 'line-through text-[#635758]' : 'text-[#261817]'
                    }`}
                  >
                    {item.label}
                  </span>
                </label>
              ))}
            </div>

            <form onSubmit={handleAddChecklist} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newTaskLabel}
                onChange={(e) => setNewTaskLabel(e.target.value)}
                maxLength={160}
                placeholder="Add classroom prep reminder…"
                className="flex-1 px-3 py-2 min-h-[38px] rounded-full border border-[#E1BFBC] bg-[#FFF8F7] text-xs text-[#261817] focus:outline-none focus:border-[#7A0012]"
              />
              <button
                type="submit"
                disabled={addingTask || !newTaskLabel.trim()}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#003F52] text-white hover:bg-[#002D3B] disabled:opacity-50 shrink-0"
                aria-label="Add checklist item"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          {/* Live Attendance Quick Jump + Community Event RSVPs */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4">
            <h3 className="font-heading text-lg font-semibold text-[#261817]">
              Today’s Attendance &amp; Event Headcount
            </h3>
            {att && (
              <div className="p-3.5 rounded-xl bg-[#FFF0EF] border border-[#E1BFBC]/60 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#7A0012]">
                    Marked Attendance ({att.date})
                  </div>
                  <div className="font-heading text-xl font-bold text-[#261817] tabular-nums">
                    {att.presentCount} of {att.totalRoll} children present
                  </div>
                </div>
                {user.permissions.includes('attendance') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/attendance')}
                    className="px-3.5 py-2 rounded-full bg-white text-[#7A0012] border border-[#E1BFBC] text-xs font-semibold hover:bg-[#FFE9E7] whitespace-nowrap shrink-0"
                  >
                    Open Register
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2">
              {(gallery?.events || []).map((ev) => (
                <div
                  key={ev.key}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#E1BFBC]/40 last:border-b-0 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#261817]">{ev.title}</div>
                    <div className="text-[#635758]">{ev.dateTime}</div>
                  </div>
                  <span className="font-semibold text-[#003F52] tabular-nums shrink-0">
                    {ev.count} families
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

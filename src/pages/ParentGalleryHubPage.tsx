import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Heart,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch, type UserSession } from '../lib/api';

export interface HubComment {
  id: number;
  post_id: number;
  user_id: number | null;
  author_name: string;
  author_role: string;
  body: string;
  created_at: string;
}

export interface HubPost {
  id: number;
  author_id: number | null;
  author_name: string;
  studio: string;
  category: string;
  title: string;
  body: string;
  image_url: string | null;
  audience: string;
  created_at: string;
  like_count: number;
  liked_by_me: boolean;
  comments: HubComment[];
}

export interface HubEvent {
  key: string;
  dateTime: string;
  title: string;
  description: string;
  baseCount: number;
  count: number;
  going: boolean;
}

export interface ParentSentNote {
  id: number;
  child_and_studio: string;
  tag: string;
  message: string;
  acknowledged: number;
  created_at: string;
  acknowledged_by_name: string | null;
}

export interface LinkedChild {
  id: number;
  first_name: string;
  last_name: string;
  admission_no: string;
  class_name: string;
  age_group: string;
  room: string;
  teacher_name: string | null;
}

interface GalleryResponse {
  posts: HubPost[];
  events: HubEvent[];
  myNotes: ParentSentNote[];
  linkedChildren: LinkedChild[];
}

const STUDIO_FILTERS = [
  'All Studios',
  'Little Explorers',
  'Nursery Atelier',
  'Pre-K Discovery',
  'Courtyard Garden',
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

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function GalleryPhoto({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#FFF0EF] text-[#7A0012] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 opacity-60 mb-1.5" aria-hidden="true" />
        <span className="text-xs font-medium text-[#59413F]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ParentGalleryHubPage({ user }: { user: UserSession }) {
  const [data, setData] = useState<GalleryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [studioFilter, setStudioFilter] = useState('All Studios');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'gallery' | 'journal'>('gallery');

  const [lightboxPostId, setLightboxPostId] = useState<number | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteChild, setNoteChild] = useState('');
  const [noteTag, setNoteTag] = useState('Early Pickup');
  const [noteMessage, setNoteMessage] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [noteFeedback, setNoteFeedback] = useState('');

  const loadGallery = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<GalleryResponse>('/api/hub/gallery');
      setData(res);
      if (res.linkedChildren.length > 0 && !noteChild) {
        const c = res.linkedChildren[0];
        setNoteChild(`${c.first_name} ${c.last_name} · ${c.class_name}`);
      } else if (!noteChild) {
        setNoteChild(`${user.name.split(' ')[0]}’s Family · Nursery Atelier`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the Parent Gallery');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGallery();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['All Categories']);
    for (const p of data?.posts || []) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [data?.posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.posts || []).filter((post) => {
      if (studioFilter !== 'All Studios' && post.studio !== studioFilter) return false;
      if (categoryFilter !== 'All Categories' && post.category !== categoryFilter) return false;
      if (
        q &&
        !post.title.toLowerCase().includes(q) &&
        !post.body.toLowerCase().includes(q) &&
        !post.author_name.toLowerCase().includes(q) &&
        !post.studio.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data?.posts, studioFilter, categoryFilter, searchQuery]);

  const photoPosts = useMemo(
    () => filteredPosts.filter((p) => Boolean(p.image_url)),
    [filteredPosts]
  );

  const activeLightboxIndex = useMemo(() => {
    if (lightboxPostId === null) return -1;
    return filteredPosts.findIndex((p) => p.id === lightboxPostId);
  }, [filteredPosts, lightboxPostId]);

  const activeLightboxPost =
    activeLightboxIndex >= 0 ? filteredPosts[activeLightboxIndex] : null;

  useEffect(() => {
    if (lightboxPostId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxPostId(null);
      } else if (e.key === 'ArrowRight' && activeLightboxIndex < filteredPosts.length - 1) {
        setLightboxPostId(filteredPosts[activeLightboxIndex + 1].id);
      } else if (e.key === 'ArrowLeft' && activeLightboxIndex > 0) {
        setLightboxPostId(filteredPosts[activeLightboxIndex - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxPostId, activeLightboxIndex, filteredPosts]);

  const handleToggleLike = async (postId: number) => {
    try {
      const res = await apiFetch<{ liked: boolean; like_count: number }>(
        `/api/hub/posts/${postId}/like`,
        { method: 'POST' }
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === postId
                  ? { ...p, liked_by_me: res.liked, like_count: res.like_count }
                  : p
              ),
            }
          : prev
      );
    } catch {
      // ignore transient error
    }
  };

  const handleAddComment = async (e: React.FormEvent, postId: number) => {
    e.preventDefault();
    const trimmed = commentInput.trim();
    if (!trimmed) return;
    setPostingComment(true);
    try {
      const res = await apiFetch<{ comment: HubComment }>(
        `/api/hub/posts/${postId}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ body: trimmed }),
        }
      );
      setCommentInput('');
      setData((prev) =>
        prev
          ? {
              ...prev,
              posts: prev.posts.map((p) =>
                p.id === postId ? { ...p, comments: [...p.comments, res.comment] } : p
              ),
            }
          : prev
      );
    } finally {
      setPostingComment(false);
    }
  };

  const handleToggleRsvp = async (eventKey: string) => {
    try {
      const res = await apiFetch<{ going: boolean; count: number }>(
        `/api/hub/events/${eventKey}/rsvp`,
        { method: 'POST' }
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              events: prev.events.map((ev) =>
                ev.key === eventKey ? { ...ev, going: res.going, count: res.count } : ev
              ),
            }
          : prev
      );
    } catch {
      // ignore transient error
    }
  };

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteChild.trim() || !noteMessage.trim()) return;
    setSendingNote(true);
    setNoteFeedback('');
    try {
      const res = await apiFetch<{ note: ParentSentNote }>('/api/hub/notes', {
        method: 'POST',
        body: JSON.stringify({
          child_and_studio: noteChild.trim(),
          tag: noteTag,
          message: noteMessage.trim(),
        }),
      });
      setData((prev) =>
        prev ? { ...prev, myNotes: [res.note, ...prev.myNotes] } : prev
      );
      setNoteMessage('');
      setNoteModalOpen(false);
      setNoteFeedback('Your note was delivered to the homeroom teachers.');
    } catch (err) {
      setNoteFeedback(err instanceof Error ? err.message : 'Unable to send note');
    } finally {
      setSendingNote(false);
    }
  };

  const handleDownloadPhoto = (post: HubPost) => {
    if (!post.image_url) return;
    const link = document.createElement('a');
    link.href = post.image_url;
    link.download = `st-madeleine-${post.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-[#635758]">
        Loading campus photo gallery and classroom moments…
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

  const totalLikes = (data?.posts || []).reduce((acc, p) => acc + p.like_count, 0);
  const totalPhotos = (data?.posts || []).filter((p) => Boolean(p.image_url)).length;

  return (
    <div className="space-y-6">
      {/* Parent Welcome & Interactive Controls Header */}
      <section className="rounded-2xl bg-gradient-to-br from-[#FFF0EF] via-white to-[#FAF8F6] border border-[#E1BFBC]/70 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#7A0012] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Authenticated Parent Gallery &amp; Hub</span>
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#261817] leading-tight">
              Welcome back, {user.name}
            </h2>
            <p className="text-sm text-[#59413F] leading-relaxed">
              Browse daily classroom photography across every studio, leave warm notes for our
              educators, RSVP for upcoming gatherings, and message your child’s homeroom team.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/60 text-center">
                <div className="font-heading text-xl font-bold text-[#7A0012] tabular-nums">
                  {totalPhotos}
                </div>
                <div className="text-[11px] font-medium text-[#59413F]">Gallery Photos</div>
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/60 text-center">
                <div className="font-heading text-xl font-bold text-[#003F52] tabular-nums">
                  {totalLikes}
                </div>
                <div className="text-[11px] font-medium text-[#59413F]">Family Hearts</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setNoteModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-full bg-[#7A0012] text-white text-sm font-semibold shadow-sm hover:bg-[#9E1B24] transition-colors whitespace-nowrap shrink-0"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Message Teacher</span>
            </button>
          </div>
        </div>

        {data?.linkedChildren && data.linkedChildren.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#E1BFBC]/50 flex flex-wrap gap-3">
            {data.linkedChildren.map((child) => (
              <div
                key={child.id}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/70 flex items-center gap-3 text-xs"
              >
                <div className="w-8 h-8 rounded-full bg-[#FFE9E7] text-[#7A0012] font-bold flex items-center justify-center shrink-0">
                  {getInitials(`${child.first_name} ${child.last_name}`)}
                </div>
                <div>
                  <div className="font-semibold text-[#261817]">
                    {child.first_name} {child.last_name} · {child.class_name}
                  </div>
                  <div className="text-[#59413F]">
                    {child.room}
                    {child.teacher_name ? ` · Homeroom: ${child.teacher_name}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {noteFeedback && (
        <div className="px-4 py-3 rounded-xl bg-[#E3F2F7] border border-[#8CCDE9]/60 text-[#003F52] text-sm font-medium flex items-center justify-between gap-3">
          <span>{noteFeedback}</span>
          <button
            type="button"
            onClick={() => setNoteFeedback('')}
            className="text-xs font-semibold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Interactive Gallery Toolbar: View Mode + Studio Tabs + Search + Category */}
      <section className="bg-white border border-[#E1BFBC]/70 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* View Mode Toggle */}
          <div
            role="tablist"
            aria-label="Gallery view layout"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FFF0EF] border border-[#E1BFBC]/60 w-fit"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'gallery'}
              onClick={() => setViewMode('gallery')}
              className={`px-4 py-2 min-h-[38px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'gallery'
                  ? 'bg-[#7A0012] text-white shadow-sm'
                  : 'text-[#59413F] hover:text-[#261817]'
              }`}
            >
              Photo Gallery ({photoPosts.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'journal'}
              onClick={() => setViewMode('journal')}
              className={`px-4 py-2 min-h-[38px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'journal'
                  ? 'bg-[#7A0012] text-white shadow-sm'
                  : 'text-[#59413F] hover:text-[#261817]'
              }`}
            >
              All Stories ({filteredPosts.length})
            </button>
          </div>

          {/* Search & Category Select */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1 md:justify-end">
            <label className="relative flex-1 sm:flex-initial sm:w-64">
              <Search
                className="w-4 h-4 text-[#59413F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search moments, teachers…"
                aria-label="Search gallery moments"
                className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-full border border-[#E1BFBC] bg-[#FFF8F7] text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
              />
            </label>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by activity category"
              className="px-3.5 py-2 min-h-[40px] rounded-full border border-[#E1BFBC] bg-[#FFF8F7] text-xs sm:text-sm font-medium text-[#261817] focus:outline-none focus:border-[#7A0012]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Studio Filter Strip */}
        <div
          role="tablist"
          aria-label="Filter gallery by studio"
          className="flex flex-wrap items-center gap-2 pt-1"
        >
          {STUDIO_FILTERS.map((studio) => {
            const active = studioFilter === studio;
            return (
              <button
                key={studio}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStudioFilter(studio)}
                className={`px-3.5 py-2 min-h-[38px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#003F52] text-white shadow-sm'
                    : 'bg-[#FFF0EF] text-[#59413F] hover:bg-[#FFE9E7] hover:text-[#261817]'
                }`}
              >
                {studio}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content Grid: Interactive Gallery + Family Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Photo Gallery or Story Feed */}
        <div className="lg:col-span-8">
          {filteredPosts.length === 0 ? (
            <div className="bg-white border border-[#E1BFBC]/60 rounded-2xl p-8 text-center">
              <p className="font-heading text-lg font-semibold text-[#261817]">
                No classroom moments match those filters
              </p>
              <p className="text-sm text-[#59413F] mt-1">
                Try switching back to All Studios or clearing your search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStudioFilter('All Studios');
                  setCategoryFilter('All Categories');
                  setSearchQuery('');
                }}
                className="mt-4 px-4 py-2 rounded-full bg-[#FFF0EF] text-[#7A0012] text-xs font-semibold hover:bg-[#FFE9E7]"
              >
                Reset Filters
              </button>
            </div>
          ) : viewMode === 'gallery' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {(photoPosts.length > 0 ? photoPosts : filteredPosts).map((post) => (
                <article
                  key={post.id}
                  className="group rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {post.image_url && (
                      <button
                        type="button"
                        onClick={() => setLightboxPostId(post.id)}
                        className="block w-full text-left overflow-hidden relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A0012]"
                        aria-label={`Open photo: ${post.title}`}
                      >
                        <GalleryPhoto
                          src={post.image_url}
                          alt={post.title}
                          className="w-full h-56 object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                        <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-medium backdrop-blur-[2px]">
                          Open Lightbox
                        </span>
                      </button>
                    )}

                    <div className="p-4 sm:p-5 space-y-2">
                      <p className="text-xs font-semibold text-[#003F52] tracking-wide">
                        {post.studio} · {post.category} · {formatRelativeTime(post.created_at)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setLightboxPostId(post.id)}
                        className="text-left block w-full"
                      >
                        <h3 className="font-heading text-lg font-semibold text-[#261817] group-hover:text-[#7A0012] transition-colors">
                          {post.title}
                        </h3>
                      </button>
                      <p className="text-sm text-[#59413F] leading-relaxed line-clamp-3">
                        {post.body}
                      </p>
                    </div>
                  </div>

                  <footer className="px-4 sm:px-5 py-3 border-t border-[#E1BFBC]/40 bg-[#FFF8F7]/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-[#FFE9E7] text-[#7A0012] text-[11px] font-bold flex items-center justify-center shrink-0">
                        {getInitials(post.author_name)}
                      </div>
                      <span className="text-xs font-medium text-[#261817] truncate">
                        {post.author_name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(post.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          post.liked_by_me
                            ? 'bg-[#7A0012] text-white'
                            : 'bg-[#FFF0EF] text-[#7A0012] hover:bg-[#FFE9E7]'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${post.liked_by_me ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span className="tabular-nums">{post.like_count}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLightboxPostId(post.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-full bg-white border border-[#E1BFBC] text-xs font-semibold text-[#261817] hover:bg-[#FFF0EF] transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="tabular-nums">{post.comments.length}</span>
                      </button>
                    </div>
                  </footer>
                </article>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4"
                >
                  <header className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#FFE9E7] text-[#7A0012] text-xs font-bold flex items-center justify-center shrink-0">
                        {getInitials(post.author_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#261817]">{post.author_name}</p>
                        <p className="text-xs text-[#003F52] truncate">
                          {post.studio} · {post.category} · {formatRelativeTime(post.created_at)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#59413F] shrink-0">
                      {post.audience}
                    </span>
                  </header>

                  <h3 className="font-heading text-xl font-semibold text-[#261817]">{post.title}</h3>

                  {post.image_url && (
                    <button
                      type="button"
                      onClick={() => setLightboxPostId(post.id)}
                      className="block w-full overflow-hidden rounded-xl"
                    >
                      <GalleryPhoto
                        src={post.image_url}
                        alt={post.title}
                        className="w-full h-64 sm:h-72 object-cover hover:scale-[1.02] transition-transform duration-200"
                      />
                    </button>
                  )}

                  <p className="text-sm text-[#59413F] leading-relaxed">{post.body}</p>

                  <footer className="pt-3 border-t border-[#E1BFBC]/40 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(post.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          post.liked_by_me
                            ? 'bg-[#7A0012] text-white'
                            : 'bg-[#FFF0EF] text-[#7A0012] hover:bg-[#FFE9E7]'
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${post.liked_by_me ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span className="tabular-nums">Thank You ({post.like_count})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLightboxPostId(post.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-full bg-white border border-[#E1BFBC] text-xs font-semibold text-[#261817] hover:bg-[#FFF0EF] whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="tabular-nums">Comments ({post.comments.length})</span>
                      </button>
                    </div>
                  </footer>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Right: Family Calendar RSVPs + My Sent Teacher Notes */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Family Calendar RSVPs */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-semibold text-[#261817]">
                Family Gatherings &amp; RSVPs
              </h3>
              <Calendar className="w-4 h-4 text-[#7A0012] shrink-0" aria-hidden="true" />
            </div>

            <div className="space-y-3">
              {(data?.events || []).map((ev) => (
                <div
                  key={ev.key}
                  className="p-3.5 rounded-xl bg-[#FFF8F7] border border-[#E1BFBC]/50 space-y-2"
                >
                  <div className="text-[11px] font-semibold text-[#003F52] tabular-nums">
                    {ev.dateTime}
                  </div>
                  <div className="text-sm font-semibold text-[#261817]">{ev.title}</div>
                  <p className="text-xs text-[#59413F] leading-relaxed">{ev.description}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-[#59413F] tabular-nums">
                      {ev.count} families going
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleRsvp(ev.key)}
                      className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        ev.going
                          ? 'bg-[#003F52] text-white'
                          : 'bg-[#7A0012] text-white hover:bg-[#9E1B24]'
                      }`}
                    >
                      {ev.going ? 'Going ✓' : 'RSVP Now'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sent Notes to Homeroom Teachers */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/70 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-semibold text-[#261817]">
                Notes to Homeroom
              </h3>
              <button
                type="button"
                onClick={() => setNoteModalOpen(true)}
                className="text-xs font-semibold text-[#7A0012] hover:underline whitespace-nowrap shrink-0"
              >
                + New Note
              </button>
            </div>

            {(data?.myNotes || []).length === 0 ? (
              <p className="text-xs text-[#59413F] leading-relaxed">
                Send a quick pickup change, allergy reminder, or thank-you note to your child’s
                homeroom teacher.
              </p>
            ) : (
              <div className="space-y-3">
                {(data?.myNotes || []).map((note) => (
                  <div
                    key={note.id}
                    className="p-3.5 rounded-xl bg-[#FFF8F7] border border-[#E1BFBC]/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#261817] truncate">
                        {note.tag}
                      </span>
                      {note.acknowledged ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#003F52] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Seen{note.acknowledged_by_name ? ` by ${note.acknowledged_by_name}` : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A0012] shrink-0">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>Sent</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#59413F] leading-relaxed">“{note.message}”</p>
                    <p className="text-[11px] text-[#635758]">{note.child_and_studio}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Interactive Photo Lightbox Modal with Prev/Next Carousel + Comments */}
      {activeLightboxPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={() => setLightboxPostId(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-lightbox-title"
            className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white text-[#261817] shadow-2xl border border-[#E1BFBC]/60 grid grid-cols-1 lg:grid-cols-12"
          >
            {/* Left Image Stage */}
            <div className="lg:col-span-7 bg-[#1F1819] relative flex items-center justify-center min-h-[260px] sm:min-h-[380px]">
              {activeLightboxPost.image_url ? (
                <GalleryPhoto
                  src={activeLightboxPost.image_url}
                  alt={activeLightboxPost.title}
                  className="w-full h-full max-h-[65vh] object-cover"
                />
              ) : (
                <div className="p-8 text-center text-[#FFEDEB]">
                  <p className="font-heading text-xl font-semibold">{activeLightboxPost.title}</p>
                  <p className="text-sm opacity-80 mt-2">{activeLightboxPost.studio}</p>
                </div>
              )}

              {activeLightboxIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxPostId(filteredPosts[activeLightboxIndex - 1].id)}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-[#261817] shadow-md flex items-center justify-center hover:bg-white transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              )}

              {activeLightboxIndex < filteredPosts.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxPostId(filteredPosts[activeLightboxIndex + 1].id)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-[#261817] shadow-md flex items-center justify-center hover:bg-white transition-colors"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Right Story & Interactive Comments Thread */}
            <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#003F52]">
                      {activeLightboxPost.studio} · {activeLightboxPost.category}
                    </p>
                    <h2
                      id="gallery-lightbox-title"
                      className="font-heading text-xl font-semibold text-[#261817] mt-0.5"
                    >
                      {activeLightboxPost.title}
                    </h2>
                    <p className="text-xs text-[#635758] mt-0.5">
                      Shared by {activeLightboxPost.author_name} ·{' '}
                      {formatRelativeTime(activeLightboxPost.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxPostId(null)}
                    aria-label="Close lightbox"
                    className="w-9 h-9 rounded-full bg-[#FFF0EF] flex items-center justify-center text-[#261817] hover:bg-[#FFE9E7] shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-sm text-[#59413F] leading-relaxed">{activeLightboxPost.body}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(activeLightboxPost.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeLightboxPost.liked_by_me
                        ? 'bg-[#7A0012] text-white'
                        : 'bg-[#FFF0EF] text-[#7A0012] hover:bg-[#FFE9E7]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        activeLightboxPost.liked_by_me ? 'fill-current' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">
                      Thank You ({activeLightboxPost.like_count})
                    </span>
                  </button>

                  {activeLightboxPost.image_url && (
                    <button
                      type="button"
                      onClick={() => handleDownloadPhoto(activeLightboxPost)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-full bg-white border border-[#E1BFBC] text-xs font-semibold text-[#261817] hover:bg-[#FFF0EF] whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Save Photo</span>
                    </button>
                  )}
                </div>

                {/* Parent & Teacher Comments */}
                <div className="pt-3 border-t border-[#E1BFBC]/50 space-y-3">
                  <h3 className="text-xs font-semibold text-[#261817] uppercase tracking-wide">
                    Family Comments ({activeLightboxPost.comments.length})
                  </h3>

                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                    {activeLightboxPost.comments.length === 0 ? (
                      <p className="text-xs text-[#635758]">
                        Be the first family to leave a warm note on this moment.
                      </p>
                    ) : (
                      activeLightboxPost.comments.map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl bg-[#FFF8F7] border border-[#E1BFBC]/40 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span className="font-semibold text-[#261817]">
                              {c.author_name}{' '}
                              <span className="font-normal text-[#003F52]">· {c.author_role}</span>
                            </span>
                            <span className="text-[11px] text-[#635758] tabular-nums">
                              {formatRelativeTime(c.created_at)}
                            </span>
                          </div>
                          <p className="text-[#59413F] leading-relaxed">{c.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <form
                onSubmit={(e) => handleAddComment(e, activeLightboxPost.id)}
                className="flex items-center gap-2 pt-2 border-t border-[#E1BFBC]/40"
              >
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  maxLength={500}
                  placeholder="Write a warm comment…"
                  aria-label="Write a comment on this photo"
                  className="flex-1 px-3.5 py-2 min-h-[40px] rounded-full border border-[#E1BFBC] bg-[#FFF8F7] text-xs sm:text-sm text-[#261817] focus:outline-none focus:border-[#7A0012]"
                />
                <button
                  type="submit"
                  disabled={postingComment || !commentInput.trim()}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#7A0012] text-white hover:bg-[#9E1B24] disabled:opacity-50 shrink-0"
                  aria-label="Post comment"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Message Homeroom Teacher Modal */}
      {noteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setNoteModalOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="parent-note-modal-title"
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white text-[#261817] p-6 sm:p-7 shadow-xl border border-[#E1BFBC]/60"
          >
            <header className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2
                  id="parent-note-modal-title"
                  className="font-heading text-2xl font-semibold text-[#261817]"
                >
                  Message Homeroom Teacher
                </h2>
                <p className="text-sm text-[#59413F] mt-1">
                  Send pickup updates, morning wellness notes, or questions directly to teachers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                aria-label="Close message dialog"
                className="w-9 h-9 rounded-full bg-[#FFF0EF] flex items-center justify-center text-[#261817] hover:bg-[#FFE9E7] shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </header>

            <form onSubmit={handleSendNote} className="space-y-4">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Child &amp; Studio</span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={noteChild}
                  onChange={(e) => setNoteChild(e.target.value)}
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] text-[#261817] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Note Category</span>
                <select
                  value={noteTag}
                  onChange={(e) => setNoteTag(e.target.value)}
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] text-[#261817] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                >
                  <option>Early Pickup</option>
                  <option>Garden Gear</option>
                  <option>Wellness &amp; Diet</option>
                  <option>Thank-You Note</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Message</span>
                <textarea
                  rows={3}
                  required
                  maxLength={600}
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                  placeholder="Share pickup instructions, lunch preferences, or a note for your teacher…"
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] text-[#261817] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setNoteModalOpen(false)}
                  className="px-4 py-2.5 min-h-[42px] rounded-full bg-[#FFF0EF] text-[#261817] text-sm font-semibold hover:bg-[#FFE9E7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingNote}
                  className="px-5 py-2.5 min-h-[42px] rounded-full bg-[#7A0012] text-white text-sm font-semibold hover:bg-[#9E1B24] disabled:opacity-50"
                >
                  {sendingNote ? 'Sending…' : 'Send to Teachers'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

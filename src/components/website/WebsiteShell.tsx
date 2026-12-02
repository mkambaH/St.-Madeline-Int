import React, { useEffect, useState } from 'react';
import {
  Calendar,
  LogIn,
  LayoutDashboard,
  Menu,
  X,
  ArrowRight,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react';
import { WEBSITE_IMAGES, type GalleryMoment } from './websiteData';
import type { UserSession } from '../../lib/api';

export type PublicRoute = '/' | '/site' | '/classrooms' | '/tour';

interface WebsiteShellProps {
  currentPath: string;
  user: UserSession | null;
  onNavigate: (path: string) => void;
  onOpenTourModal: () => void;
  children: React.ReactNode;
}

export function SiteImage({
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
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FFF0EF] to-[#FCE2E0] text-[#7A0012] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 opacity-70 mb-1.5" aria-hidden="true" />
        <span className="text-xs font-medium text-[#59413F] max-w-[20ch]">{alt}</span>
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

export function SiteCrest({ size = 44 }: { size?: number }) {
  const [src, setSrc] = useState<string>(WEBSITE_IMAGES.crest);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-md bg-[#7A0012] text-white flex items-center justify-center font-display font-bold text-sm shrink-0 shadow-sm"
        aria-label="St. Madeleine International Crest"
      >
        SM
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="St. Madeleine International Crest"
      referrerPolicy="no-referrer"
      onError={() => {
        if (src === WEBSITE_IMAGES.crest) {
          setSrc(WEBSITE_IMAGES.crestFallback);
        } else {
          setFailed(true);
        }
      }}
      style={{ width: size, height: size }}
      className="rounded-md object-cover shadow-sm shrink-0 border border-[#E1BFBC]/60"
    />
  );
}

export function EducatorAvatar({
  initials,
  tone = 'primary',
  size = 'sm',
}: {
  initials: string;
  tone?: 'primary' | 'tertiary';
  size?: 'sm' | 'lg';
}) {
  const palette =
    tone === 'primary'
      ? 'bg-[#FFE9E7] text-[#7A0012] border-[#E1BFBC]'
      : 'bg-[#E3F2F7] text-[#003F52] border-[#8CCDE9]/60';
  const dims = size === 'lg' ? 'w-24 h-24 sm:w-28 sm:h-28 text-2xl' : 'w-10 h-10 text-xs';

  return (
    <div
      className={`${dims} ${palette} rounded-full border-2 flex items-center justify-center font-display font-bold shrink-0 select-none`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

export function WebsiteShell({
  currentPath,
  user,
  onNavigate,
  onOpenTourModal,
  children,
}: WebsiteShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isHome = currentPath === '/' || currentPath === '/site';
  const isClassrooms = currentPath === '/classrooms';
  const isTour = currentPath === '/tour';

  const homePath = user ? '/site' : '/';
  const portalTarget = user ? (user.role === 'parent' ? '/' : '/') : '/login';
  const portalLabel = user ? (user.role === 'parent' ? 'Parent Hub' : 'Staff Portal') : 'Portal Login';

  const go = (path: string) => {
    setDrawerOpen(false);
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems: Array<{ label: string; shortLabel: string; path: string; active: boolean }> = [
    { label: 'Home', shortLabel: 'Home', path: homePath, active: isHome },
    { label: 'Classrooms & Programs', shortLabel: 'Classrooms', path: '/classrooms', active: isClassrooms },
    { label: 'Book Tour', shortLabel: 'Book Tour', path: '/tour', active: isTour },
  ];

  return (
    <div className="site-shell min-h-screen flex flex-col">
      {/* Sticky Header Shell (Web & Mobile) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E1BFBC]/60">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-2.5 md:py-3 flex items-center justify-between gap-4 lg:gap-8">
          {/* Brand Zone: single clean wordmark lockup */}
          <button
            type="button"
            onClick={() => go(homePath)}
            className="flex items-center gap-2.5 text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A0012] shrink-0"
          >
            <SiteCrest size={40} />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#261817] whitespace-nowrap">
              St. Madeleine
            </span>
          </button>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary website navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                aria-current={item.active ? 'page' : undefined}
                className={`py-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 border-b-2 ${
                  item.active
                    ? 'text-[#7A0012] border-[#7A0012] font-semibold'
                    : 'text-[#59413F] border-transparent hover:text-[#261817] hover:border-[#E1BFBC]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Action Zone: Staff Login + Book Tour (Web) / Compact Login + Menu (Mobile) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => go(portalTarget)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 md:px-4 py-2 min-h-[40px] rounded-full bg-[#FFF0EF] text-[#7A0012] border border-[#E1BFBC] hover:bg-[#FFE9E7] transition-colors duration-150 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A0012]"
            >
              {user ? (
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{portalLabel}</span>
            </button>

            <button
              type="button"
              onClick={onOpenTourModal}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-4 md:px-5 py-2 min-h-[40px] rounded-full bg-[#7A0012] text-white shadow-sm hover:bg-[#9E1B24] transition-colors duration-150 text-sm font-semibold whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A0012] focus-visible:ring-offset-2"
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Book Tour</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#FFF0EF] text-[#261817] hover:bg-[#FFE9E7] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Page Content */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Shared Footer Shell */}
      <footer className="bg-[#3C2D2C] text-[#FFEDEB] py-8 md:py-10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <SiteCrest size={48} />
            <div>
              <p className="font-display text-lg font-semibold text-white">
                St. Madeleine International Preschool
              </p>
              <p className="text-sm text-[#FFEDEB]/80 mt-0.5">
                Dar es Salaam, Tanzania · Nurturing curious minds, kind hearts, and joyful beginnings.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-semibold">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className="text-[#FFEDEB]/90 hover:text-white hover:underline underline-offset-4 whitespace-nowrap"
              >
                {item.shortLabel}
              </button>
            ))}
            <button
              type="button"
              onClick={() => go(portalTarget)}
              className="inline-flex items-center gap-1.5 text-[#FFB3AF] hover:text-white hover:underline underline-offset-4 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{portalLabel}</span>
            </button>
            <a
              href="https://www.instagram.com/st.madeleineinternational/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#FFEDEB]/80 hover:text-white hover:underline underline-offset-4 whitespace-nowrap"
            >
              <span>Instagram</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            className="relative z-10 w-72 max-w-[85vw] bg-white text-[#261817] min-h-screen p-5 flex flex-col justify-between shadow-xl border-r border-[#E1BFBC]/60"
          >
            <div>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#E1BFBC]/50">
                <div className="flex items-center gap-2.5">
                  <SiteCrest size={34} />
                  <span className="font-display text-lg font-bold text-[#261817]">Menu</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-10 h-10 rounded-full bg-[#FFF0EF] flex items-center justify-center text-[#261817] hover:bg-[#FFE9E7]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="flex flex-col gap-2">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => go(item.path)}
                    className={`w-full text-left px-4 py-3 min-h-[44px] rounded-full text-sm font-semibold transition-colors ${
                      item.active
                        ? 'bg-[#7A0012] text-white'
                        : 'text-[#261817] hover:bg-[#FFE9E7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="pt-5 border-t border-[#E1BFBC]/50 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenTourModal();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-full bg-[#7A0012] text-white text-sm font-semibold"
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>Quick Morning Visit</span>
              </button>
              <button
                type="button"
                onClick={() => go(portalTarget)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-full bg-[#FFF0EF] text-[#7A0012] border border-[#E1BFBC] text-sm font-semibold"
              >
                {user ? (
                  <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {user
                    ? user.role === 'parent'
                      ? 'Open Parent Hub'
                      : 'Open Staff Portal'
                    : 'Parent & Staff Login'}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export function QuickTourModal({
  open,
  onClose,
  onGoToFullPlanner,
}: {
  open: boolean;
  onClose: () => void;
  onGoToFullPlanner: () => void;
}) {
  const [parentName, setParentName] = useState('');
  const [email, setEmail] = useState('');
  const [ageGroup, setAgeGroup] = useState('Toddlers (18m – 2.5y)');
  const [confirmed, setConfirmed] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmed(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/55 backdrop-blur-[1px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-tour-title"
        className="relative z-10 w-full max-w-lg rounded-2xl bg-white text-[#261817] p-6 sm:p-8 shadow-xl border border-[#E1BFBC]/60"
      >
        <header className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="quick-tour-title" className="font-display text-2xl font-bold text-[#261817]">
              Book a Morning Campus Tour
            </h2>
            <p className="text-sm text-[#59413F] mt-1">
              Visit our sunlit classrooms and meet our homeroom educators.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 rounded-full bg-[#FFF0EF] flex items-center justify-center text-[#261817] hover:bg-[#FFE9E7] shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#261817]">Parent / Guardian Name</span>
            <input
              type="text"
              required
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="Elena Santos"
              className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] text-[#261817] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#261817]">Email Address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="elena@familymail.com"
              className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] text-[#261817] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#261817]">Child’s Age Group</span>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] text-[#261817] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
            >
              <option>Toddlers (18m – 2.5y)</option>
              <option>Nursery (2.5y – 3.5y)</option>
              <option>Pre-K Discovery (3.5y – 5y)</option>
            </select>
          </label>

          {confirmed && (
            <div className="p-3.5 rounded-lg bg-[#FFE9E7] border border-[#E1BFBC] text-[#7A0012] text-sm">
              Your morning tour request is confirmed for <strong>{ageGroup}</strong>! Ms. Camille
              will greet {parentName || 'your family'} at the courtyard gate.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToFullPlanner();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#003F52] hover:underline"
            >
              <span>Choose specific date &amp; time</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 min-h-[42px] rounded-full bg-[#FFF0EF] text-[#261817] text-sm font-semibold hover:bg-[#FFE9E7]"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 min-h-[42px] rounded-full bg-[#7A0012] text-white text-sm font-semibold hover:bg-[#9E1B24]"
              >
                Confirm Visit
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PhotoLightboxModal({
  moment,
  onClose,
}: {
  moment: GalleryMoment | null;
  onClose: () => void;
}) {
  if (!moment) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[1px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-modal-title"
        className="relative z-10 w-full max-w-xl rounded-2xl bg-white text-[#261817] p-5 sm:p-6 shadow-xl border border-[#E1BFBC]/60"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 id="photo-modal-title" className="font-display text-2xl font-semibold text-[#261817]">
              {moment.modalTitle}
            </h2>
            <p className="font-spline text-xs text-[#003F52] mt-0.5">{moment.modalMeta}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo"
            className="w-10 h-10 rounded-full bg-[#FFF0EF] flex items-center justify-center text-[#261817] hover:bg-[#FFE9E7] shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <SiteImage
          src={moment.img}
          alt={moment.alt}
          className="w-full h-64 sm:h-72 object-cover rounded-xl"
        />
        <p className="text-sm text-[#59413F] mt-4 leading-relaxed">{moment.caption}</p>
      </div>
    </div>
  );
}

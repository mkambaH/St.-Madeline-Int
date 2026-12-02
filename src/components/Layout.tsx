import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  BookOpen,
  FileSpreadsheet,
  FileText,
  Receipt,
  MessageSquare,
  ShieldCheck,
  Bus,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Globe,
  GraduationCap,
  Images,
} from 'lucide-react';
import type { ActiveTerm, Permission, UserSession } from '../lib/api';

interface NavItem {
  path: string;
  label: string;
  permission: Permission;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'My Children & Progress', permission: 'parent_hub', icon: GraduationCap },
  { path: '/hub', label: 'Parent Gallery & Hub', permission: 'parent_hub', icon: Images },
  { path: '/', label: 'Dashboard', permission: 'dashboard', icon: LayoutDashboard },
  { path: '/hub', label: 'Class Hub & Gallery', permission: 'teacher_hub', icon: Images },
  { path: '/students', label: 'Children', permission: 'students.read', icon: Users },
  { path: '/attendance', label: 'Attendance', permission: 'attendance', icon: ClipboardCheck },
  { path: '/assessments', label: 'Assessments', permission: 'assessments', icon: FileSpreadsheet },
  { path: '/homework', label: 'Homework', permission: 'homework', icon: BookOpen },
  { path: '/reports', label: 'Monthly Reports', permission: 'reports', icon: FileText },
  { path: '/fees', label: 'Fees & Receipts', permission: 'fees', icon: Receipt },
  { path: '/notifications', label: 'Parent Outbox', permission: 'notifications', icon: MessageSquare },
  { path: '/transport', label: 'Transport', permission: 'transport', icon: Bus },
  { path: '/users', label: 'Staff & Access', permission: 'users', icon: ShieldCheck },
];

interface LayoutProps {
  user: UserSession;
  activeTerm: ActiveTerm | null;
  currentPath: string;
  pageTitle: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const SCHOOL_LOGO_URL =
  '/assets/aistudio/829003702_18178289719427729_4785137553781067230_n_ca24ebe1.jpg';

export function SchoolCrest({
  size = 40,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-md bg-[#9B1621] border border-white/25 text-white flex items-center justify-center font-heading font-bold text-sm shrink-0 ${className}`}
        aria-label="St. Madeleine International crest"
      >
        MI
      </div>
    );
  }

  return (
    <img
      src={SCHOOL_LOGO_URL}
      alt="St. Madeleine International crest"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      style={{ width: size, height: size }}
      className={`rounded-md object-cover shrink-0 border border-white/20 ${className}`}
    />
  );
}

export function AppLayout({
  user,
  activeTerm,
  currentPath,
  pageTitle,
  onNavigate,
  onLogout,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => user.permissions.includes(item.permission));

  const isActive = (itemPath: string) => {
    if (itemPath === '/') return currentPath === '/';
    return currentPath === itemPath || currentPath.startsWith(`${itemPath}/`);
  };

  const handleNavClick = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex bg-[#FAF8F6] text-[#1F1819]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Fixed dark institutional oxblood sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-[256px] bg-[#4A0D14] text-[#FBF7F7] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="px-4 py-4 border-b border-[#691821] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('/')}
              className="flex items-center gap-3 text-left min-w-0 group"
            >
              <SchoolCrest size={40} />
              <div className="min-w-0">
                <span className="font-heading text-[15px] font-semibold tracking-tight text-white block leading-snug group-hover:underline underline-offset-2">
                  St. Madeleine International
                </span>
                <p className="text-[11px] text-[#E5C9CC] mt-0.5 truncate">Dar es Salaam</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 text-[#E5C9CC] hover:text-white shrink-0"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="px-3 py-4 space-y-0.5" aria-label="Primary navigation">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNavClick(item.path)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left whitespace-nowrap ${
                    active
                      ? 'bg-[#8C1620] text-white'
                      : 'text-[#F2DCDF] hover:bg-[#5E121B] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="px-5 py-4 border-t border-[#691821] text-xs text-[#E5C9CC]">
          <div className="font-medium text-white truncate">{user.name}</div>
          <div className="mt-0.5">{user.roleLabel}</div>
          {activeTerm && (
            <div className="mt-2 pt-2 border-t border-[#691821] text-[#E5C9CC]">
              {activeTerm.name} · {activeTerm.year}
            </div>
          )}
          <div className="mt-2.5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => handleNavClick('/site')}
              className="inline-flex items-center gap-1.5 text-[11px] text-[#F2DCDF] hover:text-white underline-offset-2 hover:underline text-left"
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span>Public Website</span>
            </button>
            <a
              href="https://www.instagram.com/st.madeleineinternational/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] text-[#F2DCDF] hover:text-white underline-offset-2 hover:underline"
            >
              <span>@st.madeleineinternational</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 lg:pl-[256px] print:pl-0 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-[#FAF8F6]/95 border-b border-[#E8E1DC] px-5 lg:px-8 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#1F1819] hover:bg-[#F3ECE9] rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-heading text-xl font-semibold text-[#1F1819] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-sm">
            <span className="hidden sm:inline text-[#635758] whitespace-nowrap">
              {user.name} · {user.roleLabel}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F1819] bg-white border border-[#DDD3CC] rounded-md hover:bg-[#F3ECE9] transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 lg:px-8 py-6 print:p-0 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function ForbiddenView({
  message,
  onBack,
}: {
  message?: string;
  onBack: () => void;
}) {
  return (
    <div className="max-w-lg mx-auto mt-12 bg-white border border-[#E8E1DC] rounded-lg p-8">
      <div className="text-xs font-mono text-[#9B1621] font-medium">HTTP 403 · Access Restricted</div>
      <h2 className="font-heading text-2xl font-semibold text-[#1F1819] mt-2">
        Permission required for this section
      </h2>
      <p className="text-sm text-[#635758] mt-3 leading-relaxed">
        {message ||
          'Your account role does not include access to this module or class record. Contact the School Owner or Administrator if your access needs updating.'}
      </p>
      <div className="mt-6">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019] transition-colors"
        >
          Return Home
        </button>
      </div>
    </div>
  );
}

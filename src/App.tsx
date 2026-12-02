import React, { useEffect, useState } from 'react';
import { apiFetch, setMemoryToken, type ActiveTerm, type UserSession } from './lib/api';
import { AppLayout, ForbiddenView } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StudentDetailPage, StudentNewPage, StudentsDirectoryPage } from './pages/StudentsPages';
import { AttendancePage } from './pages/AttendancePage';
import {
  AssessmentNewPage,
  AssessmentScoreEntryPage,
  AssessmentsListPage,
} from './pages/AssessmentsPages';
import { HomeworkDetailPage, HomeworkListPage, HomeworkNewPage } from './pages/HomeworkPages';
import { ReportCardPage, ReportsListPage } from './pages/ReportsPages';
import { FeesLedgerPage, InvoiceDetailPage, ReceiptDetailPage } from './pages/FeesPages';
import { NotificationsPage } from './pages/NotificationsPage';
import { UsersPage } from './pages/UsersPage';
import { TransportPage } from './pages/TransportPage';
import { WebsiteShell, QuickTourModal } from './components/website/WebsiteShell';
import { PublicHomePage } from './pages/website/PublicHomePage';
import { PublicClassroomsPage } from './pages/website/PublicClassroomsPage';
import { PublicTourPage } from './pages/website/PublicTourPage';
import { ParentGalleryHubPage } from './pages/ParentGalleryHubPage';
import { ParentChildrenPage } from './pages/ParentChildrenPage';
import { TeacherHubPage } from './pages/TeacherHubPage';

const PUBLIC_PATHS = new Set(['/site', '/classrooms', '/tour']);

function getPageTitle(path: string, user: UserSession | null): string {
  if (user?.role === 'parent') {
    if (path === '/hub') return 'Parent Gallery & Hub';
    if (path === '/') return 'My Children & Progress';
  }
  if (path === '/') return 'School Overview';
  if (path === '/hub') return 'Class Hub & Gallery';
  if (path === '/students/new') return 'Enrol Child';
  if (path.startsWith('/students/')) return 'Child Profile';
  if (path === '/students') return 'Children Directory';
  if (path === '/attendance') return 'Daily Attendance Register';
  if (path === '/assessments/new') return 'New Assessment';
  if (path.startsWith('/assessments/')) return 'Assessment Scores';
  if (path === '/assessments') return 'Assessments & Grading';
  if (path === '/homework/new') return 'Set Homework';
  if (path.startsWith('/homework/')) return 'Homework Completion';
  if (path === '/homework') return 'Homework';
  if (path.startsWith('/reports/')) return 'Monthly Progress Report';
  if (path === '/reports') return 'Monthly Reports';
  if (path.startsWith('/fees/receipt/')) return 'Official Fee Receipt';
  if (path.startsWith('/fees/invoice/')) return 'Fee Invoice & Payment';
  if (path === '/fees') return 'Fees & Receipts';
  if (path === '/notifications') return 'Parent SMS Outbox';
  if (path === '/users') return 'Staff & Teacher Assignments';
  if (path === '/transport') return 'Transport Manifest';
  return 'St. Madeleine International';
}

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [activeTerm, setActiveTerm] = useState<ActiveTerm | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tourModalOpen, setTourModalOpen] = useState(false);
  const [locationPath, setLocationPath] = useState(
    () => window.location.pathname + window.location.search
  );

  const pathOnly = locationPath.split('?')[0] || '/';

  const navigate = (to: string) => {
    window.history.pushState({}, '', to);
    setLocationPath(to);
  };

  useEffect(() => {
    const onPop = () => {
      setLocationPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    apiFetch<{ user: UserSession; activeTerm: ActiveTerm | null }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setActiveTerm(res.activeTerm);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setMemoryToken(null);
    setUser(null);
    navigate('/');
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FFF8F7] flex items-center justify-center text-sm text-[#59413F]">
        Loading St. Madeleine International…
      </div>
    );
  }

  // Public Website Layer (shown at / when logged out, and at /site, /classrooms, /tour anytime)
  const isPublicRoute = PUBLIC_PATHS.has(pathOnly) || (!user && pathOnly === '/');
  if (isPublicRoute) {
    return (
      <>
        <WebsiteShell
          currentPath={pathOnly}
          user={user}
          onNavigate={navigate}
          onOpenTourModal={() => setTourModalOpen(true)}
        >
          {(pathOnly === '/' || pathOnly === '/site') && (
            <PublicHomePage
              isSignedIn={Boolean(user)}
              isParent={user?.role === 'parent'}
              onNavigate={navigate}
              onOpenTourModal={() => setTourModalOpen(true)}
            />
          )}
          {pathOnly === '/classrooms' && (
            <PublicClassroomsPage onOpenTourModal={() => setTourModalOpen(true)} />
          )}
          {pathOnly === '/tour' && <PublicTourPage />}
        </WebsiteShell>
        <QuickTourModal
          open={tourModalOpen}
          onClose={() => setTourModalOpen(false)}
          onGoToFullPlanner={() => navigate('/tour')}
        />
      </>
    );
  }

  if (!user || pathOnly === '/login') {
    if (user && pathOnly === '/login') {
      const isParent = user.role === 'parent';
      return (
        <AppLayout
          user={user}
          activeTerm={activeTerm}
          currentPath="/"
          pageTitle={isParent ? 'My Children & Progress' : 'School Overview'}
          onNavigate={navigate}
          onLogout={handleLogout}
        >
          {isParent ? (
            <ParentChildrenPage user={user} onNavigate={navigate} />
          ) : (
            <DashboardPage user={user} onNavigate={navigate} />
          )}
        </AppLayout>
      );
    }

    return (
      <LoginPage
        onBackToWebsite={() => navigate('/')}
        onSuccess={(u, term) => {
          setUser(u);
          setActiveTerm(term);
          navigate(pathOnly === '/login' ? '/' : locationPath);
        }}
      />
    );
  }

  const renderContent = () => {
    if (pathOnly === '/') {
      if (user.role === 'parent' || (!user.permissions.includes('dashboard') && user.permissions.includes('parent_hub'))) {
        return <ParentChildrenPage user={user} onNavigate={navigate} />;
      }
      if (!user.permissions.includes('dashboard')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <DashboardPage user={user} onNavigate={navigate} />;
    }
    if (pathOnly === '/hub') {
      if (user.permissions.includes('parent_hub')) {
        return <ParentGalleryHubPage user={user} />;
      }
      if (user.permissions.includes('teacher_hub')) {
        return <TeacherHubPage user={user} onNavigate={navigate} />;
      }
      return <ForbiddenView onBack={() => navigate('/')} />;
    }
    if (pathOnly === '/students') {
      if (!user.permissions.includes('students.read')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <StudentsDirectoryPage user={user} onNavigate={navigate} />;
    }
    if (pathOnly === '/students/new') {
      if (!user.permissions.includes('students.write')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <StudentNewPage onNavigate={navigate} />;
    }
    if (/^\/students\/\d+$/.test(pathOnly)) {
      if (!user.permissions.includes('students.read')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      const id = Number(pathOnly.split('/')[2]);
      return <StudentDetailPage studentId={id} user={user} onNavigate={navigate} />;
    }
    if (pathOnly === '/attendance') {
      if (!user.permissions.includes('attendance')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <AttendancePage onNavigate={navigate} />;
    }
    if (pathOnly === '/assessments') {
      if (!user.permissions.includes('assessments')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <AssessmentsListPage onNavigate={navigate} />;
    }
    if (pathOnly === '/assessments/new') {
      if (!user.permissions.includes('assessments')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <AssessmentNewPage onNavigate={navigate} />;
    }
    if (/^\/assessments\/\d+$/.test(pathOnly)) {
      if (!user.permissions.includes('assessments')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      const id = Number(pathOnly.split('/')[2]);
      return <AssessmentScoreEntryPage assessmentId={id} onNavigate={navigate} />;
    }
    if (pathOnly === '/homework') {
      if (!user.permissions.includes('homework')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <HomeworkListPage onNavigate={navigate} />;
    }
    if (pathOnly === '/homework/new') {
      if (!user.permissions.includes('homework')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <HomeworkNewPage onNavigate={navigate} />;
    }
    if (/^\/homework\/\d+$/.test(pathOnly)) {
      if (!user.permissions.includes('homework')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      const id = Number(pathOnly.split('/')[2]);
      return <HomeworkDetailPage homeworkId={id} onNavigate={navigate} />;
    }
    if (pathOnly === '/reports') {
      if (!user.permissions.includes('reports')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <ReportsListPage onNavigate={navigate} />;
    }
    if (/^\/reports\/\d+$/.test(pathOnly)) {
      if (!user.permissions.includes('reports')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      const id = Number(pathOnly.split('/')[2]);
      return <ReportCardPage reportId={id} onNavigate={navigate} />;
    }
    if (pathOnly === '/fees') {
      if (!user.permissions.includes('fees')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <FeesLedgerPage onNavigate={navigate} />;
    }
    if (/^\/fees\/receipt\/\d+$/.test(pathOnly)) {
      if (!user.permissions.includes('fees')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      const id = Number(pathOnly.split('/')[3]);
      return <ReceiptDetailPage receiptId={id} onNavigate={navigate} />;
    }
    if (/^\/fees\/invoice\/\d+$/.test(pathOnly)) {
      if (!user.permissions.includes('fees')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      const id = Number(pathOnly.split('/')[3]);
      return <InvoiceDetailPage invoiceId={id} onNavigate={navigate} />;
    }
    if (pathOnly === '/notifications') {
      if (!user.permissions.includes('notifications')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <NotificationsPage onNavigate={navigate} />;
    }
    if (pathOnly === '/users') {
      if (!user.permissions.includes('users')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <UsersPage currentUser={user} onNavigate={navigate} />;
    }
    if (pathOnly === '/transport') {
      if (!user.permissions.includes('transport')) {
        return <ForbiddenView onBack={() => navigate('/')} />;
      }
      return <TransportPage user={user} onNavigate={navigate} />;
    }

    return (
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-6">
        <h2 className="font-heading text-xl font-semibold">Page not found</h2>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-4 px-4 py-2 bg-[#9B1621] text-white text-sm rounded-md hover:bg-[#781019]"
        >
          Go to Dashboard
        </button>
      </div>
    );
  };

  return (
    <AppLayout
      user={user}
      activeTerm={activeTerm}
      currentPath={pathOnly}
      pageTitle={getPageTitle(pathOnly, user)}
      onNavigate={navigate}
      onLogout={handleLogout}
    >
      {renderContent()}
    </AppLayout>
  );
}

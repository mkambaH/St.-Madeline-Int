import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Images,
  MessageSquare,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, downloadPdf, type UserSession } from '../lib/api';
import { getBandColorClass, getStatusColorClass } from '../lib/format';
import {
  MonthlyReportDocument,
  type FullMonthlyReport,
} from '../components/MonthlyReportTemplate';

interface LearningAreaItem {
  subject: string;
  count: number;
  avgPct: number | null;
  bandCode: string | null;
  bandLabel: string | null;
}

interface ScoreItem {
  assessment_id: number;
  name: string;
  subject: string;
  max_score: number;
  assessed_on: string;
  score: number;
  comment: string;
  pct: number;
  band: { code: string; label: string; tone: string };
}

interface HomeworkItem {
  id: number;
  subject: string;
  title: string;
  instructions: string;
  assigned_on: string;
  due_on: string;
  teacher_name: string | null;
  status: string;
  note: string;
}

type MonthlyReportItem = FullMonthlyReport & {
  bandInfo?: { code: string; label: string; tone?: string };
};

interface ChildBundle {
  student: {
    id: number;
    admission_no: string;
    first_name: string;
    last_name: string;
    dob: string;
    gender: string;
    class_id: number;
    enrolled_on: string;
    notes: string;
    relation: string;
    class_name: string;
    age_group: string;
    room: string;
    teacher_name: string | null;
    teacher_phone: string | null;
  };
  attendance: {
    attendancePct: number | null;
    totalMarkedDays: number;
    presentCount: number;
    lateCount: number;
    sickCount: number;
    absentCount: number;
    recentAttendance: Array<{ date: string; status: string; note: string }>;
  };
  assessments: {
    overallAvg: number | null;
    overallBand: { code: string; label: string; tone: string } | null;
    learningAreas: LearningAreaItem[];
    recentScores: ScoreItem[];
  };
  homework: {
    totalDue: number;
    doneCount: number;
    items: HomeworkItem[];
  };
  reports: MonthlyReportItem[];
}

interface ParentChildrenResponse {
  childCount: number;
  children: ChildBundle[];
}

interface ParentReportModalData {
  report: MonthlyReportItem;
  areas: Array<{
    subject: string;
    assessmentCount: number;
    avgPct: number | null;
    bandCode: string;
    bandLabel: string;
  }>;
}

type ChildTab = 'overview' | 'attendance' | 'assessments' | 'homework' | 'reports';

export function ParentChildrenPage({
  user,
  onNavigate,
}: {
  user: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<ParentChildrenResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ChildTab>('overview');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [pdfError, setPdfError] = useState('');
  const [reportModal, setReportModal] = useState<ParentReportModalData | null>(null);

  useEffect(() => {
    setLoading(true);
    setError('');
    apiFetch<ParentChildrenResponse>('/api/parent/children')
      .then((res) => {
        setData(res);
        if (res.children.length > 0) {
          setSelectedStudentId(res.children[0].student.id);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load your children records');
      })
      .finally(() => setLoading(false));
  }, []);

  const openReportDetail = async (reportId: number) => {
    setPdfError('');
    try {
      const res = await apiFetch<ParentReportModalData>(`/api/parent/reports/${reportId}`);
      setReportModal(res);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Unable to open monthly report');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 bg-white border border-[#E8E1DC] rounded-xl animate-pulse" />
        <div className="h-64 bg-white border border-[#E8E1DC] rounded-xl animate-pulse" />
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

  const children = data?.children || [];
  const childCount = data?.childCount ?? 0;
  const activeBundle =
    children.find((c) => c.student.id === selectedStudentId) || children[0] || null;

  return (
    <div className="space-y-6">
      {/* Top Family Summary Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#FFF0EF] via-white to-[#FAF8F6] border border-[#E1BFBC]/70 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#7A0012] uppercase tracking-wider">
            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Private Family Portal · {user.name}</span>
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#261817]">
            My Registered {childCount === 1 ? 'Child' : 'Children'}
          </h2>
          <p className="text-sm text-[#59413F] max-w-2xl">
            Private academic, attendance, homework, and monthly progress records visible only to
            your registered parent account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-xl bg-white border border-[#E1BFBC]/70 text-center min-w-[120px]">
            <div className="font-heading text-2xl font-bold text-[#7A0012] tabular-nums">
              {childCount}
            </div>
            <div className="text-[11px] font-medium text-[#59413F]">
              {childCount === 1 ? 'Enrolled Child' : 'Enrolled Children'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/hub')}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-full bg-[#7A0012] text-white text-sm font-semibold shadow-sm hover:bg-[#9E1B24] transition-colors whitespace-nowrap shrink-0"
          >
            <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Parent Gallery &amp; Hub</span>
          </button>
        </div>
      </section>

      {childCount === 0 || !activeBundle ? (
        <div className="bg-white border border-[#E8E1DC] rounded-2xl p-8 text-center space-y-3">
          <GraduationCap className="w-9 h-9 text-[#9B1621] mx-auto opacity-75" aria-hidden="true" />
          <h3 className="font-heading text-xl font-semibold text-[#1F1819]">
            No children linked to this account yet
          </h3>
          <p className="text-sm text-[#635758] max-w-md mx-auto leading-relaxed">
            Contact the St. Madeleine school office to tie your enrolled child’s admission record to{' '}
            <span className="font-mono">{user.email}</span>. You can still browse shared classroom
            moments in the Parent Gallery &amp; Hub.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/hub')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7A0012] text-white text-sm font-semibold hover:bg-[#9E1B24]"
          >
            <Images className="w-4 h-4" aria-hidden="true" />
            <span>Open Parent Gallery &amp; Hub</span>
          </button>
        </div>
      ) : (
        <>
          {/* Enrolled Children Switcher Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {children.map((bundle) => {
              const st = bundle.student;
              const isSelected = st.id === activeBundle.student.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStudentId(st.id)}
                  className={`text-left p-4 sm:p-5 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-white border-[#7A0012] ring-2 ring-[#7A0012]/15 shadow-sm'
                      : 'bg-white/80 border-[#E8E1DC] hover:border-[#E1BFBC] hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-[#635758]">
                        {st.admission_no} · {st.relation}
                      </div>
                      <div className="font-heading text-lg font-semibold text-[#1F1819] mt-0.5">
                        {st.first_name} {st.last_name}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#7A0012] text-white'
                          : 'bg-[#FFF0EF] text-[#7A0012]'
                      }`}
                    >
                      {st.class_name}
                    </span>
                  </div>

                  <div className="text-xs text-[#59413F] mt-2">
                    {st.room} ({st.age_group})
                    {st.teacher_name ? ` · Teacher: ${st.teacher_name}` : ''}
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-3.5 pt-3 border-t border-[#F3ECE9] text-xs">
                    <div>
                      <div className="text-[11px] text-[#635758]">Attendance</div>
                      <div className="font-mono font-semibold tabular-nums text-[#1F1819]">
                        {bundle.attendance.attendancePct !== null
                          ? `${bundle.attendance.attendancePct.toFixed(0)}%`
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#635758]">Assessment</div>
                      <div
                        className={`font-mono font-semibold tabular-nums ${getBandColorClass(
                          bundle.assessments.overallBand?.code
                        )}`}
                      >
                        {bundle.assessments.overallAvg !== null
                          ? `${bundle.assessments.overallAvg.toFixed(0)}%`
                          : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#635758]">Homework</div>
                      <div className="font-mono font-semibold tabular-nums text-[#1F1819]">
                        {bundle.homework.doneCount}/{bundle.homework.totalDue}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </section>

          {/* Selected Child Private Header & Sub-Navigation Tabs */}
          <section className="bg-white border border-[#E8E1DC] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-5 sm:p-6 border-b border-[#F3ECE9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#635758]">
                  {activeBundle.student.admission_no} · {activeBundle.student.class_name} ·{' '}
                  {activeBundle.student.room}
                </div>
                <h3 className="font-heading text-2xl font-semibold text-[#1F1819] mt-0.5">
                  {activeBundle.student.first_name} {activeBundle.student.last_name}
                </h3>
                <p className="text-xs text-[#635758] mt-1">
                  DOB {activeBundle.student.dob} · {activeBundle.student.gender} · Enrolled{' '}
                  {activeBundle.student.enrolled_on}
                  {activeBundle.student.teacher_name
                    ? ` · Class Teacher: ${activeBundle.student.teacher_name}`
                    : ''}
                </p>
                {activeBundle.student.notes && (
                  <div className="mt-2.5 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded px-3 py-1.5 inline-block">
                    Medical / Allergy Note: {activeBundle.student.notes}
                  </div>
                )}
              </div>
            </div>

            {/* Child Detail Tabs */}
            <div
              role="tablist"
              aria-label="Child progress sections"
              className="px-4 sm:px-6 py-3 bg-[#FAF8F6] border-b border-[#E8E1DC] flex flex-wrap gap-2"
            >
              {(
                [
                  { id: 'overview', label: 'Overview', icon: GraduationCap },
                  {
                    id: 'attendance',
                    label: `Attendance (${activeBundle.attendance.totalMarkedDays})`,
                    icon: CalendarCheck,
                  },
                  {
                    id: 'assessments',
                    label: `Assessments (${activeBundle.assessments.recentScores.length})`,
                    icon: Award,
                  },
                  {
                    id: 'homework',
                    label: `Homework (${activeBundle.homework.items.length})`,
                    icon: BookOpen,
                  },
                  {
                    id: 'reports',
                    label: `Monthly Reports (${activeBundle.reports.length})`,
                    icon: FileText,
                  },
                ] as Array<{
                  id: ChildTab;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#7A0012] text-white shadow-sm'
                        : 'bg-white text-[#59413F] border border-[#E8E1DC] hover:bg-[#FFF0EF]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {pdfError && (
              <div className="px-6 py-3 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-medium text-[#B91C1C]">
                {pdfError}
              </div>
            )}

            <div className="p-5 sm:p-6">
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#E8E1DC]">
                      <div className="text-xs text-[#635758]">Attendance Rate</div>
                      <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#1F1819]">
                        {activeBundle.attendance.attendancePct !== null
                          ? `${activeBundle.attendance.attendancePct.toFixed(1)}%`
                          : '—'}
                      </div>
                      <div className="text-xs text-[#635758] mt-1">
                        {activeBundle.attendance.presentCount} present ·{' '}
                        {activeBundle.attendance.lateCount} late ·{' '}
                        {activeBundle.attendance.absentCount + activeBundle.attendance.sickCount}{' '}
                        away
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#E8E1DC]">
                      <div className="text-xs text-[#635758]">Assessment Average</div>
                      <div
                        className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${getBandColorClass(
                          activeBundle.assessments.overallBand?.code
                        )}`}
                      >
                        {activeBundle.assessments.overallAvg !== null
                          ? `${activeBundle.assessments.overallAvg.toFixed(1)}%`
                          : '—'}
                      </div>
                      <div className="text-xs text-[#635758] mt-1">
                        {activeBundle.assessments.overallBand
                          ? `${activeBundle.assessments.overallBand.code} · ${activeBundle.assessments.overallBand.label}`
                          : 'No assessments recorded'}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#E8E1DC]">
                      <div className="text-xs text-[#635758]">Homework Completed</div>
                      <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#1F1819]">
                        {activeBundle.homework.doneCount} / {activeBundle.homework.totalDue}
                      </div>
                      <div className="text-xs text-[#635758] mt-1">Tasks due up to today</div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#E8E1DC]">
                      <div className="text-xs text-[#635758]">Latest Monthly Report</div>
                      {activeBundle.reports[0] ? (
                        <>
                          <div className="text-lg font-heading font-semibold text-[#1F1819] mt-1">
                            {activeBundle.reports[0].monthLabel}
                          </div>
                          <div className="mt-1">
                            {activeBundle.reports[0].parent_feedback_submitted_at ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                <span>Feedback Submitted</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#92400E]">
                                <MessageSquare className="w-3 h-3" aria-hidden="true" />
                                <span>Parent Feedback Needed</span>
                              </span>
                            )}
                          </div>
                          <div className="mt-1.5 flex items-center gap-3 text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() => openReportDetail(activeBundle.reports[0].id)}
                              className="text-[#9B1621] hover:underline"
                            >
                              {activeBundle.reports[0].parent_feedback_submitted_at
                                ? 'View Report'
                                : 'Read & Give Feedback'}
                            </button>
                            <button
                              type="button"
                              disabled={downloadingId === activeBundle.reports[0].id}
                              onClick={() => {
                                const r = activeBundle.reports[0];
                                setDownloadingId(r.id);
                                downloadPdf(
                                  `/api/parent/reports/${r.id}.pdf`,
                                  `report-${activeBundle.student.admission_no}-${r.year}-${String(r.month).padStart(2, '0')}.pdf`
                                )
                                  .catch((err) =>
                                    setPdfError(
                                      err instanceof Error ? err.message : 'Unable to download PDF'
                                    )
                                  )
                                  .finally(() => setDownloadingId(null));
                              }}
                              className="text-[#003F52] hover:underline disabled:opacity-50"
                            >
                              {downloadingId === activeBundle.reports[0].id ? 'Preparing…' : 'PDF'}
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-sm text-[#635758] mt-1">No report shared yet</div>
                      )}
                    </div>
                  </div>

                  {/* Learning Areas Snapshot */}
                  <div className="border border-[#E8E1DC] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 bg-[#FBF9F7] border-b border-[#E8E1DC] flex items-center justify-between">
                      <h4 className="font-heading text-base font-semibold text-[#1F1819]">
                        Developmental Learning Areas
                      </h4>
                      <button
                        type="button"
                        onClick={() => setActiveTab('assessments')}
                        className="text-xs font-semibold text-[#9B1621] hover:underline"
                      >
                        See all scores →
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-white border-b border-[#E8E1DC] text-xs text-[#635758]">
                          <tr>
                            <th className="text-left font-medium px-5 py-2.5">Learning Area</th>
                            <th className="text-right font-medium px-4 py-2.5">Assessments</th>
                            <th className="text-right font-medium px-4 py-2.5">Average</th>
                            <th className="text-left font-medium px-5 py-2.5">Developmental Band</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F3ECE9]">
                          {activeBundle.assessments.learningAreas.map((area) => (
                            <tr key={area.subject}>
                              <td className="px-5 py-2.5 font-medium text-[#1F1819]">
                                {area.subject}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#635758]">
                                {area.count}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                                {area.avgPct !== null ? `${area.avgPct.toFixed(1)}%` : '—'}
                              </td>
                              <td
                                className={`px-5 py-2.5 text-xs font-medium ${getBandColorClass(
                                  area.bandCode
                                )}`}
                              >
                                {area.bandCode
                                  ? `${area.bandCode} · ${area.bandLabel}`
                                  : 'Not assessed yet'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ATTENDANCE */}
              {activeTab === 'attendance' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                      <div className="text-xs text-[#14532D]">Present</div>
                      <div className="text-xl font-mono font-bold tabular-nums text-[#15803D]">
                        {activeBundle.attendance.presentCount}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D]">
                      <div className="text-xs text-[#92400E]">Late</div>
                      <div className="text-xl font-mono font-bold tabular-nums text-[#B45309]">
                        {activeBundle.attendance.lateCount}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                      <div className="text-xs text-[#991B1B]">Sick</div>
                      <div className="text-xl font-mono font-bold tabular-nums text-[#B91C1C]">
                        {activeBundle.attendance.sickCount}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#E8E1DC]">
                      <div className="text-xs text-[#635758]">Absent</div>
                      <div className="text-xl font-mono font-bold tabular-nums text-[#1F1819]">
                        {activeBundle.attendance.absentCount}
                      </div>
                    </div>
                  </div>

                  <div className="border border-[#E8E1DC] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs font-semibold text-[#1F1819]">
                      Daily Attendance Log (Most Recent 30 Marked Days)
                    </div>
                    {activeBundle.attendance.recentAttendance.length === 0 ? (
                      <div className="p-6 text-sm text-[#635758]">
                        No attendance records marked yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#F3ECE9]">
                        {activeBundle.attendance.recentAttendance.map((att) => (
                          <div
                            key={att.date}
                            className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                          >
                            <span className="font-mono text-xs text-[#635758] tabular-nums">
                              {att.date}
                            </span>
                            <div className="text-right">
                              <span
                                className={`text-xs font-semibold capitalize ${getStatusColorClass(
                                  att.status
                                )}`}
                              >
                                {att.status}
                              </span>
                              {att.note && (
                                <span className="text-xs text-[#635758] ml-2">· {att.note}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: ASSESSMENTS */}
              {activeTab === 'assessments' && (
                <div className="space-y-6">
                  <div className="border border-[#E8E1DC] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs font-semibold text-[#1F1819]">
                      Learning Areas Summary
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-white border-b border-[#E8E1DC] text-xs text-[#635758]">
                          <tr>
                            <th className="text-left font-medium px-5 py-2.5">Area</th>
                            <th className="text-right font-medium px-4 py-2.5">Count</th>
                            <th className="text-right font-medium px-4 py-2.5">Average</th>
                            <th className="text-left font-medium px-5 py-2.5">Band</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F3ECE9]">
                          {activeBundle.assessments.learningAreas.map((area) => (
                            <tr key={area.subject}>
                              <td className="px-5 py-2.5 font-medium text-[#1F1819]">
                                {area.subject}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {area.count}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                {area.avgPct !== null ? `${area.avgPct.toFixed(1)}%` : '—'}
                              </td>
                              <td
                                className={`px-5 py-2.5 text-xs font-medium ${getBandColorClass(
                                  area.bandCode
                                )}`}
                              >
                                {area.bandCode
                                  ? `${area.bandCode} · ${area.bandLabel}`
                                  : 'Not assessed'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="border border-[#E8E1DC] rounded-xl overflow-hidden">
                    <div className="px-5 py-3 bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs font-semibold text-[#1F1819]">
                      Individual Assessment Scores
                    </div>
                    {activeBundle.assessments.recentScores.length === 0 ? (
                      <div className="p-6 text-sm text-[#635758]">
                        No assessment scores recorded yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-white border-b border-[#E8E1DC] text-xs text-[#635758]">
                            <tr>
                              <th className="text-left font-medium px-5 py-2.5">Date</th>
                              <th className="text-left font-medium px-4 py-2.5">Assessment</th>
                              <th className="text-left font-medium px-4 py-2.5">Area</th>
                              <th className="text-right font-medium px-4 py-2.5">Score</th>
                              <th className="text-left font-medium px-4 py-2.5">Band</th>
                              <th className="text-left font-medium px-5 py-2.5">Teacher Remark</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F3ECE9]">
                            {activeBundle.assessments.recentScores.map((sc) => (
                              <tr key={sc.assessment_id}>
                                <td className="px-5 py-2.5 font-mono text-xs text-[#635758] whitespace-nowrap">
                                  {sc.assessed_on}
                                </td>
                                <td className="px-4 py-2.5 font-medium text-[#1F1819]">
                                  {sc.name}
                                </td>
                                <td className="px-4 py-2.5 text-xs text-[#635758]">{sc.subject}</td>
                                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                  {sc.score} / {sc.max_score} ({sc.pct.toFixed(0)}%)
                                </td>
                                <td
                                  className={`px-4 py-2.5 text-xs font-semibold ${getBandColorClass(
                                    sc.band.code
                                  )}`}
                                >
                                  {sc.band.code} · {sc.band.label}
                                </td>
                                <td className="px-5 py-2.5 text-xs text-[#59413F]">
                                  {sc.comment || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: HOMEWORK */}
              {activeTab === 'homework' && (
                <div className="space-y-4">
                  {activeBundle.homework.items.length === 0 ? (
                    <div className="p-6 text-sm text-[#635758] border border-[#E8E1DC] rounded-xl">
                      No homework tasks assigned for {activeBundle.student.class_name} yet.
                    </div>
                  ) : (
                    activeBundle.homework.items.map((hw) => (
                      <article
                        key={hw.id}
                        className="p-4 sm:p-5 rounded-xl border border-[#E8E1DC] bg-[#FAF8F6]/60 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-[#003F52]">
                              {hw.subject} · Due {hw.due_on}
                              {hw.teacher_name ? ` · ${hw.teacher_name}` : ''}
                            </div>
                            <h4 className="font-heading text-lg font-semibold text-[#1F1819] mt-0.5">
                              {hw.title}
                            </h4>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold capitalize border ${
                              hw.status === 'done'
                                ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                                : hw.status === 'partial'
                                ? 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]'
                                : hw.status === 'not done'
                                ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                                : 'bg-white text-[#635758] border-[#DDD3CC]'
                            }`}
                          >
                            {hw.status}
                          </span>
                        </div>
                        {hw.instructions && (
                          <p className="text-sm text-[#59413F] leading-relaxed">
                            {hw.instructions}
                          </p>
                        )}
                        {hw.note && (
                          <p className="text-xs text-[#635758] pt-1">
                            <span className="font-semibold">Teacher Note:</span> {hw.note}
                          </p>
                        )}
                      </article>
                    ))
                  )}
                </div>
              )}

              {/* TAB 5: MONTHLY REPORTS */}
              {activeTab === 'reports' && (
                <div className="space-y-4">
                  {activeBundle.reports.length === 0 ? (
                    <div className="p-6 text-sm text-[#635758] border border-[#E8E1DC] rounded-xl">
                      No monthly progress reports shared yet for {activeBundle.student.first_name}.
                    </div>
                  ) : (
                    activeBundle.reports.map((rep) => {
                      const feedbackSubmitted = Boolean(rep.parent_feedback_submitted_at);
                      return (
                        <article
                          key={rep.id}
                          className="p-5 rounded-xl border border-[#E8E1DC] bg-white space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#635758]">
                                <span>Shared {rep.generated_on}</span>
                                {feedbackSubmitted ? (
                                  <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#A7F3D0]">
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    <span>Parent Feedback Submitted</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FCD34D]">
                                    <MessageSquare className="w-3 h-3" aria-hidden="true" />
                                    <span>Action needed: Parent Feedback</span>
                                  </span>
                                )}
                              </div>
                              <h4 className="font-heading text-xl font-semibold text-[#1F1819] mt-1">
                                {rep.monthLabel} Progress Report
                              </h4>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openReportDetail(rep.id)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFF0EF] text-[#7A0012] text-xs font-semibold hover:bg-[#FFE9E7]"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {feedbackSubmitted ? 'Read Report & Feedback' : 'Read Report & Give Feedback'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={downloadingId === rep.id}
                                onClick={() => {
                                  setDownloadingId(rep.id);
                                  downloadPdf(
                                    `/api/parent/reports/${rep.id}.pdf`,
                                    `report-${activeBundle.student.admission_no}-${rep.year}-${String(rep.month).padStart(2, '0')}.pdf`
                                  )
                                    .catch((err) =>
                                      setPdfError(
                                        err instanceof Error ? err.message : 'Unable to download PDF'
                                      )
                                    )
                                    .finally(() => setDownloadingId(null));
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#7A0012] text-white text-xs font-semibold hover:bg-[#9E1B24] disabled:opacity-50"
                              >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{downloadingId === rep.id ? 'Preparing…' : 'Download PDF'}</span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                            <div className="p-3 rounded-lg bg-[#FAF8F6]">
                              <div className="text-[11px] text-[#635758]">Attendance</div>
                              <div className="font-mono font-semibold tabular-nums text-sm">
                                {rep.attendance_pct.toFixed(1)}%
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#FAF8F6]">
                              <div className="text-[11px] text-[#635758]">Assessment Avg</div>
                              <div
                                className={`font-mono font-semibold tabular-nums text-sm ${getBandColorClass(
                                  rep.band
                                )}`}
                              >
                                {rep.avg_score.toFixed(1)}% ({rep.band})
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#FAF8F6]">
                              <div className="text-[11px] text-[#635758]">Homework</div>
                              <div className="font-mono font-semibold tabular-nums text-sm">
                                {rep.homework_pct.toFixed(0)}%
                              </div>
                            </div>
                            <div className="p-3 rounded-lg bg-[#FAF8F6]">
                              <div className="text-[11px] text-[#635758]">Class Teacher</div>
                              <div className="font-medium text-sm text-[#003F52] truncate">
                                {rep.teacher_name || activeBundle.student.teacher_name || 'Class Teacher'}
                              </div>
                            </div>
                          </div>

                          <p className="text-sm text-[#59413F] leading-relaxed bg-[#FFF8F7] border border-[#E1BFBC]/50 rounded-lg p-3.5">
                            <span className="font-semibold text-[#261817]">Teacher Comment: </span>
                            {rep.teacher_comment}
                          </p>

                          {feedbackSubmitted && rep.parent_feedback && (
                            <p className="text-xs text-[#14532D] leading-relaxed bg-[#ECFDF5]/60 border border-[#A7F3D0] rounded-lg p-3">
                              <span className="font-semibold">Your Submitted Feedback: </span>
                              {rep.parent_feedback}
                            </p>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Full Report Card & Parent Feedback Modal */}
      {reportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setReportModal(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="parent-report-modal-title"
            className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF8F6] text-[#1F1819] p-4 sm:p-7 shadow-2xl border border-[#E8E1DC] space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E1DC] pb-4 bg-white -mx-4 sm:-mx-7 -mt-4 sm:-mt-7 px-4 sm:px-7 pt-4 sm:pt-6 rounded-t-2xl sticky top-0 z-10">
              <div>
                <div className="text-xs font-semibold text-[#9B1621] uppercase tracking-wide">
                  St. Madeleine International · Monthly Progress Report
                </div>
                <h2
                  id="parent-report-modal-title"
                  className="font-heading text-xl sm:text-2xl font-semibold text-[#1F1819] mt-1"
                >
                  {reportModal.report.first_name} {reportModal.report.last_name} —{' '}
                  {reportModal.report.monthLabel}
                </h2>
                <p className="text-xs text-[#635758] mt-1">
                  {reportModal.report.admission_no} · {reportModal.report.class_name} · Shared{' '}
                  {reportModal.report.generated_on}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const r = reportModal.report;
                    downloadPdf(
                      `/api/parent/reports/${r.id}.pdf`,
                      `report-${r.admission_no}-${r.year}-${String(r.month).padStart(2, '0')}.pdf`
                    ).catch(() => {});
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#7A0012] text-white text-xs font-semibold hover:bg-[#9E1B24]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download Official PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportModal(null)}
                  aria-label="Close report card"
                  className="w-9 h-9 rounded-full bg-[#FFF0EF] flex items-center justify-center text-[#261817] hover:bg-[#FFE9E7] shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <MonthlyReportDocument
              report={reportModal.report}
              parentMode={true}
              defaultParentName={user.name}
              onParentFeedbackSaved={(updated) => {
                setReportModal((prev) =>
                  prev
                    ? {
                        ...prev,
                        report: { ...prev.report, ...updated },
                      }
                    : null
                );
                setData((prev) =>
                  prev
                    ? {
                        ...prev,
                        children: prev.children.map((child) => ({
                          ...child,
                          reports: child.reports.map((rep) =>
                            rep.id === updated.id ? { ...rep, ...updated } : rep
                          ),
                        })),
                      }
                    : prev
                );
              }}
            />

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReportModal(null)}
                className="px-4 py-2 rounded-full bg-white border border-[#E8E1DC] text-[#261817] text-xs font-semibold hover:bg-[#FFF0EF]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

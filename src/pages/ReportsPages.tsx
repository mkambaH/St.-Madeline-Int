import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch, downloadPdf, fetchPdfBlobUrl } from '../lib/api';
import { formatMonthYear } from '../lib/format';
import { ForbiddenView } from '../components/Layout';
import {
  ASSESSMENT_AREA_FIELDS,
  MonthlyReportDocument,
  type FullMonthlyReport,
} from '../components/MonthlyReportTemplate';

interface ReportRow {
  id: number;
  student_id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  class_name: string;
  year: number;
  month: number;
  attendance_pct: number;
  avg_score: number;
  band: string;
  homework_pct: number;
  trend: string;
  generated_on: string;
  teacher_name: string;
  shared_with_parent: number;
  is_template_filled: boolean;
  has_parent_feedback: boolean;
}

interface ClassStudentOption {
  id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
}

export function ReportsListPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [classes, setClasses] = useState<Array<{ id: number; name: string }>>([]);
  const [students, setStudents] = useState<ClassStudentOption[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [openingStudent, setOpeningStudent] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [forbidden, setForbidden] = useState('');

  const loadReports = (cls?: string, y?: number, m?: number) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (cls) params.set('class_id', cls);
    if (y) params.set('year', String(y));
    if (m) params.set('month', String(m));

    apiFetch<{
      reports: ReportRow[];
      students: ClassStudentOption[];
      classes: Array<{ id: number; name: string }>;
      selectedClassId: number | null;
      year: number;
      month: number;
    }>(`/api/reports?${params.toString()}`)
      .then((res) => {
        setClasses(res.classes);
        setStudents(res.students || []);
        setSelectedStudentId(res.students?.[0] ? String(res.students[0].id) : '');
        setSelectedClassId(res.selectedClassId ? String(res.selectedClassId) : '');
        setYear(res.year);
        setMonth(res.month);
        setReports(res.reports);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReports();
  }, []);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;

  const handleGenerate = async () => {
    if (!selectedClassId) return;
    setGenerating(true);
    setMessage('');
    setError('');
    try {
      const res = await apiFetch<{ count: number }>('/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ class_id: Number(selectedClassId), year, month }),
      });
      setMessage(
        `Generated/refreshed ${res.count} monthly reports for ${formatMonthYear(year, month)} (existing teacher remarks preserved).`
      );
      loadReports(selectedClassId, year, month);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate reports');
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenChildReport = async () => {
    if (!selectedStudentId) return;
    setOpeningStudent(true);
    setError('');
    try {
      const res = await apiFetch<{ id: number }>('/api/reports/open', {
        method: 'POST',
        body: JSON.stringify({ student_id: Number(selectedStudentId), year, month }),
      });
      onNavigate(`/reports/${res.id}?mode=edit`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open child report');
    } finally {
      setOpeningStudent(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] text-[#635758] mb-1">Class</label>
              <select
                value={selectedClassId}
                onChange={(e) => loadReports(e.target.value, year, month)}
                className="px-3 py-1.5 text-sm bg-white border border-[#DDD3CC] rounded-md"
              >
                {classes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#635758] mb-1">Month</label>
              <select
                value={month}
                onChange={(e) => loadReports(selectedClassId, year, Number(e.target.value))}
                className="px-3 py-1.5 text-sm bg-white border border-[#DDD3CC] rounded-md"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    {new Date(year, m - 1, 1).toLocaleDateString('en-US', { month: 'long' })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#635758] mb-1">Year</label>
              <input
                type="number"
                value={year}
                onChange={(e) => loadReports(selectedClassId, Number(e.target.value), month)}
                className="w-24 px-3 py-1.5 text-sm bg-white border border-[#DDD3CC] rounded-md font-mono"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={generating || !selectedClassId}
            onClick={handleGenerate}
            className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] disabled:opacity-60 whitespace-nowrap"
          >
            {generating ? 'Generating…' : 'Generate / Refresh Class Reports'}
          </button>
        </div>

        {/* Single-child report launcher */}
        {students.length > 0 && (
          <div className="pt-3 border-t border-[#F3ECE9] flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-medium text-[#635758]">Write / edit individual child report:</span>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-[#DDD3CC] rounded-md"
            >
              {students.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.first_name} {st.last_name} ({st.admission_no})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={openingStudent || !selectedStudentId}
              onClick={handleOpenChildReport}
              className="px-3 py-1.5 bg-[#FAF8F6] border border-[#DDD3CC] text-[#1F1819] font-medium rounded-md hover:bg-[#F3ECE9] disabled:opacity-50"
            >
              {openingStudent ? 'Opening…' : 'Fill Child Report'}
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm">
          {message}
        </div>
      )}

      {error && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Child</th>
                <th className="text-left font-medium px-4 py-2.5">Teacher</th>
                <th className="text-left font-medium px-4 py-2.5">Report Status</th>
                <th className="text-left font-medium px-4 py-2.5">Parent Feedback</th>
                <th className="text-right font-medium px-5 py-2.5">Report Card</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#635758]">
                    Loading reports…
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#635758]">
                    No reports for this class and month yet. Select a child above or click “Generate / Refresh Class Reports”.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#1F1819]">
                        {r.first_name} {r.last_name}
                      </div>
                      <div className="text-[11px] font-mono text-[#635758]">{r.admission_no}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#635758]">{r.teacher_name || '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded font-medium ${
                            r.shared_with_parent === 1
                              ? 'bg-[#ECFDF5] text-[#15803D]'
                              : 'bg-[#FFFBEB] text-[#B45309]'
                          }`}
                        >
                          {r.shared_with_parent === 1 ? 'Shared' : 'Draft'}
                        </span>
                        {!r.is_template_filled && (
                          <span className="px-2 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] font-medium">
                            Needs Teacher Fields
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {r.has_parent_feedback ? (
                        <span className="text-[#15803D] font-medium">Submitted</span>
                      ) : (
                        <span className="text-[#635758]">Awaiting parent</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right space-x-3 text-xs font-medium whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/reports/${r.id}?mode=edit`)}
                        className="text-[#9B1621] hover:underline font-semibold"
                      >
                        Fill / Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/reports/${r.id}`)}
                        className="text-[#1F1819] hover:underline"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        disabled={downloadingId === r.id}
                        onClick={() => {
                          setError('');
                          setDownloadingId(r.id);
                          downloadPdf(
                            `/api/reports/${r.id}.pdf`,
                            `report-${r.admission_no}-${r.year}-${String(r.month).padStart(2, '0')}.pdf`
                          )
                            .catch((err) => {
                              setError(err instanceof Error ? err.message : 'Unable to download report PDF');
                            })
                            .finally(() => setDownloadingId(null));
                        }}
                        className="text-[#9B1621] hover:underline disabled:opacity-50"
                      >
                        {downloadingId === r.id ? 'Preparing…' : 'PDF'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ReportCardPage({
  reportId,
  onNavigate,
}: {
  reportId: number;
  onNavigate: (path: string) => void;
}) {
  const [report, setReport] = useState<FullMonthlyReport | null>(null);
  const [form, setForm] = useState<FullMonthlyReport | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>(() =>
    new URLSearchParams(window.location.search).get('mode') === 'edit' ? 'edit' : 'preview'
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [forbidden, setForbidden] = useState('');
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    setSaveMessage('');
    setPdfPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    apiFetch<{ report: FullMonthlyReport }>(`/api/reports/${reportId}`)
      .then((res) => {
        setReport(res.report);
        setForm(res.report);
        // Default into edit mode if key teacher fields are still empty
        const emptyReport =
          !res.report.area_numbers?.trim() &&
          !res.report.area_language?.trim() &&
          !res.report.teacher_comment?.trim();
        if (emptyReport || new URLSearchParams(window.location.search).get('mode') === 'edit') {
          setMode('edit');
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  }, [reportId]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/reports')} />;
  if (loading) return <div className="h-96 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!report || !form) return <div className="p-6 bg-white border border-[#E8E1DC] rounded-lg">Report not found.</div>;

  const monthOnlyUpper = (report.monthUpper || report.monthLabel || '')
    .toUpperCase()
    .replace(/\s+\d{4}$/, '');

  const handleSave = async (shareWithParentOverride?: boolean) => {
    setError('');
    setSaveMessage('');
    setSaving(true);
    try {
      const nextShared =
        shareWithParentOverride !== undefined
          ? shareWithParentOverride
            ? 1
            : 0
          : form.shared_with_parent;
      const res = await apiFetch<{ report: FullMonthlyReport }>(`/api/reports/${report.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          child_age_label: form.child_age_label,
          area_numbers: form.area_numbers,
          area_language: form.area_language,
          area_theme_science: form.area_theme_science,
          area_social_emotional: form.area_social_emotional,
          area_physical_education: form.area_physical_education,
          area_healthcare: form.area_healthcare,
          area_arts_craft: form.area_arts_craft,
          area_music: form.area_music,
          class_target_expectations: form.class_target_expectations,
          end_of_month_performance: form.end_of_month_performance,
          extraordinary_achievement: form.extraordinary_achievement,
          teacher_comment: form.teacher_comment,
          teacher_name: form.teacher_name,
          return_by_note: form.return_by_note,
          shared_with_parent: nextShared === 1,
        }),
      });
      setReport(res.report);
      setForm(res.report);
      setSaveMessage(
        nextShared === 1
          ? 'Report saved and shared with parents (Parent Feedback form is now open to parent).'
          : 'Report draft saved.'
      );
      setMode('preview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save report');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePdfPreview = async () => {
    if (pdfPreviewUrl) {
      URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(null);
      return;
    }
    setError('');
    setLoadingPreview(true);
    try {
      const url = await fetchPdfBlobUrl(`/api/reports/${report.id}.pdf`);
      setPdfPreviewUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to preview PDF report');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadPdf = async () => {
    setError('');
    setDownloading(true);
    try {
      await downloadPdf(
        `/api/reports/${report.id}.pdf`,
        `report-${report.admission_no}-${report.monthLabel.replace(/\s+/g, '-')}.pdf`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download A4 PDF');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/reports')}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Back to Reports
          </button>
          <div className="inline-flex rounded-md border border-[#DDD3CC] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`px-3.5 py-2 text-xs font-semibold ${
                mode === 'edit' ? 'bg-[#9B1621] text-white' : 'text-[#1F1819] hover:bg-[#FBF9F7]'
              }`}
            >
              Fill / Edit Report
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`px-3.5 py-2 text-xs font-semibold ${
                mode === 'preview' ? 'bg-[#9B1621] text-white' : 'text-[#1F1819] hover:bg-[#FBF9F7]'
              }`}
            >
              Preview Report &amp; Parent Feedback
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Print Report
          </button>
          <button
            type="button"
            disabled={loadingPreview}
            onClick={handleTogglePdfPreview}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7] disabled:opacity-60"
          >
            {loadingPreview ? 'Loading PDF…' : pdfPreviewUrl ? 'Hide A4 PDF Preview' : 'Preview A4 PDF'}
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="px-4 py-2 text-xs font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019] disabled:opacity-60"
          >
            {downloading ? 'Preparing PDF…' : 'Download A4 PDF'}
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="no-print bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm">
          {saveMessage}
        </div>
      )}

      {error && (
        <div className="no-print bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="no-print max-w-3xl mx-auto bg-white border border-[#DDD3CC] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FBF9F7] border-b border-[#E8E1DC] flex items-center justify-between text-xs text-[#635758]">
            <span>Embedded A4 PDF Preview · {report.first_name} {report.last_name} ({report.monthLabel})</span>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(pdfPreviewUrl);
                setPdfPreviewUrl(null);
              }}
              className="text-[#9B1621] font-medium hover:underline"
            >
              Close Preview
            </button>
          </div>
          <iframe
            title={`Report Card PDF ${report.first_name} ${report.last_name}`}
            src={pdfPreviewUrl}
            className="w-full h-[680px] border-0 bg-[#F3ECE9]"
          />
        </div>
      )}

      {mode === 'edit' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="no-print max-w-3xl mx-auto bg-white border border-[#E8E1DC] rounded-lg p-6 sm:p-8 space-y-6"
        >
          <div className="border-b border-[#F3ECE9] pb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#9B1621] uppercase tracking-wide">
                Teacher Report Editor · {report.monthLabel}
              </div>
              <h2 className="font-heading text-2xl font-semibold text-[#1F1819] mt-1">
                {report.first_name} {report.last_name}
              </h2>
              <p className="text-xs text-[#635758] mt-0.5">
                {report.admission_no} · {report.class_name} · Fill every section below. Use one line per bullet point where noted.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#1F1819] bg-[#FAF8F6] border border-[#E8E1DC] px-3 py-2 rounded-md cursor-pointer">
              <input
                type="checkbox"
                checked={form.shared_with_parent === 1}
                onChange={(e) =>
                  setForm({ ...form, shared_with_parent: e.target.checked ? 1 : 0 })
                }
                className="accent-[#9B1621]"
              />
              <span>Share with Parent Portal</span>
            </label>
          </div>

          {/* Top Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1F1819] mb-1">
                NAME OF A CHILD
              </label>
              <input
                readOnly
                value={`${form.first_name} ${form.last_name}`}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F6] border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F1819] mb-1">AGE</label>
              <input
                required
                value={form.child_age_label}
                onChange={(e) => setForm({ ...form, child_age_label: e.target.value })}
                placeholder="e.g. 4 YEARS"
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1F1819] mb-1">CLASS</label>
              <input
                readOnly
                value={form.class_name}
                className="w-full px-3 py-2 text-sm bg-[#FAF8F6] border border-[#DDD3CC] rounded-md"
              />
            </div>
          </div>

          {/* 8 Areas of Assessment */}
          <div className="space-y-4 pt-2 border-t border-[#F3ECE9]">
            <div>
              <h3 className="font-heading text-base font-semibold text-[#1F1819]">
                AREAS OF ASSESSMENT
              </h3>
              <p className="text-xs text-[#635758]">
                Enter observations for each developmental area (each new line renders as a bullet point).
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {ASSESSMENT_AREA_FIELDS.map((field) => (
                <div key={field.key} className="bg-[#FAF8F6] border border-[#E8E1DC] rounded-md p-3.5">
                  <label className="block text-xs font-bold text-[#1F1819] uppercase mb-0.5">
                    {field.heading}
                  </label>
                  <p className="text-[11px] text-[#635758] mb-2">{field.helper}</p>
                  <textarea
                    rows={3}
                    value={form[field.key]}
                    onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Class Target & End of Month Performance */}
          <div className="space-y-4 pt-2 border-t border-[#F3ECE9]">
            <div>
              <label className="block text-xs font-bold text-[#1F1819] uppercase mb-1">
                CLASS TARGET: EXPECTATIONS AT THE END OF {monthOnlyUpper}
              </label>
              <p className="text-[11px] text-[#635758] mb-1.5">
                Enter target expectations (one bullet point per line).
              </p>
              <textarea
                rows={4}
                value={form.class_target_expectations}
                onChange={(e) => setForm({ ...form, class_target_expectations: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1F1819] uppercase mb-1">
                END OF {monthOnlyUpper} PERFORMANCE REPORT
              </label>
              <p className="text-[11px] text-[#635758] mb-1.5">
                Summarize end-of-month outcomes (one bullet point per line).
              </p>
              <textarea
                rows={5}
                value={form.end_of_month_performance}
                onChange={(e) => setForm({ ...form, end_of_month_performance: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1F1819] uppercase mb-1">
                ANY EXTRAORDINARY ACHIEVEMENT
              </label>
              <textarea
                rows={3}
                value={form.extraordinary_achievement}
                onChange={(e) => setForm({ ...form, extraordinary_achievement: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1F1819] uppercase mb-1">
                TEACHER’S COMMENT
              </label>
              <textarea
                rows={4}
                value={form.teacher_comment}
                onChange={(e) => setForm({ ...form, teacher_comment: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1F1819] uppercase mb-1">
                  TEACHER’S NAME
                </label>
                <input
                  required
                  value={form.teacher_name}
                  onChange={(e) => setForm({ ...form, teacher_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1F1819] uppercase mb-1">
                  PARENT FEEDBACK RETURN NOTE (NB)
                </label>
                <input
                  value={form.return_by_note}
                  onChange={(e) => setForm({ ...form, return_by_note: e.target.value })}
                  placeholder="Kindly submit your feedback after reviewing this report."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#F3ECE9]">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="px-4 py-2 text-xs font-medium bg-white border border-[#DDD3CC] text-[#1F1819] rounded-md hover:bg-[#FBF9F7] disabled:opacity-50"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="px-5 py-2 text-xs font-semibold bg-[#9B1621] text-white rounded-md hover:bg-[#781019] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save & Share with Parents'}
            </button>
          </div>
        </form>
      ) : (
        <MonthlyReportDocument report={report} parentMode={false} />
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../lib/api';
import { getBandColorClass, getBandLabel, todayIso } from '../lib/format';
import { ForbiddenView } from '../components/Layout';

interface AssessmentItem {
  id: number;
  class_id: number;
  class_name: string;
  subject: string;
  name: string;
  max_score: number;
  assessed_on: string;
  expected_count: number;
  scored_count: number;
  avg_pct: number | null;
  band: { code: string; label: string } | null;
}

export function AssessmentsListPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');

  useEffect(() => {
    apiFetch<{ assessments: AssessmentItem[] }>('/api/assessments')
      .then((res) => setAssessments(res.assessments))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-[#635758]">
          Developmental bands: EE Exceeding (≥80%) · ME Meeting (65–79.9%) · AE Approaching (50–64.9%) · BE Beginning (&lt;50%)
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/assessments/new')}
          className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] whitespace-nowrap"
        >
          New Assessment
        </button>
      </div>

      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Date</th>
                <th className="text-left font-medium px-4 py-2.5">Assessment</th>
                <th className="text-left font-medium px-4 py-2.5">Class</th>
                <th className="text-left font-medium px-4 py-2.5">Learning Area</th>
                <th className="text-right font-medium px-4 py-2.5">Scored</th>
                <th className="text-right font-medium px-4 py-2.5">Class Avg</th>
                <th className="text-left font-medium px-5 py-2.5">Band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#635758]">
                    Loading assessments…
                  </td>
                </tr>
              ) : assessments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#635758]">
                    No assessments found for your assigned classes or subjects.
                  </td>
                </tr>
              ) : (
                assessments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-3 font-mono text-xs text-[#635758]">{a.assessed_on}</td>
                    <td className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/assessments/${a.id}`)}
                        className="text-[#9B1621] hover:underline text-left"
                      >
                        {a.name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#635758]">{a.class_name}</td>
                    <td className="px-4 py-3 text-[#1F1819]">{a.subject}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {a.scored_count} / {a.expected_count}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {a.avg_pct !== null ? `${a.avg_pct.toFixed(1)}%` : '—'}
                    </td>
                    <td className={`px-5 py-3 text-xs font-medium ${getBandColorClass(a.band?.code)}`}>
                      {a.band ? `${a.band.code} · ${a.band.label}` : 'Pending'}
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

export function AssessmentNewPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [classes, setClasses] = useState<Array<{ id: number; name: string }>>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [form, setForm] = useState({
    class_id: '',
    subject: 'Numeracy',
    name: '',
    max_score: '20',
    assessed_on: todayIso(),
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{
      classes: Array<{ id: number; name: string }>;
      learningAreas: string[];
    }>('/api/assessments').then((res) => {
      setClasses(res.classes);
      setAreas(res.learningAreas);
      setForm((f) => ({
        ...f,
        class_id: res.classes[0] ? String(res.classes[0].id) : '',
        subject: res.learningAreas[0] || 'Numeracy',
      }));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch<{ id: number }>('/api/assessments', {
        method: 'POST',
        body: JSON.stringify({
          class_id: Number(form.class_id),
          subject: form.subject,
          name: form.name,
          max_score: Number(form.max_score),
          assessed_on: form.assessed_on,
        }),
      });
      onNavigate(`/assessments/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create assessment');
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl bg-white border border-[#E8E1DC] rounded-lg p-6">
      <h2 className="font-heading text-xl font-semibold text-[#1F1819]">Create Assessment</h2>
      <p className="text-xs text-[#635758] mt-1">
        After saving, you will proceed directly to entering child scores.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">Class</label>
          <select
            required
            value={form.class_id}
            onChange={(e) => setForm({ ...form, class_id: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">Learning Area</label>
          <select
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
          >
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">Assessment Title</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Numeracy · Counting 1–20"
            className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Max Score</label>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={form.max_score}
              onChange={(e) => setForm({ ...form, max_score: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Assessment Date</label>
            <input
              type="date"
              required
              value={form.assessed_on}
              onChange={(e) => setForm({ ...form, assessed_on: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
        </div>

        {error && (
          <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019]"
          >
            {saving ? 'Creating…' : 'Create & Enter Scores'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/assessments')}
            className="px-4 py-2 text-sm text-[#635758] border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

interface ScoreStudentRow {
  student_id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  score: string;
  comment: string;
}

export function AssessmentScoreEntryPage({
  assessmentId,
  onNavigate,
}: {
  assessmentId: number;
  onNavigate: (path: string) => void;
}) {
  const [assessment, setAssessment] = useState<{
    id: number;
    name: string;
    class_name: string;
    subject: string;
    max_score: number;
    assessed_on: string;
  } | null>(null);
  const [rows, setRows] = useState<ScoreStudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [forbidden, setForbidden] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch<{
      assessment: {
        id: number;
        name: string;
        class_name: string;
        subject: string;
        max_score: number;
        assessed_on: string;
      };
      students: Array<{
        student_id: number;
        admission_no: string;
        first_name: string;
        last_name: string;
        score: number | null;
        comment: string | null;
      }>;
    }>(`/api/assessments/${assessmentId}`)
      .then((res) => {
        setAssessment(res.assessment);
        setRows(
          res.students.map((s) => ({
            ...s,
            score: s.score !== null && s.score !== undefined ? String(s.score) : '',
            comment: s.comment || '',
          }))
        );
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  }, [assessmentId]);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/assessments')} />;
  if (loading) return <div className="h-64 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!assessment) return <div className="p-6 bg-white border border-[#E8E1DC] rounded-lg">Assessment not found.</div>;

  const computeBandCode = (pct: number) =>
    pct >= 80 ? 'EE' : pct >= 65 ? 'ME' : pct >= 50 ? 'AE' : 'BE';

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const payload = rows.map((r) => ({
        student_id: r.student_id,
        score: r.score.trim() === '' ? null : Number(r.score),
        comment: r.comment,
      }));
      await apiFetch(`/api/assessments/${assessmentId}/scores`, {
        method: 'POST',
        body: JSON.stringify({ scores: payload }),
      });
      // Re-fetch so capped values reflect immediately
      const refreshed = await apiFetch<{
        students: Array<{
          student_id: number;
          admission_no: string;
          first_name: string;
          last_name: string;
          score: number | null;
          comment: string | null;
        }>;
      }>(`/api/assessments/${assessmentId}`);
      setRows(
        refreshed.students.map((s) => ({
          ...s,
          score: s.score !== null && s.score !== undefined ? String(s.score) : '',
          comment: s.comment || '',
        }))
      );
      setMessage(`Scores saved. Values above ${assessment.max_score} are capped automatically; blanks remain unassessed.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#635758]">
            {assessment.class_name} · {assessment.subject} · {assessment.assessed_on} · Max {assessment.max_score} marks
          </div>
          <h2 className="font-heading text-xl font-semibold text-[#1F1819] mt-1">{assessment.name}</h2>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/assessments')}
            className="px-3.5 py-2 text-xs font-medium border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Back to List
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019]"
          >
            {saving ? 'Saving…' : 'Save Scores'}
          </button>
        </div>
      </div>

      {message && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm">
          {message}
        </div>
      )}

      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Child</th>
                <th className="text-right font-medium px-4 py-2.5 w-36">Score (/ {assessment.max_score})</th>
                <th className="text-right font-medium px-4 py-2.5 w-24">Percent</th>
                <th className="text-left font-medium px-4 py-2.5 w-36">Band</th>
                <th className="text-left font-medium px-5 py-2.5">Observation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {rows.map((r) => {
                const rawNum = r.score.trim() === '' ? null : Number(r.score);
                const validNum =
                  rawNum !== null && !Number.isNaN(rawNum)
                    ? Math.max(0, Math.min(assessment.max_score, rawNum))
                    : null;
                const pct = validNum !== null ? (validNum / assessment.max_score) * 100 : null;
                const band = pct !== null ? computeBandCode(pct) : null;
                return (
                  <tr key={r.student_id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-2.5">
                      <div className="font-medium text-[#1F1819]">
                        {r.first_name} {r.last_name}
                      </div>
                      <div className="text-[11px] font-mono text-[#635758]">{r.admission_no}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max={assessment.max_score}
                        value={r.score}
                        placeholder="—"
                        onChange={(e) => {
                          const val = e.target.value;
                          setRows((prev) =>
                            prev.map((row) => (row.student_id === r.student_id ? { ...row, score: val } : row))
                          );
                        }}
                        className="w-24 px-2.5 py-1.5 text-right font-mono tabular-nums text-sm border border-[#DDD3CC] rounded bg-white"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#635758]">
                      {pct !== null ? `${pct.toFixed(1)}%` : '—'}
                    </td>
                    <td className={`px-4 py-2.5 text-xs font-medium ${getBandColorClass(band)}`}>
                      {band ? `${band} · ${getBandLabel(band)}` : 'Not assessed'}
                    </td>
                    <td className="px-5 py-2.5">
                      <input
                        type="text"
                        value={r.comment}
                        placeholder="Optional comment"
                        onChange={(e) => {
                          const val = e.target.value;
                          setRows((prev) =>
                            prev.map((row) => (row.student_id === r.student_id ? { ...row, comment: val } : row))
                          );
                        }}
                        className="w-full px-2.5 py-1 text-xs border border-[#DDD3CC] rounded bg-white"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

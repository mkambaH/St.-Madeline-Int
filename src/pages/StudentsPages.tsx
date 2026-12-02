import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch, downloadPdf, type UserSession } from '../lib/api';
import { formatTZS, getBandColorClass, getStatusColorClass } from '../lib/format';
import { ForbiddenView } from '../components/Layout';

interface StudentRow {
  id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  dob: string;
  gender: string;
  class_id: number;
  class_name: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_relation: string | null;
}

export function StudentsDirectoryPage({
  user,
  onNavigate,
}: {
  user: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [classes, setClasses] = useState<Array<{ id: number; name: string }>>([]);
  const [q, setQ] = useState('');
  const [classId, setClassId] = useState('');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');

  const load = (query: string, cls: string) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (cls) params.set('class_id', cls);
    apiFetch<{ students: StudentRow[]; classes: Array<{ id: number; name: string }> }>(
      `/api/students?${params.toString()}`
    )
      .then((res) => {
        setStudents(res.students);
        setClasses(res.classes);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load('', '');
  }, []);

  if (forbidden) {
    return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;
  }

  const canEnrol = user.permissions.includes('students.write');

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q, classId);
          }}
          className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]"
        >
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or SP-2026-..."
            className="px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md w-64 focus:outline-none focus:border-[#9B1621]"
          />
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              load(q, e.target.value);
            }}
            className="px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
          >
            <option value="">All accessible classes</option>
            {classes.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3.5 py-2 text-sm font-medium bg-[#FAF8F6] border border-[#DDD3CC] rounded-md hover:bg-[#F3ECE9]"
          >
            Search
          </button>
        </form>

        {canEnrol && (
          <button
            type="button"
            onClick={() => onNavigate('/students/new')}
            className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] whitespace-nowrap"
          >
            Enrol Child
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-[#F3ECE9] flex items-center justify-between text-xs text-[#635758]">
          <span>{loading ? 'Loading children…' : `${students.length} children listed`}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Admission No.</th>
                <th className="text-left font-medium px-4 py-2.5">Child Name</th>
                <th className="text-left font-medium px-4 py-2.5">Class</th>
                <th className="text-left font-medium px-4 py-2.5">Gender</th>
                <th className="text-left font-medium px-4 py-2.5">Primary Guardian</th>
                <th className="text-right font-medium px-5 py-2.5">Phone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {!loading && students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#635758]">
                    No children match your current search or filter.
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-3 font-mono text-xs text-[#635758]">{st.admission_no}</td>
                    <td className="px-4 py-3 font-medium text-[#1F1819]">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/students/${st.id}`)}
                        className="hover:underline text-left text-[#9B1621]"
                      >
                        {st.first_name} {st.last_name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[#635758]">{st.class_name}</td>
                    <td className="px-4 py-3 text-[#635758]">{st.gender}</td>
                    <td className="px-4 py-3 text-[#1F1819]">
                      {st.guardian_name || '—'}{' '}
                      {st.guardian_relation ? (
                        <span className="text-xs text-[#635758]">({st.guardian_relation})</span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-[#635758]">
                      {st.guardian_phone || '—'}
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

export function StudentNewPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [classes, setClasses] = useState<Array<{ id: number; name: string; age_group: string }>>([]);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    dob: '2022-05-15',
    gender: 'Female',
    class_id: '',
    notes: '',
    guardian_name: '',
    guardian_relation: 'Mother',
    guardian_phone: '+255 ',
    guardian_email: '',
    create_parent_account: false,
    parent_password: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ classes: Array<{ id: number; name: string; age_group: string }> }>('/api/classes').then((res) => {
      setClasses(res.classes);
      if (res.classes[0]) {
        setForm((f) => ({ ...f, class_id: String(res.classes[0].id) }));
      }
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch<{ id: number; admission_no: string; parentLinked?: boolean }>('/api/students', {
        method: 'POST',
        body: JSON.stringify({ ...form, class_id: Number(form.class_id) }),
      });
      const qs = new URLSearchParams({ enrolled: res.admission_no });
      if (res.parentLinked) qs.set('parentLinked', '1');
      onNavigate(`/students/${res.id}?${qs.toString()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not enrol child');
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-[#E8E1DC] rounded-lg p-6">
      <h2 className="font-heading text-xl font-semibold text-[#1F1819]">Enrol New Child</h2>
      <p className="text-xs text-[#635758] mt-1">
        Admission number is issued automatically. Mandatory term fees are invoiced on enrolment.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">First Name</label>
            <input
              required
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Last Name</label>
            <input
              required
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Date of Birth</label>
            <input
              type="date"
              required
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#374151] mb-1">Class</label>
            <select
              required
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.age_group})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#374151] mb-1">Medical / Allergy Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional"
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#F3ECE9]">
          <h3 className="text-sm font-semibold text-[#1F1819] mb-3">Primary Guardian</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Guardian Full Name</label>
              <input
                required
                value={form.guardian_name}
                onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Relation</label>
              <select
                value={form.guardian_relation}
                onChange={(e) => setForm({ ...form, guardian_relation: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
              >
                <option value="Mother">Mother</option>
                <option value="Father">Father</option>
                <option value="Aunt">Aunt</option>
                <option value="Uncle">Uncle</option>
                <option value="Guardian">Guardian</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Phone (SMS)</label>
              <input
                required
                value={form.guardian_phone}
                onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })}
                placeholder="+255 7XX XXX XXX"
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                Email {form.create_parent_account ? '(required for login)' : '(optional)'}
              </label>
              <input
                type="email"
                required={form.create_parent_account}
                value={form.guardian_email}
                onChange={(e) => setForm({ ...form, guardian_email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#F3ECE9] space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-[#1F1819] cursor-pointer">
              <input
                type="checkbox"
                checked={form.create_parent_account}
                onChange={(e) =>
                  setForm({
                    ...form,
                    create_parent_account: e.target.checked,
                    parent_password: e.target.checked ? form.parent_password : '',
                  })
                }
                className="mt-0.5 accent-[#9B1621]"
              />
              <span>
                <span className="font-medium">Create Parent Portal login for this guardian &amp; link child automatically</span>
                <span className="block text-[#635758] mt-0.5">
                  If a Parent account with this email already exists, the child is linked automatically even without checking this box.
                </span>
              </span>
            </label>

            {form.create_parent_account && (
              <div className="max-w-sm">
                <label className="block text-xs font-medium text-[#374151] mb-1">
                  Initial Parent Portal Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.parent_password}
                  onChange={(e) => setForm({ ...form, parent_password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
                />
              </div>
            )}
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
            {saving ? 'Enrolling…' : 'Complete Enrolment'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/students')}
            className="px-4 py-2 text-sm text-[#635758] border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

interface StudentDetailResponse {
  student: {
    id: number;
    admission_no: string;
    first_name: string;
    last_name: string;
    dob: string;
    gender: string;
    class_name: string;
    room: string;
    enrolled_on: string;
    notes: string;
  };
  guardians: Array<{ id: number; name: string; relation: string; phone: string; email: string }>;
  attendancePct: number | null;
  totalMarkedDays: number;
  recentAttendance: Array<{ date: string; status: string; note: string }>;
  overallAvg: number | null;
  overallBand: { code: string; label: string } | null;
  learningAreas: Array<{ subject: string; count: number; avgPct: number | null; bandCode: string | null; bandLabel: string | null }>;
  homework: { totalDue: number; doneCount: number };
  reports: Array<{ id: number; year: number; month: number; avg_score: number; band: string; attendance_pct: number; generated_on: string }>;
  fees: { invoiceId: number; invoiceNo: string; total: number; paid: number; balance: number } | null;
}

export function StudentDetailPage({
  studentId,
  user,
  onNavigate,
}: {
  studentId: number;
  user: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');
  const [downloadingReportId, setDownloadingReportId] = useState<number | null>(null);
  const [pdfError, setPdfError] = useState('');

  const searchParams = new URLSearchParams(window.location.search);
  const enrolledParam = searchParams.get('enrolled');
  const parentLinkedParam = searchParams.get('parentLinked') === '1';

  useEffect(() => {
    setLoading(true);
    apiFetch<StudentDetailResponse>(`/api/students/${studentId}`)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  }, [studentId]);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/students')} />;
  if (loading) return <div className="h-64 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!data) return <div className="p-6 bg-white border border-[#E8E1DC] rounded-lg">Child record not found.</div>;

  const { student } = data;
  const canViewFees = user.permissions.includes('fees') && data.fees !== null;

  return (
    <div className="space-y-6">
      {enrolledParam && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm">
          Child enrolled successfully. Assigned admission number: <span className="font-mono font-semibold">{enrolledParam}</span>
          {parentLinkedParam ? ' · Guardian Parent Portal account linked automatically.' : ''}
        </div>
      )}

      <div className="bg-white border border-[#E8E1DC] rounded-lg p-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[#635758]">
            {student.admission_no} · {student.class_name} · {student.room}
          </div>
          <h2 className="font-heading text-2xl font-semibold text-[#1F1819] mt-1">
            {student.first_name} {student.last_name}
          </h2>
          <div className="text-xs text-[#635758] mt-1.5">
            DOB {student.dob} · {student.gender} · Enrolled {student.enrolled_on}
          </div>
          {student.notes && (
            <div className="mt-3 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] rounded px-3 py-1.5 inline-block">
              Note: {student.notes}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/students')}
          className="px-3.5 py-1.5 text-xs font-medium border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
        >
          Back to Directory
        </button>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-4">
          <div className="text-xs text-[#635758]">Attendance Rate</div>
          <div className="text-xl font-mono font-semibold tabular-nums mt-1">
            {data.attendancePct !== null ? `${data.attendancePct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-xs text-[#635758] mt-0.5">{data.totalMarkedDays} marked school days</div>
        </div>
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-4">
          <div className="text-xs text-[#635758]">Assessment Average</div>
          <div className={`text-xl font-mono font-semibold tabular-nums mt-1 ${getBandColorClass(data.overallBand?.code)}`}>
            {data.overallAvg !== null ? `${data.overallAvg.toFixed(1)}%` : '—'}
          </div>
          <div className="text-xs text-[#635758] mt-0.5">
            {data.overallBand ? `${data.overallBand.code} · ${data.overallBand.label}` : 'No scores yet'}
          </div>
        </div>
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-4">
          <div className="text-xs text-[#635758]">Homework Completed</div>
          <div className="text-xl font-mono font-semibold tabular-nums mt-1">
            {data.homework.doneCount} / {data.homework.totalDue}
          </div>
          <div className="text-xs text-[#635758] mt-0.5">Tasks due up to today</div>
        </div>
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-4">
          <div className="text-xs text-[#635758]">Fee Balance</div>
          {canViewFees && data.fees ? (
            <>
              <div className={`text-xl font-mono font-semibold tabular-nums mt-1 ${data.fees.balance > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                {formatTZS(data.fees.balance, true)}
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`/fees/invoice/${data.fees!.invoiceId}`)}
                className="text-xs text-[#9B1621] hover:underline mt-0.5"
              >
                Open Invoice {data.fees.invoiceNo}
              </button>
            </>
          ) : (
            <div className="text-sm text-[#635758] mt-1">Owner access only</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Learning Area Breakdown */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold">Learning Areas</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2">Area</th>
                <th className="text-right font-medium px-4 py-2">Assessments</th>
                <th className="text-right font-medium px-4 py-2">Average</th>
                <th className="text-left font-medium px-5 py-2">Band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {data.learningAreas.map((area) => (
                <tr key={area.subject}>
                  <td className="px-5 py-2.5 font-medium">{area.subject}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{area.count}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {area.avgPct !== null ? `${area.avgPct.toFixed(1)}%` : '—'}
                  </td>
                  <td className={`px-5 py-2.5 text-xs font-medium ${getBandColorClass(area.bandCode)}`}>
                    {area.bandCode ? `${area.bandCode} · ${area.bandLabel}` : 'Not assessed'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Guardians */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold">Guardians</h3>
          </div>
          <div className="divide-y divide-[#F3ECE9]">
            {data.guardians.map((g) => (
              <div key={g.id} className="px-5 py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-[#1F1819]">{g.name}</div>
                  <div className="text-xs text-[#635758]">
                    {g.relation} {g.email ? `· ${g.email}` : ''}
                  </div>
                </div>
                <div className="font-mono text-xs text-[#1F1819]">{g.phone}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Attendance */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold">Recent Attendance</h3>
          </div>
          <div className="divide-y divide-[#F3ECE9] max-h-64 overflow-y-auto">
            {data.recentAttendance.map((att) => (
              <div key={att.date} className="px-5 py-2.5 flex items-center justify-between text-sm">
                <span className="font-mono text-xs text-[#635758]">{att.date}</span>
                <span className={`text-xs font-medium capitalize ${getStatusColorClass(att.status)}`}>
                  {att.status}
                  {att.note ? ` · ${att.note}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Generated Monthly Reports */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold">Monthly Progress Reports</h3>
          </div>
          {pdfError && (
            <div className="px-5 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#B91C1C]">
              {pdfError}
            </div>
          )}
          {data.reports.length === 0 ? (
            <div className="p-5 text-sm text-[#635758]">No monthly reports generated yet.</div>
          ) : (
            <div className="divide-y divide-[#F3ECE9]">
              {data.reports.map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium">
                      {new Date(r.year, r.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </div>
                    <div className="text-xs text-[#635758]">
                      Avg {r.avg_score.toFixed(1)}% ({r.band}) · Att {r.attendance_pct.toFixed(0)}%
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-medium">
                    {user.permissions.includes('reports') && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/reports/${r.id}`)}
                          className="text-[#9B1621] hover:underline"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          disabled={downloadingReportId === r.id}
                          onClick={() => {
                            setPdfError('');
                            setDownloadingReportId(r.id);
                            downloadPdf(
                              `/api/reports/${r.id}.pdf`,
                              `report-${student.admission_no}-${r.year}-${String(r.month).padStart(2, '0')}.pdf`
                            )
                              .catch((err) => {
                                setPdfError(err instanceof Error ? err.message : 'Unable to download report PDF');
                              })
                              .finally(() => setDownloadingReportId(null));
                          }}
                          className="text-[#9B1621] hover:underline disabled:opacity-50"
                        >
                          {downloadingReportId === r.id ? 'Preparing…' : 'PDF'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../lib/api';
import { todayIso } from '../lib/format';
import { ForbiddenView } from '../components/Layout';

type AttendanceStatus = 'present' | 'absent' | 'late' | 'sick';

interface AttendanceRow {
  student_id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  status: AttendanceStatus | null;
  note: string | null;
  guardian_phone: string | null;
}

export function AttendancePage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [classes, setClasses] = useState<Array<{ id: number; name: string }>>([]);
  const [classId, setClassId] = useState<string>('');
  const [date, setDate] = useState<string>(todayIso());
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState('');

  const loadRegister = (targetClassId: string, targetDate: string) => {
    setLoading(true);
    setError('');
    setForbidden('');
    const params = new URLSearchParams();
    if (targetClassId) params.set('class_id', targetClassId);
    if (targetDate) params.set('date', targetDate);

    apiFetch<{
      date: string;
      classId: number;
      classes: Array<{ id: number; name: string }>;
      entries: AttendanceRow[];
    }>(`/api/attendance?${params.toString()}`)
      .then((res) => {
        setClasses(res.classes);
        setClassId(String(res.classId));
        setDate(res.date);
        setRows(
          res.entries.map((e) => ({
            ...e,
            status: e.status || null,
            note: e.note || '',
          }))
        );
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) {
          setForbidden(err.message);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load register');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    loadRegister(sp.get('class_id') || '', sp.get('date') || todayIso());
  }, []);

  if (forbidden) {
    return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;
  }

  const updateRowStatus = (studentId: number, status: AttendanceStatus) => {
    setMessage('');
    setRows((prev) => prev.map((r) => (r.student_id === studentId ? { ...r, status } : r)));
  };

  const updateRowNote = (studentId: number, note: string) => {
    setRows((prev) => prev.map((r) => (r.student_id === studentId ? { ...r, note } : r)));
  };

  const markAllPresent = () => {
    setMessage('');
    setRows((prev) => prev.map((r) => ({ ...r, status: r.status || 'present' })));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const records = rows
        .filter((r) => r.status !== null)
        .map((r) => ({ student_id: r.student_id, status: r.status, note: r.note || '' }));

      const res = await apiFetch<{ savedCount: number; queuedMessages: number }>('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({
          class_id: Number(classId),
          date,
          records,
        }),
      });
      setMessage(
        `Saved ${res.savedCount} register entries for ${date}.${
          res.queuedMessages > 0
            ? ` Queued ${res.queuedMessages} absence SMS draft${res.queuedMessages === 1 ? '' : 's'} in the Parent Outbox for review.`
            : ''
        }`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to save attendance');
      }
    } finally {
      setSaving(false);
    }
  };

  const counts = {
    present: rows.filter((r) => r.status === 'present').length,
    absent: rows.filter((r) => r.status === 'absent').length,
    late: rows.filter((r) => r.status === 'late').length,
    sick: rows.filter((r) => r.status === 'sick').length,
    unmarked: rows.filter((r) => r.status === null).length,
  };

  const statuses: Array<{ value: AttendanceStatus; label: string; activeClass: string }> = [
    { value: 'present', label: 'Present', activeClass: 'bg-[#15803D] text-white border-[#15803D]' },
    { value: 'absent', label: 'Absent', activeClass: 'bg-[#B91C1C] text-white border-[#B91C1C]' },
    { value: 'late', label: 'Late', activeClass: 'bg-[#B45309] text-white border-[#B45309]' },
    { value: 'sick', label: 'Sick', activeClass: 'bg-[#991B1B] text-white border-[#991B1B]' },
  ];

  return (
    <div className="space-y-5">
      {/* Top filter + quick action bar */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] text-[#635758] mb-1">Class</label>
            <select
              value={classId}
              onChange={(e) => loadRegister(e.target.value, date)}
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
            <label className="block text-[11px] text-[#635758] mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => loadRegister(classId, e.target.value)}
              className="px-3 py-1.5 text-sm bg-white border border-[#DDD3CC] rounded-md"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={markAllPresent}
            className="px-3.5 py-2 text-xs font-medium bg-[#FAF8F6] border border-[#DDD3CC] rounded-md hover:bg-[#F3ECE9] whitespace-nowrap"
          >
            Mark Unmarked Present
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019] disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Saving…' : 'Save Register'}
          </button>
        </div>
      </div>

      {/* Live summary strip */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg px-5 py-3 flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#635758]">Total: </span>
          <span className="font-mono font-semibold tabular-nums">{rows.length}</span>
        </div>
        <div>
          <span className="text-[#15803D] font-medium">Present: </span>
          <span className="font-mono font-semibold tabular-nums">{counts.present}</span>
        </div>
        <div>
          <span className="text-[#B91C1C] font-medium">Absent: </span>
          <span className="font-mono font-semibold tabular-nums">{counts.absent}</span>
        </div>
        <div>
          <span className="text-[#B45309] font-medium">Late: </span>
          <span className="font-mono font-semibold tabular-nums">{counts.late}</span>
        </div>
        <div>
          <span className="text-[#991B1B] font-medium">Sick: </span>
          <span className="font-mono font-semibold tabular-nums">{counts.sick}</span>
        </div>
        <div>
          <span className="text-[#635758]">Unmarked: </span>
          <span className="font-mono font-semibold tabular-nums">{counts.unmarked}</span>
        </div>
      </div>

      {message && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm flex flex-wrap items-center justify-between gap-2">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => onNavigate('/notifications')}
            className="text-xs font-semibold underline"
          >
            Review Parent Outbox
          </button>
        </div>
      )}

      {error && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Fast register table */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Child</th>
                <th className="text-left font-medium px-4 py-2.5">Status</th>
                <th className="text-left font-medium px-5 py-2.5">Note (optional)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-[#635758]">
                    Loading class register…
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.student_id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-2.5">
                      <div className="font-medium text-[#1F1819]">
                        {row.first_name} {row.last_name}
                      </div>
                      <div className="text-[11px] font-mono text-[#635758]">{row.admission_no}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="inline-flex border border-[#DDD3CC] rounded-md overflow-hidden bg-[#FBF9F7]">
                        {statuses.map((st, idx) => {
                          const active = row.status === st.value;
                          return (
                            <button
                              key={st.value}
                              type="button"
                              onClick={() => updateRowStatus(row.student_id, st.value)}
                              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                idx > 0 ? 'border-l border-[#DDD3CC]' : ''
                              } ${
                                active
                                  ? st.activeClass
                                  : 'bg-white text-[#374151] hover:bg-[#F3ECE9]'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-2.5">
                      <input
                        type="text"
                        value={row.note || ''}
                        onChange={(e) => updateRowNote(row.student_id, e.target.value)}
                        placeholder="e.g. Arrived 08:25"
                        className="w-full max-w-xs px-2.5 py-1 text-xs border border-[#DDD3CC] rounded bg-white"
                      />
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

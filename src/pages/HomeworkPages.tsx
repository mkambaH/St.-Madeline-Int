import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../lib/api';
import { getStatusColorClass, todayIso } from '../lib/format';
import { ForbiddenView } from '../components/Layout';

interface HomeworkRow {
  id: number;
  class_name: string;
  subject: string;
  title: string;
  assigned_on: string;
  due_on: string;
  teacher_name: string | null;
  total_rows: number;
  done_rows: number;
}

export function HomeworkListPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [items, setItems] = useState<HomeworkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');

  useEffect(() => {
    apiFetch<{ homework: HomeworkRow[] }>('/api/homework')
      .then((res) => setItems(res.homework))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#635758]">Track class homework tasks and per-child completion.</p>
        <button
          type="button"
          onClick={() => onNavigate('/homework/new')}
          className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019]"
        >
          Set Homework
        </button>
      </div>

      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Task</th>
                <th className="text-left font-medium px-4 py-2.5">Class</th>
                <th className="text-left font-medium px-4 py-2.5">Learning Area</th>
                <th className="text-left font-medium px-4 py-2.5">Due Date</th>
                <th className="text-left font-medium px-5 py-2.5 w-52">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#635758]">
                    Loading homework…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#635758]">
                    No homework tasks assigned yet.
                  </td>
                </tr>
              ) : (
                items.map((hw) => {
                  const pct = hw.total_rows > 0 ? Math.round((hw.done_rows / hw.total_rows) * 100) : 0;
                  return (
                    <tr key={hw.id} className="hover:bg-[#FBF9F7]">
                      <td className="px-5 py-3 font-medium">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/homework/${hw.id}`)}
                          className="text-[#9B1621] hover:underline text-left"
                        >
                          {hw.title}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-[#635758]">{hw.class_name}</td>
                      <td className="px-4 py-3 text-[#1F1819]">{hw.subject}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#635758]">{hw.due_on}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-[#F3ECE9] rounded-sm overflow-hidden">
                            <div className="h-full bg-[#9B1621]" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs font-mono tabular-nums w-16 text-right">
                            {hw.done_rows}/{hw.total_rows}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function HomeworkNewPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [classes, setClasses] = useState<Array<{ id: number; name: string }>>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [form, setForm] = useState({
    class_id: '',
    subject: 'Numeracy',
    title: '',
    instructions: '',
    assigned_on: todayIso(),
    due_on: todayIso(),
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ classes: Array<{ id: number; name: string }>; learningAreas: string[] }>('/api/homework').then(
      (res) => {
        setClasses(res.classes);
        setAreas(res.learningAreas);
        setForm((f) => ({
          ...f,
          class_id: res.classes[0] ? String(res.classes[0].id) : '',
          subject: res.learningAreas[0] || 'Numeracy',
        }));
      }
    );
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiFetch<{ id: number }>('/api/homework', {
        method: 'POST',
        body: JSON.stringify({ ...form, class_id: Number(form.class_id) }),
      });
      onNavigate(`/homework/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create homework');
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl bg-white border border-[#E8E1DC] rounded-lg p-6">
      <h2 className="font-heading text-xl font-semibold text-[#1F1819]">Set Homework</h2>
      <p className="text-xs text-[#635758] mt-1">
        Creates a pending completion row for every active child in the selected class.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid grid-cols-2 gap-4">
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
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">Title</label>
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Sound Practice D–G"
            className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#374151] mb-1">Parent & Child Instructions</label>
          <textarea
            rows={3}
            value={form.instructions}
            onChange={(e) => setForm({ ...form, instructions: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Assigned Date</label>
            <input
              type="date"
              required
              value={form.assigned_on}
              onChange={(e) => setForm({ ...form, assigned_on: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1">Due Date</label>
            <input
              type="date"
              required
              value={form.due_on}
              onChange={(e) => setForm({ ...form, due_on: e.target.value })}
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
            {saving ? 'Assigning…' : 'Set Homework'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/homework')}
            className="px-4 py-2 text-sm text-[#635758] border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export function HomeworkDetailPage({
  homeworkId,
  onNavigate,
}: {
  homeworkId: number;
  onNavigate: (path: string) => void;
}) {
  const [task, setTask] = useState<{
    id: number;
    title: string;
    class_name: string;
    subject: string;
    instructions: string;
    assigned_on: string;
    due_on: string;
  } | null>(null);
  const [entries, setEntries] = useState<
    Array<{ student_id: number; admission_no: string; first_name: string; last_name: string; status: string; note: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [forbidden, setForbidden] = useState('');

  useEffect(() => {
    setLoading(true);
    apiFetch<{ task: typeof task; entries: typeof entries }>(`/api/homework/${homeworkId}`)
      .then((res) => {
        setTask(res.task);
        setEntries(res.entries);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  }, [homeworkId]);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/homework')} />;
  if (loading) return <div className="h-64 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />;
  if (!task) return <div className="p-6 bg-white border border-[#E8E1DC] rounded-lg">Homework task not found.</div>;

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      await apiFetch(`/api/homework/${homeworkId}/status`, {
        method: 'POST',
        body: JSON.stringify({ entries }),
      });
      setMessage('Homework completion updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-[#635758]">
            {task.class_name} · {task.subject} · Due {task.due_on}
          </div>
          <h2 className="font-heading text-xl font-semibold text-[#1F1819] mt-0.5">{task.title}</h2>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/homework')}
            className="px-3.5 py-2 text-xs font-medium border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
          >
            Back
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019]"
          >
            {saving ? 'Saving…' : 'Save Completion'}
          </button>
        </div>
      </div>

      {message && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <h3 className="font-heading text-base font-semibold text-[#1F1819]">Instructions</h3>
          <p className="text-sm text-[#374151] mt-2 leading-relaxed">
            {task.instructions || 'No additional instructions recorded.'}
          </p>
          <div className="text-xs text-[#635758] mt-4 pt-3 border-t border-[#F3ECE9]">
            Assigned: {task.assigned_on} · Due: {task.due_on}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Child</th>
                <th className="text-left font-medium px-5 py-2.5 w-44">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {entries.map((entry) => (
                <tr key={entry.student_id} className="hover:bg-[#FBF9F7]">
                  <td className="px-5 py-2.5">
                    <div className="font-medium text-[#1F1819]">
                      {entry.first_name} {entry.last_name}
                    </div>
                    <div className="text-[11px] font-mono text-[#635758]">{entry.admission_no}</div>
                  </td>
                  <td className="px-5 py-2.5">
                    <select
                      value={entry.status}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEntries((prev) =>
                          prev.map((row) => (row.student_id === entry.student_id ? { ...row, status: val } : row))
                        );
                      }}
                      className={`w-full px-2.5 py-1.5 text-xs font-medium border border-[#DDD3CC] rounded bg-white ${getStatusColorClass(
                        entry.status
                      )}`}
                    >
                      <option value="pending">Pending</option>
                      <option value="done">Done</option>
                      <option value="partial">Partial</option>
                      <option value="not done">Not done</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

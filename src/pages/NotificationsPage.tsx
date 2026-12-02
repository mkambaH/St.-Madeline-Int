import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../lib/api';
import { getStatusColorClass } from '../lib/format';
import { ForbiddenView } from '../components/Layout';

interface NotificationRow {
  id: number;
  student_id: number | null;
  first_name: string | null;
  last_name: string | null;
  class_name: string | null;
  channel: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  trigger: string;
  created_at: string;
  sent_at: string | null;
}

export function NotificationsPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [classes, setClasses] = useState<Array<{ id: number; name: string }>>([]);
  const [students, setStudents] = useState<
    Array<{ id: number; first_name: string; last_name: string; class_name: string; guardian_phone: string | null }>
  >([]);
  const [targetType, setTargetType] = useState<'student' | 'class'>('student');
  const [targetId, setTargetId] = useState('');
  const [subject, setSubject] = useState('School Update');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('');
  const [forbidden, setForbidden] = useState('');

  const load = () => {
    setLoading(true);
    apiFetch<{
      notifications: NotificationRow[];
      classes: Array<{ id: number; name: string }>;
      students: Array<{ id: number; first_name: string; last_name: string; class_name: string; guardian_phone: string | null }>;
    }>('/api/notifications')
      .then((res) => {
        setNotifications(res.notifications);
        setClasses(res.classes);
        setStudents(res.students);
        if (!targetId) {
          setTargetId(res.students[0] ? String(res.students[0].id) : '');
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (forbidden) return <ForbiddenView message={forbidden} onBack={() => onNavigate('/')} />;

  const queuedCount = notifications.filter((n) => n.status === 'queued').length;
  const sentCount = notifications.filter((n) => n.status === 'sent').length;

  const handleQueueMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setBanner('');
    try {
      const res = await apiFetch<{ queued: number }>('/api/notifications', {
        method: 'POST',
        body: JSON.stringify({
          target_type: targetType,
          target_id: Number(targetId),
          subject,
          body,
        }),
      });
      setBody('');
      setBanner(`Queued ${res.queued} SMS draft${res.queued === 1 ? '' : 's'} in the Outbox. Review and click Send to release.`);
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleSendOne = async (id: number) => {
    setBusy(true);
    setBanner('');
    try {
      await apiFetch(`/api/notifications/${id}/send`, { method: 'POST' });
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleBulkSend = async () => {
    setBusy(true);
    setBanner('');
    try {
      const res = await apiFetch<{ sentCount: number; failedCount: number }>('/api/notifications/send-bulk', {
        method: 'POST',
      });
      setBanner(`Released ${res.sentCount} queued SMS message${res.sentCount === 1 ? '' : 's'} via SMS gateway stub.`);
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E8E1DC] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6 text-sm">
          <div>
            <span className="text-[#635758]">Queued for review: </span>
            <span className="font-mono font-semibold tabular-nums text-[#B45309]">{queuedCount}</span>
          </div>
          <div>
            <span className="text-[#635758]">Sent: </span>
            <span className="font-mono font-semibold tabular-nums text-[#15803D]">{sentCount}</span>
          </div>
          <span className="text-xs text-[#635758]">Nothing auto-sends · SMS Gateway Stubbed</span>
        </div>

        <button
          type="button"
          disabled={busy || queuedCount === 0}
          onClick={handleBulkSend}
          className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] disabled:opacity-50"
        >
          Send All Queued ({queuedCount})
        </button>
      </div>

      {banner && (
        <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-sm">
          {banner}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Compose box */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <h2 className="font-heading text-base font-semibold text-[#1F1819]">Compose Parent SMS</h2>
          <p className="text-xs text-[#635758] mt-0.5">
            Drafts land in the Outbox as Queued until explicitly released.
          </p>

          <form onSubmit={handleQueueMessage} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Audience</label>
              <div className="grid grid-cols-2 border border-[#DDD3CC] rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setTargetType('student');
                    setTargetId(students[0] ? String(students[0].id) : '');
                  }}
                  className={`py-1.5 text-xs font-medium ${
                    targetType === 'student' ? 'bg-[#9B1621] text-white' : 'bg-white text-[#374151]'
                  }`}
                >
                  Single Child
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetType('class');
                    setTargetId(classes[0] ? String(classes[0].id) : '');
                  }}
                  className={`py-1.5 text-xs font-medium border-l border-[#DDD3CC] ${
                    targetType === 'class' ? 'bg-[#9B1621] text-white' : 'bg-white text-[#374151]'
                  }`}
                >
                  Whole Class
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">
                {targetType === 'student' ? 'Child' : 'Class'}
              </label>
              <select
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md bg-white"
              >
                {targetType === 'student'
                  ? students.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.first_name} {s.last_name} ({s.class_name})
                      </option>
                    ))
                  : classes.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Subject</label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">SMS Body</label>
              <textarea
                required
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a clear message for the guardian…"
                className="w-full px-3 py-2 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 px-4 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019]"
            >
              Queue Message in Outbox
            </button>
          </form>
        </div>

        {/* Outbox table */}
        <div className="lg:col-span-2 bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h2 className="font-heading text-base font-semibold text-[#1F1819]">Message Outbox</h2>
          </div>
          <div className="divide-y divide-[#F3ECE9]">
            {loading ? (
              <div className="p-6 text-sm text-[#635758]">Loading outbox…</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-sm text-[#635758]">Outbox is empty.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#1F1819]">{n.subject}</span>
                      <span className="text-[#635758]">·</span>
                      <span className="text-[#635758]">{n.trigger}</span>
                      <span className="text-[#635758]">·</span>
                      <span className="font-mono text-[#635758]">{n.recipient}</span>
                      {n.first_name && (
                        <>
                          <span className="text-[#635758]">·</span>
                          <span className="text-[#635758]">
                            {n.first_name} {n.last_name} ({n.class_name})
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-[#374151] mt-1">{n.body}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`text-xs font-medium capitalize ${getStatusColorClass(n.status)}`}>
                      {n.status}
                    </span>
                    {n.status === 'queued' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSendOne(n.id)}
                        className="px-3 py-1 text-xs font-medium bg-[#FAF8F6] border border-[#DDD3CC] rounded hover:bg-[#F3ECE9]"
                      >
                        Send
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

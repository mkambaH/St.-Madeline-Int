import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch, type UserSession } from '../lib/api';
import { ForbiddenView } from '../components/Layout';

interface LinkedStudent {
  student_id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  class_name: string;
  relation: string;
}

interface StudentOption {
  id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  class_name: string;
}

interface StaffRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  roleLabel: string;
  active: number;
  assigned_classes: string | null;
  linkedStudents?: LinkedStudent[];
}

interface ClassRow {
  id: number;
  name: string;
  age_group: string;
  room: string;
  teacher_id: number | null;
  teacher_name: string | null;
}

interface TeachingRow {
  id: number;
  user_id: number;
  user_name: string;
  role: string;
  class_id: number;
  class_name: string;
  subject: string;
}

export function UsersPage({
  currentUser,
  onNavigate,
}: {
  currentUser: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [allStudents, setAllStudents] = useState<StudentOption[]>([]);
  const [teaching, setTeaching] = useState<TeachingRow[]>([]);
  const [learningAreas, setLearningAreas] = useState<string[]>([]);
  const [roles, setRoles] = useState<Array<{ value: string; label: string }>>([]);

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    phone: '+255 ',
    role: 'teacher',
    password: '',
  });
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [studentSearch, setStudentSearch] = useState('');

  const [editingParent, setEditingParent] = useState<StaffRow | null>(null);
  const [editStudentIds, setEditStudentIds] = useState<number[]>([]);
  const [editSearch, setEditSearch] = useState('');
  const [savingKids, setSavingKids] = useState(false);

  const [newAssign, setNewAssign] = useState({
    user_id: '',
    class_id: '',
    subject: 'Numeracy',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [forbidden, setForbidden] = useState('');

  const load = () => {
    setLoading(true);
    apiFetch<{
      users: StaffRow[];
      classes: ClassRow[];
      allStudents: StudentOption[];
      teachingAssignments: TeachingRow[];
      learningAreas: string[];
      roles: Array<{ value: string; label: string }>;
    }>('/api/users')
      .then((res) => {
        setUsers(res.users);
        setClasses(res.classes);
        setAllStudents(res.allStudents || []);
        setTeaching(res.teachingAssignments);
        setLearningAreas(res.learningAreas);
        setRoles(res.roles);

        const defaultTeacher = res.users.find((u) => u.active === 1 && (u.role === 'teacher' || u.role === 'class_teacher'));
        setNewAssign((prev) => ({
          user_id: prev.user_id || (defaultTeacher ? String(defaultTeacher.id) : ''),
          class_id: prev.class_id || (res.classes[0] ? String(res.classes[0].id) : ''),
          subject: prev.subject || res.learningAreas[0] || 'Numeracy',
        }));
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

  const toggleCreateStudent = (studentId: number) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const toggleEditStudent = (studentId: number) => {
    setEditStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (newUser.role === 'parent' && selectedStudentIds.length === 0) {
      setError('Select at least one child to tie to this parent account.');
      return;
    }
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          ...newUser,
          student_ids: newUser.role === 'parent' ? selectedStudentIds : [],
        }),
      });
      setNewUser({ name: '', email: '', phone: '+255 ', role: 'teacher', password: '' });
      setSelectedStudentIds([]);
      setStudentSearch('');
      setMessage(newUser.role === 'parent' ? 'Parent account created and linked to child(ren).' : 'Account created.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    }
  };

  const openEditKids = (target: StaffRow) => {
    setEditingParent(target);
    setEditStudentIds((target.linkedStudents || []).map((s) => s.student_id));
    setEditSearch('');
    setError('');
    setMessage('');
  };

  const handleSaveKids = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingParent) return;
    setSavingKids(true);
    setError('');
    setMessage('');
    try {
      await apiFetch(`/api/users/${editingParent.id}/children`, {
        method: 'PUT',
        body: JSON.stringify({ student_ids: editStudentIds }),
      });
      setMessage(`Updated linked children for ${editingParent.name}.`);
      setEditingParent(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update linked children');
    } finally {
      setSavingKids(false);
    }
  };

  const handleToggleActive = async (target: StaffRow) => {
    setError('');
    setMessage('');
    try {
      await apiFetch(`/api/users/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: target.active === 1 ? 0 : 1 }),
      });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleClassTeacherChange = async (classId: number, teacherId: string) => {
    setError('');
    await apiFetch(`/api/classes/${classId}/teacher`, {
      method: 'PATCH',
      body: JSON.stringify({ teacher_id: teacherId ? Number(teacherId) : null }),
    });
    setMessage('Updated class teacher assignment.');
    load();
  };

  const handleAddTeaching = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    await apiFetch('/api/users/teaching', {
      method: 'POST',
      body: JSON.stringify({
        user_id: Number(newAssign.user_id),
        class_id: Number(newAssign.class_id),
        subject: newAssign.subject,
      }),
    });
    setMessage('Added subject teaching assignment.');
    load();
  };

  const handleRemoveTeaching = async (id: number) => {
    await apiFetch(`/api/users/teaching/${id}`, { method: 'DELETE' });
    load();
  };

  const activeTeachers = users.filter(
    (u) => u.active === 1 && ['class_teacher', 'teacher', 'admin', 'owner'].includes(u.role)
  );

  const filteredCreateStudents = allStudents.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return `${s.first_name} ${s.last_name} ${s.admission_no} ${s.class_name}`.toLowerCase().includes(q);
  });

  const filteredEditStudents = allStudents.filter((s) => {
    const q = editSearch.trim().toLowerCase();
    if (!q) return true;
    return `${s.first_name} ${s.last_name} ${s.admission_no} ${s.class_name}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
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

      {/* Accounts Directory + Create Account */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h2 className="font-heading text-base font-semibold text-[#1F1819]">Staff & Parent Accounts</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
                <tr>
                  <th className="text-left font-medium px-5 py-2.5">Name</th>
                  <th className="text-left font-medium px-4 py-2.5">Role</th>
                  <th className="text-left font-medium px-4 py-2.5">Class / Linked Kids</th>
                  <th className="text-left font-medium px-4 py-2.5">Status</th>
                  <th className="text-right font-medium px-5 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3ECE9]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-6 text-center text-[#635758]">
                      Loading accounts…
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    const kids = u.linkedStudents || [];
                    return (
                      <tr key={u.id}>
                        <td className="px-5 py-3">
                          <div className="font-medium text-[#1F1819]">{u.name}</div>
                          <div className="text-[11px] font-mono text-[#635758]">{u.email}</div>
                        </td>
                        <td className="px-4 py-3 text-[#374151]">{u.roleLabel}</td>
                        <td className="px-4 py-3 text-xs text-[#635758]">
                          {u.role === 'parent' ? (
                            kids.length > 0 ? (
                              <div>
                                <span className="font-medium text-[#1F1819] tabular-nums">
                                  {kids.length} {kids.length === 1 ? 'child' : 'children'}:
                                </span>{' '}
                                {kids.map((k) => `${k.first_name} ${k.last_name} (${k.class_name})`).join(', ')}
                              </div>
                            ) : (
                              <span className="text-[#B45309]">No children linked</span>
                            )
                          ) : (
                            u.assigned_classes || '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          {u.active === 1 ? (
                            <span className="text-[#15803D]">Active</span>
                          ) : (
                            <span className="text-[#B91C1C]">Inactive</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {u.role === 'parent' && (
                              <button
                                type="button"
                                onClick={() => openEditKids(u)}
                                className="px-2.5 py-1 text-xs border border-[#DDD3CC] rounded hover:bg-[#FBF9F7] text-[#9B1621] font-medium whitespace-nowrap"
                              >
                                Edit Kids
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isSelf}
                              title={isSelf ? 'Cannot deactivate your own account' : undefined}
                              onClick={() => handleToggleActive(u)}
                              className="px-2.5 py-1 text-xs border border-[#DDD3CC] rounded hover:bg-[#FBF9F7] disabled:opacity-40 whitespace-nowrap"
                            >
                              {u.active === 1 ? 'Deactivate' : 'Reactivate'}
                            </button>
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

        {/* Create Account Form */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <h3 className="font-heading text-base font-semibold text-[#1F1819]">Create User Account</h3>
          <form onSubmit={handleCreateUser} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Full Name</label>
              <input
                required
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Email</label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Phone</label>
              <input
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Access Role</label>
              <select
                value={newUser.role}
                onChange={(e) => {
                  const roleVal = e.target.value;
                  setNewUser({ ...newUser, role: roleVal });
                  if (roleVal !== 'parent') {
                    setSelectedStudentIds([]);
                    setStudentSearch('');
                  }
                }}
                className="w-full px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md bg-white"
              >
                {roles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {newUser.role === 'parent' && (
              <div className="border border-[#E8E1DC] rounded-md p-3 bg-[#FAF8F6] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#1F1819]">
                    Tie to Children ({selectedStudentIds.length} selected)
                  </label>
                </div>
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search child name or admission no…"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#DDD3CC] rounded"
                />
                <div className="max-h-40 overflow-y-auto divide-y divide-[#EFE7E2] bg-white border border-[#E8E1DC] rounded">
                  {filteredCreateStudents.length === 0 ? (
                    <div className="p-2.5 text-xs text-[#635758]">No matching students.</div>
                  ) : (
                    filteredCreateStudents.map((st) => {
                      const checked = selectedStudentIds.includes(st.id);
                      return (
                        <label
                          key={st.id}
                          className="flex items-center gap-2 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-[#FBF9F7]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCreateStudent(st.id)}
                            className="accent-[#9B1621]"
                          />
                          <span className="flex-1 text-[#1F1819]">
                            {st.first_name} {st.last_name}{' '}
                            <span className="text-[#635758]">· {st.class_name}</span>
                          </span>
                          <span className="font-mono text-[11px] text-[#635758]">{st.admission_no}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Initial Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 px-4 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019]"
            >
              Create Account
            </button>
          </form>
        </div>
      </div>

      {/* Edit Parent Linked Children Modal */}
      {editingParent && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E1DC] rounded-lg max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading text-lg font-semibold text-[#1F1819]">
                  Linked Children — {editingParent.name}
                </h3>
                <p className="text-xs text-[#635758] mt-0.5">
                  This parent will only see attendance, assessments, homework, and reports for checked children.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingParent(null)}
                className="text-xs text-[#635758] hover:text-[#1F1819] px-2 py-1"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveKids} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={editSearch}
                  onChange={(e) => setEditSearch(e.target.value)}
                  placeholder="Filter children by name, class, or admission no…"
                  className="flex-1 px-3 py-1.5 text-xs border border-[#DDD3CC] rounded-md"
                />
                <span className="text-xs font-mono text-[#635758] tabular-nums whitespace-nowrap">
                  {editStudentIds.length} selected
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-[#F3ECE9] border border-[#E8E1DC] rounded-md">
                {filteredEditStudents.map((st) => (
                  <label
                    key={st.id}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-[#FBF9F7]"
                  >
                    <input
                      type="checkbox"
                      checked={editStudentIds.includes(st.id)}
                      onChange={() => toggleEditStudent(st.id)}
                      className="accent-[#9B1621]"
                    />
                    <span className="flex-1 font-medium text-[#1F1819]">
                      {st.first_name} {st.last_name}{' '}
                      <span className="font-normal text-[#635758]">· {st.class_name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#635758]">{st.admission_no}</span>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingParent(null)}
                  className="px-3.5 py-1.5 text-xs font-medium border border-[#DDD3CC] rounded-md hover:bg-[#FBF9F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingKids}
                  className="px-4 py-1.5 text-xs font-medium bg-[#9B1621] text-white rounded-md hover:bg-[#781019] disabled:opacity-50"
                >
                  {savingKids ? 'Saving…' : 'Save Linked Children'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Class Teacher & Subject Teaching Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Class Teacher Assignment */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold text-[#1F1819]">Class Teacher Assignments</h3>
          </div>
          <div className="divide-y divide-[#F3ECE9]">
            {classes.map((cls) => (
              <div key={cls.id} className="px-5 py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-medium text-[#1F1819]">{cls.name}</div>
                  <div className="text-xs text-[#635758]">
                    {cls.age_group} · {cls.room}
                  </div>
                </div>
                <select
                  value={cls.teacher_id ? String(cls.teacher_id) : ''}
                  onChange={(e) => handleClassTeacherChange(cls.id, e.target.value)}
                  className="px-3 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
                >
                  <option value="">Unassigned</option>
                  {activeTeachers.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name} ({t.roleLabel})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Subject Teacher Assignments (`teaching` table) */}
        <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#F3ECE9]">
            <h3 className="font-heading text-base font-semibold text-[#1F1819]">
              Subject Teaching Assignments
            </h3>
            <p className="text-xs text-[#635758] mt-0.5">
              Controls which classes and learning areas Subject Teachers can assess and grade.
            </p>
          </div>
          <form onSubmit={handleAddTeaching} className="px-5 py-3 border-b border-[#F3ECE9] bg-[#FBF9F7] flex flex-wrap gap-2">
            <select
              value={newAssign.user_id}
              onChange={(e) => setNewAssign({ ...newAssign, user_id: e.target.value })}
              className="px-2.5 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
            >
              {activeTeachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              value={newAssign.class_id}
              onChange={(e) => setNewAssign({ ...newAssign, class_id: e.target.value })}
              className="px-2.5 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={newAssign.subject}
              onChange={(e) => setNewAssign({ ...newAssign, subject: e.target.value })}
              className="px-2.5 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
            >
              {learningAreas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium bg-[#9B1621] text-white rounded hover:bg-[#781019]"
            >
              Assign
            </button>
          </form>

          <div className="divide-y divide-[#F3ECE9]">
            {teaching.length === 0 ? (
              <div className="p-5 text-xs text-[#635758]">No subject teaching assignments configured.</div>
            ) : (
              teaching.map((t) => (
                <div key={t.id} className="px-5 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-[#1F1819]">{t.user_name}</span>
                    <span className="text-[#635758]">
                      {' '}
                      · {t.class_name} · {t.subject}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveTeaching(t.id)}
                    className="text-[#B91C1C] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

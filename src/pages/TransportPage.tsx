import React, { useEffect, useState } from 'react';
import { ApiError, apiFetch, type UserSession } from '../lib/api';
import { todayIso } from '../lib/format';
import { ForbiddenView } from '../components/Layout';

interface RouteInfo {
  id: number;
  name: string;
  vehicle: string;
  capacity: number;
  driver_name: string | null;
  driver_phone: string | null;
}

interface ManifestRow {
  student_id: number;
  admission_no: string;
  first_name: string;
  last_name: string;
  class_name: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
}

export function TransportPage({
  user,
  onNavigate,
}: {
  user: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [manifest, setManifest] = useState<ManifestRow[]>([]);
  const [allStudents, setAllStudents] = useState<
    Array<{ id: number; first_name: string; last_name: string; class_name: string }>
  >([]);
  const [addStudentId, setAddStudentId] = useState('');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState('');

  const load = (rId?: string, d = date) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (rId) params.set('route_id', rId);
    if (d) params.set('date', d);
    apiFetch<{
      date: string;
      routes: RouteInfo[];
      selectedRouteId: number | null;
      manifest: ManifestRow[];
      allStudents: Array<{ id: number; first_name: string; last_name: string; class_name: string }>;
    }>(`/api/transport?${params.toString()}`)
      .then((res) => {
        setRoutes(res.routes);
        setSelectedRouteId(res.selectedRouteId ? String(res.selectedRouteId) : '');
        setDate(res.date);
        setManifest(res.manifest);
        setAllStudents(res.allStudents);
        if (!addStudentId && res.allStudents[0]) {
          setAddStudentId(String(res.allStudents[0].id));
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

  const activeRoute = routes.find((r) => String(r.id) === selectedRouteId);
  const canAssign = user.permissions.includes('users');

  const logBoarding = async (studentId: number, direction: 'pickup' | 'dropoff') => {
    const res = await apiFetch<{ at_time: string }>('/api/transport/logs', {
      method: 'POST',
      body: JSON.stringify({
        route_id: Number(selectedRouteId),
        student_id: studentId,
        date,
        direction,
      }),
    });
    setManifest((prev) =>
      prev.map((row) =>
        row.student_id === studentId
          ? {
              ...row,
              pickup_time: direction === 'pickup' ? res.at_time : row.pickup_time,
              dropoff_time: direction === 'dropoff' ? res.at_time : row.dropoff_time,
            }
          : row
      )
    );
  };

  const handleAssignStudent = async (action: 'add' | 'remove', stId: number) => {
    await apiFetch('/api/transport/assign', {
      method: 'POST',
      body: JSON.stringify({
        route_id: Number(selectedRouteId),
        student_id: stId,
        action,
      }),
    });
    load(selectedRouteId, date);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E8E1DC] rounded-lg p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] text-[#635758] mb-1">Route</label>
            <select
              value={selectedRouteId}
              onChange={(e) => load(e.target.value, date)}
              className="px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md bg-white"
            >
              {routes.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#635758] mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => load(selectedRouteId, e.target.value)}
              className="px-3 py-1.5 text-sm border border-[#DDD3CC] rounded-md"
            />
          </div>
        </div>

        {activeRoute && (
          <div className="text-xs text-[#635758]">
            <span className="font-medium text-[#1F1819]">{activeRoute.vehicle}</span> · Driver:{' '}
            {activeRoute.driver_name || 'Unassigned'} · {manifest.length} / {activeRoute.capacity} seats
          </div>
        )}
      </div>

      {canAssign && selectedRouteId && allStudents.length > 0 && (
        <div className="bg-white border border-[#E8E1DC] rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-[#1F1819]">Add Child to Route Manifest</div>
          <div className="flex items-center gap-2">
            <select
              value={addStudentId}
              onChange={(e) => setAddStudentId(e.target.value)}
              className="px-3 py-1.5 text-xs border border-[#DDD3CC] rounded bg-white"
            >
              {allStudents.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.first_name} {s.last_name} ({s.class_name})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleAssignStudent('add', Number(addStudentId))}
              className="px-3 py-1.5 text-xs font-medium bg-[#9B1621] text-white rounded hover:bg-[#781019]"
            >
              Add to Route
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Child</th>
                <th className="text-left font-medium px-4 py-2.5">Class</th>
                <th className="text-left font-medium px-4 py-2.5">Guardian Contact</th>
                <th className="text-left font-medium px-4 py-2.5">Morning Pickup</th>
                <th className="text-left font-medium px-5 py-2.5">Afternoon Drop-off</th>
                {canAssign && <th className="text-right font-medium px-5 py-2.5">Route</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#635758]">
                    Loading manifest…
                  </td>
                </tr>
              ) : manifest.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-[#635758]">
                    No children assigned to this route.
                  </td>
                </tr>
              ) : (
                manifest.map((row) => (
                  <tr key={row.student_id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#1F1819]">
                        {row.first_name} {row.last_name}
                      </div>
                      <div className="text-[11px] font-mono text-[#635758]">{row.admission_no}</div>
                    </td>
                    <td className="px-4 py-3 text-[#635758]">{row.class_name}</td>
                    <td className="px-4 py-3 text-xs">
                      <div>{row.guardian_name || '—'}</div>
                      <div className="font-mono text-[#635758]">{row.guardian_phone || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => logBoarding(row.student_id, 'pickup')}
                        className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                          row.pickup_time
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                            : 'bg-white border-[#DDD3CC] text-[#1F1819] hover:bg-[#FBF9F7]'
                        }`}
                      >
                        {row.pickup_time ? `Boarded · ${row.pickup_time}` : 'Log Boarding'}
                      </button>
                    </td>
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => logBoarding(row.student_id, 'dropoff')}
                        className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                          row.dropoff_time
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#15803D]'
                            : 'bg-white border-[#DDD3CC] text-[#1F1819] hover:bg-[#FBF9F7]'
                        }`}
                      >
                        {row.dropoff_time ? `Dropped · ${row.dropoff_time}` : 'Log Drop-off'}
                      </button>
                    </td>
                    {canAssign && (
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleAssignStudent('remove', row.student_id)}
                          className="text-xs text-[#B91C1C] hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    )}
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

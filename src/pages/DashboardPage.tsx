import React, { useEffect, useState } from 'react';
import { apiFetch, downloadPdf, type UserSession } from '../lib/api';
import { formatTZS, getStatusColorClass } from '../lib/format';

interface DashboardData {
  role: string;
  today: string;
  attendanceDate?: string;
  kpis: {
    rollCount: number;
    attendanceRate: number | null;
    collected: number | null;
    outstanding: number | null;
  };
  classBreakdown: Array<{
    id: number;
    name: string;
    ageGroup: string;
    teacherName: string | null;
    rollCount: number;
    markedCount: number;
    presentCount: number;
    attendancePct: number | null;
  }>;
  absentToday: Array<{
    student_id: number;
    first_name: string;
    last_name: string;
    admission_no: string;
    class_name: string;
    status: string;
    note: string;
    guardian_phone: string | null;
  }>;
  largestBalances: Array<{
    invoice_id: number;
    invoice_no: string;
    student_id: number;
    first_name: string;
    last_name: string;
    class_name: string;
    balance: number;
  }>;
  recentReceipts: Array<{
    id: number;
    receipt_no: string;
    amount: number;
    method: string;
    paid_on: string;
    first_name: string;
    last_name: string;
    class_name: string;
  }>;
  openHomework: Array<{
    id: number;
    class_name: string;
    subject: string;
    title: string;
    due_on: string;
    total_rows: number;
    done_rows: number;
  }>;
  driverRoutes?: Array<{
    id: number;
    name: string;
    vehicle: string;
    capacity: number;
    assigned_count: number;
  }>;
  todayTransportCounts?: Array<{ direction: string; cnt: number }>;
}

export function DashboardPage({
  user,
  onNavigate,
}: {
  user: UserSession;
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white border border-[#E8E1DC] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-[#FECACA] rounded-lg p-6 text-sm text-[#B91C1C]">
        {error || 'Dashboard data unavailable'}
      </div>
    );
  }

  const isOwner = user.permissions.includes('fees');
  const isDriver = user.role === 'driver';

  if (isDriver) {
    const route = data.driverRoutes?.[0];
    const pickupCnt = data.todayTransportCounts?.find((t) => t.direction === 'pickup')?.cnt || 0;
    const dropoffCnt = data.todayTransportCounts?.find((t) => t.direction === 'dropoff')?.cnt || 0;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
            <div className="text-xs text-[#635758]">Assigned Children</div>
            <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#1F1819]">
              {data.kpis.rollCount}
            </div>
          </div>
          <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
            <div className="text-xs text-[#635758]">Boarded Today</div>
            <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#15803D]">
              {pickupCnt}
            </div>
          </div>
          <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
            <div className="text-xs text-[#635758]">Dropped Off Today</div>
            <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#1F1819]">
              {dropoffCnt}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E8E1DC] rounded-lg p-6">
          <h2 className="font-heading text-lg font-semibold text-[#1F1819]">Your Bus Route</h2>
          {route ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-[#635758]">
                <div className="font-medium text-[#1F1819]">{route.name}</div>
                <div className="mt-1">
                  {route.vehicle} · Capacity {route.capacity} seats
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/transport')}
                className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019]"
              >
                Open Route Manifest
              </button>
            </div>
          ) : (
            <p className="text-sm text-[#635758] mt-2">No bus route is currently assigned to your account.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">Active Roll</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#1F1819]">
            {data.kpis.rollCount}
          </div>
          <div className="text-xs text-[#635758] mt-1">Children enrolled</div>
        </div>

        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">
            Attendance ({data.attendanceDate || data.today})
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#9B1621]">
            {data.kpis.attendanceRate !== null ? `${data.kpis.attendanceRate.toFixed(1)}%` : '—'}
          </div>
          <div className="text-xs text-[#635758] mt-1">Present + late of marked</div>
        </div>

        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">Fees Collected</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#15803D]">
            {isOwner && data.kpis.collected !== null
              ? formatTZS(data.kpis.collected, true)
              : 'Owner only'}
          </div>
          <div className="text-xs text-[#635758] mt-1">
            {isOwner ? 'Current term receipts' : 'Restricted to School Owner'}
          </div>
        </div>

        <div className="bg-white border border-[#E8E1DC] rounded-lg p-5">
          <div className="text-xs text-[#635758]">Fees Outstanding</div>
          <div className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[#B45309]">
            {isOwner && data.kpis.outstanding !== null
              ? formatTZS(data.kpis.outstanding, true)
              : 'Owner only'}
          </div>
          <div className="text-xs text-[#635758] mt-1">
            {isOwner ? 'Computed from invoices' : 'Restricted to School Owner'}
          </div>
        </div>
      </div>

      {/* Quick primary workflow action for class teachers / admins */}
      {user.permissions.includes('attendance') && (
        <div className="bg-white border border-[#E8E1DC] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[#1F1819]">Daily Class Attendance Register</div>
            <div className="text-xs text-[#635758] mt-0.5">
              Mark today’s register ({data.today}) in one save and queue parent absence notices.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/attendance')}
            className="px-4 py-2 bg-[#9B1621] text-white text-sm font-medium rounded-md hover:bg-[#781019] whitespace-nowrap"
          >
            Mark Today’s Register
          </button>
        </div>
      )}

      {/* Class table with attendance bars */}
      <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F3ECE9] flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold text-[#1F1819]">
            Classes & Attendance ({data.attendanceDate})
          </h2>
          {user.permissions.includes('students.read') && (
            <button
              type="button"
              onClick={() => onNavigate('/students')}
              className="text-xs font-medium text-[#9B1621] hover:underline"
            >
              View Directory
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FBF9F7] border-b border-[#E8E1DC] text-xs text-[#635758]">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Class</th>
                <th className="text-left font-medium px-4 py-2.5">Class Teacher</th>
                <th className="text-right font-medium px-4 py-2.5">Roll</th>
                <th className="text-right font-medium px-4 py-2.5">Present / Marked</th>
                <th className="text-left font-medium px-5 py-2.5 w-48">Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE9]">
              {data.classBreakdown.map((cls) => {
                const pct = cls.attendancePct ?? 0;
                const barColor = pct >= 85 ? 'bg-[#15803D]' : pct >= 70 ? 'bg-[#B45309]' : 'bg-[#B91C1C]';
                return (
                  <tr key={cls.id} className="hover:bg-[#FBF9F7]">
                    <td className="px-5 py-3 font-medium text-[#1F1819]">
                      {cls.name} <span className="text-xs font-normal text-[#635758]">· {cls.ageGroup}</span>
                    </td>
                    <td className="px-4 py-3 text-[#635758]">{cls.teacherName || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{cls.rollCount}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {cls.presentCount} / {cls.markedCount}
                    </td>
                    <td className="px-5 py-3">
                      {cls.attendancePct !== null ? (
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-[#F3ECE9] rounded-sm overflow-hidden">
                            <div className={`h-full ${barColor}`} style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                          <span className="font-mono text-xs tabular-nums w-12 text-right">
                            {cls.attendancePct.toFixed(0)}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#635758]">Unmarked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two-column operational grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Absent / Sick list */}
        {user.permissions.includes('attendance') && (
          <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F3ECE9] flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-[#1F1819]">
                Absent & Sick ({data.attendanceDate})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('/notifications')}
                className="text-xs font-medium text-[#9B1621] hover:underline"
              >
                Open Outbox
              </button>
            </div>
            {data.absentToday.length === 0 ? (
              <div className="p-5 text-sm text-[#635758]">No absences recorded on {data.attendanceDate}.</div>
            ) : (
              <div className="divide-y divide-[#F3ECE9]">
                {data.absentToday.map((item) => (
                  <div key={item.student_id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/students/${item.student_id}`)}
                        className="font-medium text-[#1F1819] hover:underline text-left"
                      >
                        {item.first_name} {item.last_name}
                      </button>
                      <div className="text-xs text-[#635758] truncate">
                        {item.class_name} · {item.guardian_phone || 'No phone'}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                    <span className={`text-xs font-medium capitalize shrink-0 ${getStatusColorClass(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Open Homework */}
        {user.permissions.includes('homework') && (
          <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F3ECE9] flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-[#1F1819]">Recent Homework</h2>
              <button
                type="button"
                onClick={() => onNavigate('/homework')}
                className="text-xs font-medium text-[#9B1621] hover:underline"
              >
                All Tasks
              </button>
            </div>
            {data.openHomework.length === 0 ? (
              <div className="p-5 text-sm text-[#635758]">No homework tasks assigned to your classes yet.</div>
            ) : (
              <div className="divide-y divide-[#F3ECE9]">
                {data.openHomework.map((hw) => (
                  <div key={hw.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/homework/${hw.id}`)}
                        className="font-medium text-[#1F1819] hover:underline text-left truncate block"
                      >
                        {hw.title}
                      </button>
                      <div className="text-xs text-[#635758]">
                        {hw.class_name} · {hw.subject} · Due {hw.due_on}
                      </div>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#635758] shrink-0">
                      {hw.done_rows}/{hw.total_rows} done
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Owner-only Largest Balances */}
        {isOwner && (
          <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F3ECE9] flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold text-[#1F1819]">Largest Fee Balances</h2>
              <button
                type="button"
                onClick={() => onNavigate('/fees')}
                className="text-xs font-medium text-[#9B1621] hover:underline"
              >
                Fee Ledger
              </button>
            </div>
            {data.largestBalances.length === 0 ? (
              <div className="p-5 text-sm text-[#635758]">All issued invoices are fully paid.</div>
            ) : (
              <div className="divide-y divide-[#F3ECE9]">
                {data.largestBalances.map((row) => (
                  <div key={row.invoice_id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/fees/invoice/${row.invoice_id}`)}
                        className="font-medium text-[#1F1819] hover:underline text-left"
                      >
                        {row.first_name} {row.last_name}
                      </button>
                      <div className="text-xs text-[#635758]">
                        {row.class_name} · {row.invoice_no}
                      </div>
                    </div>
                    <span className="font-mono text-sm font-medium tabular-nums text-[#B45309]">
                      {formatTZS(row.balance, true)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Owner-only Recent Receipts */}
        {isOwner && (
          <div className="bg-white border border-[#E8E1DC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F3ECE9]">
              <h2 className="font-heading text-base font-semibold text-[#1F1819]">Recent Receipts</h2>
            </div>
            {data.recentReceipts.length === 0 ? (
              <div className="p-5 text-sm text-[#635758]">No payments recorded yet.</div>
            ) : (
              <div className="divide-y divide-[#F3ECE9]">
                {data.recentReceipts.map((rcp) => (
                  <div key={rcp.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-[#1F1819]">
                        {rcp.first_name} {rcp.last_name}
                      </div>
                      <div className="text-xs text-[#635758]">
                        {rcp.receipt_no} · {rcp.method} · {rcp.paid_on}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-medium tabular-nums text-[#15803D]">
                        {formatTZS(rcp.amount, true)}
                      </div>
                      <div className="flex items-center justify-end gap-2.5 mt-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/fees/receipt/${rcp.id}`)}
                          className="text-[#9B1621] hover:underline"
                        >
                          View Receipt
                        </button>
                        <button
                          type="button"
                          disabled={downloadingReceiptId === rcp.id}
                          onClick={() => {
                            setDownloadingReceiptId(rcp.id);
                            downloadPdf(`/api/fees/receipt/${rcp.id}.pdf`, `receipt-${rcp.receipt_no}.pdf`)
                              .catch((err) => {
                                setError(err instanceof Error ? err.message : 'Unable to download receipt PDF');
                              })
                              .finally(() => setDownloadingReceiptId(null));
                          }}
                          className="text-[#9B1621] hover:underline disabled:opacity-50"
                        >
                          {downloadingReceiptId === rcp.id ? 'Preparing…' : 'PDF'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CalendarCheck, Check, FileBarChart } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { AuthUser, ClassItem, StudentItem, TeacherItem } from '../../types/college.ts';

interface AttendanceRecord {
  id: number;
  entityId: number;
  date: string;
  status: string;
  remarks: string;
}

interface MonthlyReportRow {
  id: number;
  code: string;
  name: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
  total: number;
  percentage: number;
}

export function AttendanceModule({ user }: { user: AuthUser }) {
  const [entityType, setEntityType] = useState<'student' | 'teacher'>('student');
  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [statusMap, setStatusMap] = useState<Record<number, { status: string; remarks: string }>>({});
  const [studentSelfRecords, setStudentSelfRecords] = useState<AttendanceRecord[]>([]);
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReportRow[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      if (user.role === 'student') {
        const res = await authFetch('/api/attendance');
        const json = await res.json();
        if (res.ok) setStudentSelfRecords(json.records ?? []);
        return;
      }

      const [cRes, sRes, tRes] = await Promise.all([
        authFetch('/api/classes'),
        authFetch('/api/students'),
        authFetch('/api/teachers'),
      ]);
      const cJson = await cRes.json();
      const sJson = await sRes.json();
      const tJson = await tRes.json();
      setClasses(cJson.classes ?? []);
      setStudents(sJson.students ?? []);
      setTeachers(tJson.teachers ?? []);
      if (cJson.classes?.[0]) setSelectedClassId(String(cJson.classes[0].id));
    })();
  }, [user.role]);

  useEffect(() => {
    if (user.role === 'student') return;
    if (viewMode === 'daily') {
      (async () => {
        const params = new URLSearchParams({ entityType, date });
        if (entityType === 'student' && selectedClassId) params.set('classId', selectedClassId);
        const res = await authFetch(`/api/attendance?${params.toString()}`);
        const json = await res.json();
        if (res.ok) {
          const map: Record<number, { status: string; remarks: string }> = {};
          (json.records as AttendanceRecord[] ?? []).forEach((r) => {
            map[r.entityId] = { status: r.status, remarks: r.remarks };
          });
          setStatusMap(map);
        }
      })();
    } else {
      (async () => {
        const params = new URLSearchParams({ entityType, month });
        if (entityType === 'student' && selectedClassId) params.set('classId', selectedClassId);
        const res = await authFetch(`/api/attendance/monthly-report?${params.toString()}`);
        const json = await res.json();
        if (res.ok) setMonthlyReport(json.report ?? []);
      })();
    }
  }, [entityType, viewMode, date, month, selectedClassId, user.role]);

  const classStudents = students.filter(
    (s) => s.status === 'Active' && (!selectedClassId || String(s.classId) === selectedClassId),
  );

  const handleSaveAttendance = async () => {
    setErr('');
    setMsg('');
    const list = entityType === 'student' ? classStudents : teachers;
    const entries = list.map((item) => ({
      entityId: item.id,
      classId: entityType === 'student' ? Number(selectedClassId) : null,
      status: statusMap[item.id]?.status ?? 'Present',
      remarks: statusMap[item.id]?.remarks ?? '',
    }));

    const res = await authFetch('/api/attendance/mark', {
      method: 'POST',
      body: JSON.stringify({
        entityType,
        date,
        classId: entityType === 'student' ? Number(selectedClassId) : null,
        entries,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to save attendance.');
      return;
    }
    setMsg('Attendance saved successfully.');
  };

  if (user.role === 'student') {
    const presentCount = studentSelfRecords.filter((r) => r.status === 'Present').length;
    const total = studentSelfRecords.length;
    const pct = total > 0 ? Math.round((presentCount / total) * 100) : 100;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">My Attendance Record</h2>
            <p className="text-sm text-slate-500">Overall attendance rate: {pct}% ({presentCount}/{total} days)</p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Date</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-left font-medium">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {studentSelfRecords.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono-num text-xs">{r.date}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{r.status}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{r.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const rowsToMark = entityType === 'student' ? classStudents : teachers;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Attendance Register & Monthly Reports</h2>
          <p className="text-sm text-slate-500">Mark daily attendance and monitor monthly attendance percentages.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'daily' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              Daily Marking
            </button>
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <FileBarChart className="h-3.5 w-3.5" />
              Monthly Report
            </button>
          </div>

          {user.role === 'admin' && (
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setEntityType('student')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  entityType === 'student' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Students
              </button>
              <button
                type="button"
                onClick={() => setEntityType('teacher')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  entityType === 'teacher' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Teachers
              </button>
            </div>
          )}
        </div>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          {entityType === 'student' && (
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.section} · {c.academicGroup})
                </option>
              ))}
            </select>
          )}
          {viewMode === 'daily' ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
            />
          )}
        </div>

        {viewMode === 'daily' && (
          <button
            type="button"
            onClick={handleSaveAttendance}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Check className="h-4 w-4" />
            Save Attendance
          </button>
        )}
      </div>

      {viewMode === 'daily' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">ID / Roll No</th>
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-left font-medium">Attendance Status</th>
                <th className="px-4 py-3 text-left font-medium">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rowsToMark.map((item) => {
                const code = 'rollNumber' in item ? item.rollNumber : item.employeeCode;
                const current = statusMap[item.id]?.status ?? 'Present';
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono-num text-xs text-slate-700">{code}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{item.fullName}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {(['Present', 'Absent', 'Late', 'Leave'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              setStatusMap((prev) => ({
                                ...prev,
                                [item.id]: { status: st, remarks: prev[item.id]?.remarks ?? '' },
                              }))
                            }
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold border transition-colors ${
                              current === st
                                ? st === 'Present'
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : st === 'Absent'
                                  ? 'bg-red-600 text-white border-red-600'
                                  : st === 'Late'
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-slate-700 text-white border-slate-700'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        placeholder="Optional note..."
                        value={statusMap[item.id]?.remarks ?? ''}
                        onChange={(e) =>
                          setStatusMap((prev) => ({
                            ...prev,
                            [item.id]: { status: current, remarks: e.target.value },
                          }))
                        }
                        className="w-full max-w-xs rounded-md border border-slate-200 px-2.5 py-1 text-xs"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">ID / Roll No</th>
                <th className="px-4 py-3 text-left font-medium">Name</th>
                <th className="px-4 py-3 text-right font-medium">Present</th>
                <th className="px-4 py-3 text-right font-medium">Absent</th>
                <th className="px-4 py-3 text-right font-medium">Late</th>
                <th className="px-4 py-3 text-right font-medium">Leave</th>
                <th className="px-4 py-3 text-right font-medium">Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyReport.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono-num text-xs text-slate-600">{r.code}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.name}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-emerald-700">{r.present}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-red-700">{r.absent}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-amber-700">{r.late}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-slate-600">{r.leave}</td>
                  <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900">{r.percentage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

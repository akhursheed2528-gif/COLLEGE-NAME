import { useEffect, useState } from 'react';
import { Bell, Calendar, CheckCircle2, CreditCard, GraduationCap, KeyRound, Shield, Users } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { t } from '../../lib/i18n.ts';
import { formatPKR, type AuthUser, type ExamItem, type Lang, type NoticeItem } from '../../types/college.ts';

interface DashboardData {
  stats: {
    totalStudents: number;
    totalTeachers: number;
    totalClasses: number;
    studentPresentToday: number;
    studentMarkedToday: number;
    teacherPresentToday: number;
    teacherMarkedToday: number;
    totalFeeCollected: number;
    totalPendingFee: number;
  };
  upcomingExams: ExamItem[];
  notices: NoticeItem[];
  classBreakdown: Array<{
    id: number;
    label: string;
    studentCount: number;
    monthlyTuitionFee: number;
  }>;
  studentSummary: {
    pendingFee: number;
    paidFee: number;
    attendancePercent: number;
    totalClassesAttended: number;
    totalAttendanceDays: number;
  } | null;
}

export function DashboardView({
  user,
  lang,
  onNavigate,
}: {
  user: AuthUser;
  lang: Lang;
  onNavigate: (tab: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authFetch('/api/dashboard');
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white p-5 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const { stats, upcomingExams, notices, classBreakdown, studentSummary } = data;
  const studentAttRate =
    stats.studentMarkedToday > 0
      ? Math.round((stats.studentPresentToday / stats.studentMarkedToday) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      {user.role === 'student' && studentSummary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>My Attendance Rate</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900">
              {studentSummary.attendancePercent}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {studentSummary.totalClassesAttended} of {studentSummary.totalAttendanceDays} days present
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Fee Paid</span>
              <CreditCard className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono-num text-emerald-800">
              {formatPKR(studentSummary.paidFee)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Verified college receipts</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Pending Fee Dues</span>
              <CreditCard className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono-num text-amber-700">
              {formatPKR(studentSummary.pendingFee)}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="mt-1 text-xs font-medium text-emerald-700 hover:underline"
            >
              View Fee Challans
            </button>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Academic Results</span>
              <GraduationCap className="h-4 w-4 text-slate-700" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{upcomingExams.length} Exams</p>
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="mt-1 text-xs font-medium text-emerald-700 hover:underline"
            >
              View Result Cards
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>{t(lang, 'totalStudents')}</span>
              <GraduationCap className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900">{stats.totalStudents}</p>
            <p className="mt-1 text-xs text-slate-500">Across {stats.totalClasses} class sections</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>{t(lang, 'totalTeachers')}</span>
              <Users className="h-4 w-4 text-slate-700" />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900">{stats.totalTeachers}</p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.teacherPresentToday}/{stats.teacherMarkedToday || stats.totalTeachers} present today
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>{t(lang, 'todayAttendance')}</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900">{studentAttRate}%</p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.studentPresentToday} present of {stats.studentMarkedToday} marked
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>{user.role === 'admin' ? t(lang, 'feeCollected') : 'Upcoming Exams'}</span>
              <CreditCard className="h-4 w-4 text-amber-600" />
            </div>
            {user.role === 'admin' ? (
              <>
                <p className="mt-2 text-2xl font-bold font-mono-num text-emerald-800">
                  {formatPKR(stats.totalFeeCollected)}
                </p>
                <p className="mt-1 text-xs text-amber-700 font-mono-num">
                  Pending: {formatPKR(stats.totalPendingFee)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900">{upcomingExams.length}</p>
                <p className="mt-1 text-xs text-slate-500">Active & scheduled terms</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Middle Split: Class Enrollment & Fee Structure + Examinations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Class Strength & Tuition Structure
              </h3>
              <p className="text-xs text-slate-500">Pre-9th through 12th (2nd Year) · PKR Monthly Tuition</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('classes')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 whitespace-nowrap"
            >
              Manage Classes
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 text-left font-medium">Class · Section · Group</th>
                  <th className="px-6 py-3 text-right font-medium">Students</th>
                  <th className="px-6 py-3 text-right font-medium">Monthly Tuition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classBreakdown.map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-3 font-medium text-slate-900">{cls.label}</td>
                    <td className="px-6 py-3 text-right font-mono-num text-slate-700">{cls.studentCount}</td>
                    <td className="px-6 py-3 text-right font-mono-num text-slate-700">
                      {formatPKR(cls.monthlyTuitionFee)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-emerald-700" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {t(lang, 'upcomingExams')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('exams')}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Open
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {upcomingExams.length === 0 ? (
                <p className="p-5 text-xs text-slate-500">No examinations scheduled.</p>
              ) : (
                upcomingExams.map((ex) => (
                  <div key={ex.id} className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-slate-900">{ex.title}</p>
                    <p className="mt-1 text-xs text-slate-500 font-mono-num">
                      {ex.examType} · {ex.startDate} to {ex.endDate} · {ex.status}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-600" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {t(lang, 'latestNotices')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notices')}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                All Notices
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {notices.map((n) => (
                <div key={n.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.content}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {n.audience} · {n.priority} · <span className="font-mono-num">{n.publishedDate}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SecurityUser {
  id: number;
  email: string;
  username: string;
  fullName: string;
  role: string;
  isActive: boolean;
  hasPassword: boolean;
  lastLoginAt: string | null;
}

interface ActivityLogRow {
  id: number;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  details: string;
  createdAt: string;
}

export function SecurityModule() {
  const [users, setUsers] = useState<SecurityUser[]>([]);
  const [logs, setLogs] = useState<ActivityLogRow[]>([]);
  const [subTab, setSubTab] = useState<'users' | 'logs'>('users');
  const [resetTarget, setResetTarget] = useState<SecurityUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = async () => {
    try {
      const [uRes, lRes] = await Promise.all([
        authFetch('/api/auth/security/users'),
        authFetch('/api/auth/security/activity-logs'),
      ]);
      const uJson = await uRes.json();
      const lJson = await lRes.json();
      if (uRes.ok) setUsers(uJson.users ?? []);
      if (lRes.ok) setLogs(lJson.logs ?? []);
    } catch {
      setErr('Unable to load security logs.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setErr('');
    setMsg('');
    const res = await authFetch('/api/auth/security/reset-user-password', {
      method: 'POST',
      body: JSON.stringify({ userId: resetTarget.id, newPassword }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to reset password.');
      return;
    }
    setMsg(json.message);
    setResetTarget(null);
    setNewPassword('');
    loadData();
  };

  const toggleActive = async (u: SecurityUser) => {
    await authFetch(`/api/auth/security/users/${u.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Security, Accounts & Activity Log</h2>
          <p className="text-sm text-slate-500">Manage role-based credentials, reset passwords, and inspect audit trails.</p>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            User Accounts ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'logs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Activity Log ({logs.length})
          </button>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      {subTab === 'users' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Name & Email</th>
                <th className="px-4 py-3 text-left font-medium">Username</th>
                <th className="px-4 py-3 text-left font-medium">Role</th>
                <th className="px-4 py-3 text-left font-medium">Password</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{u.fullName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono-num text-xs text-slate-700">{u.username}</td>
                  <td className="px-4 py-3 capitalize text-xs font-semibold text-slate-700">{u.role}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {u.hasPassword ? 'Configured (scrypt)' : 'Not Set / Google'}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">
                    <span className={u.isActive ? 'text-emerald-700' : 'text-red-700'}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setNewPassword('');
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <KeyRound className="h-3 w-3" />
                      Set Password
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(u)}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {u.isActive ? 'Disable' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Timestamp</th>
                <th className="px-4 py-3 text-left font-medium">Actor</th>
                <th className="px-4 py-3 text-left font-medium">Module</th>
                <th className="px-4 py-3 text-left font-medium">Action</th>
                <th className="px-4 py-3 text-left font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono-num text-xs text-slate-500 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-900">{l.actorName}</span>{' '}
                    <span className="text-slate-500">({l.actorRole})</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{l.module}</td>
                  <td className="px-4 py-3 font-mono-num text-xs font-semibold text-slate-800">{l.action}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-emerald-700" />
              <h3 className="font-display text-base font-bold text-slate-900">
                Set Password for {resetTarget.fullName}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Username: <span className="font-mono-num font-semibold">{resetTarget.username}</span> ({resetTarget.role})
            </p>
            <input
              type="password"
              required
              minLength={6}
              placeholder="Enter new password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Save Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Banknote, CalendarClock, Plus, Printer, Trash2, UserPlus } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { formatPKR, type AuthUser, type CollegeSettings, type TeacherItem } from '../../types/college.ts';
import { PrintModal, SalarySlipPrint } from '../PrintDocuments.tsx';

interface LeaveRow {
  id: number;
  teacherId: number;
  teacherName: string;
  fromDate: string;
  toDate: string;
  leaveType: string;
  reason: string;
  status: string;
}

interface SlipRow {
  id: number;
  teacherId: number;
  teacherName: string;
  employeeCode: string;
  designation: string;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  status: string;
  paidDate: string;
}

export function TeachersModule({
  user,
  settings,
}: {
  user: AuthUser;
  settings: CollegeSettings | null;
}) {
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveRow[]>([]);
  const [slips, setSlips] = useState<SlipRow[]>([]);
  const [subTab, setSubTab] = useState<'directory' | 'leaves' | 'payroll'>('directory');
  const [showAddTeacher, setShowAddTeacher] = useState(false);
  const [showAddLeave, setShowAddLeave] = useState(false);
  const [showGenerateSlip, setShowGenerateSlip] = useState(false);
  const [printSlip, setPrintSlip] = useState<SlipRow | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [teacherForm, setTeacherForm] = useState({
    employeeCode: `DUI-FAC-${Math.floor(110 + Math.random() * 800)}`,
    fullName: '',
    cnic: '',
    phone: '',
    email: '',
    qualification: '',
    designation: 'Lecturer',
    department: 'Science',
    monthlySalary: '65000',
  });

  const [leaveForm, setLeaveForm] = useState({
    teacherId: '',
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    leaveType: 'Casual',
    reason: '',
  });

  const [slipForm, setSlipForm] = useState({
    teacherId: '',
    month: new Date().toISOString().slice(0, 7),
    allowances: '0',
    deductions: '0',
    status: 'Paid',
  });

  const loadData = async () => {
    try {
      const res = await authFetch('/api/teachers');
      const json = await res.json();
      if (res.ok) {
        setTeachers(json.teachers ?? []);
        setLeaves(json.leaves ?? []);
        setSlips(json.salarySlips ?? []);
        if (json.teachers?.[0]) {
          setLeaveForm((p) => ({ ...p, teacherId: p.teacherId || String(json.teachers[0].id) }));
          setSlipForm((p) => ({ ...p, teacherId: p.teacherId || String(json.teachers[0].id) }));
        }
      }
    } catch {
      setErr('Failed to load staff records.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const res = await authFetch('/api/teachers', {
      method: 'POST',
      body: JSON.stringify({
        ...teacherForm,
        monthlySalary: Number(teacherForm.monthlySalary) || 55000,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to add teacher.');
      return;
    }
    setShowAddTeacher(false);
    setMsg('Faculty member added.');
    loadData();
  };

  const handleDeleteTeacher = async (id: number) => {
    const res = await authFetch(`/api/teachers/${id}`, { method: 'DELETE' });
    if (res.ok) loadData();
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/teacher-leaves', {
      method: 'POST',
      body: JSON.stringify({
        ...leaveForm,
        teacherId: Number(leaveForm.teacherId),
      }),
    });
    if (res.ok) {
      setShowAddLeave(false);
      setMsg('Leave request submitted.');
      loadData();
    }
  };

  const handleLeaveDecision = async (id: number, status: 'Approved' | 'Rejected') => {
    await authFetch(`/api/teacher-leaves/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    loadData();
  };

  const handleGenerateSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/salary-slips', {
      method: 'POST',
      body: JSON.stringify({
        teacherId: Number(slipForm.teacherId),
        month: slipForm.month,
        allowances: Number(slipForm.allowances) || 0,
        deductions: Number(slipForm.deductions) || 0,
        status: slipForm.status,
      }),
    });
    if (res.ok) {
      setShowGenerateSlip(false);
      setMsg('Salary slip generated.');
      loadData();
    }
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Teachers & Staff Management</h2>
          <p className="text-sm text-slate-500">
            Faculty qualifications, assigned subjects, leave tracking, and monthly PKR salary slips.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'directory', label: 'Faculty Directory' },
                { id: 'leaves', label: 'Leave Requests' },
                { id: 'payroll', label: 'Salary Slips' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  subTab === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isAdmin && subTab === 'directory' && (
            <button
              type="button"
              onClick={() => setShowAddTeacher(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              Add Faculty
            </button>
          )}
          {subTab === 'leaves' && (
            <button
              type="button"
              onClick={() => setShowAddLeave(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <CalendarClock className="h-4 w-4" />
              Apply Leave
            </button>
          )}
          {isAdmin && subTab === 'payroll' && (
            <button
              type="button"
              onClick={() => setShowGenerateSlip(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <Banknote className="h-4 w-4" />
              Issue Salary Slip
            </button>
          )}
        </div>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      {subTab === 'directory' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Faculty & Code</th>
                <th className="px-4 py-3 text-left font-medium">Qualification & Dept</th>
                <th className="px-4 py-3 text-left font-medium">Assigned Classes / Subjects</th>
                <th className="px-4 py-3 text-left font-medium">Contact & CNIC</th>
                <th className="px-4 py-3 text-right font-medium">Monthly Salary</th>
                {isAdmin && <th className="px-4 py-3 text-right font-medium">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teachers.map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{tr.fullName}</p>
                    <p className="text-xs font-mono-num text-slate-500">
                      {tr.employeeCode} · {tr.designation}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-slate-800">{tr.qualification}</p>
                    <p className="text-slate-500">{tr.department}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                    {tr.assignedSubjects && tr.assignedSubjects.length > 0
                      ? tr.assignedSubjects.map((s) => `${s.name} (${s.classLabel})`).join(' · ')
                      : 'No subjects assigned'}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono-num text-slate-600">
                    <p>{tr.phone}</p>
                    <p className="text-slate-400">{tr.cnic}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num font-semibold text-slate-900">
                    {formatPKR(tr.monthlySalary)}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteTeacher(tr.id)}
                        className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        aria-label="Delete teacher"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'leaves' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Teacher</th>
                <th className="px-4 py-3 text-left font-medium">Type</th>
                <th className="px-4 py-3 text-left font-medium">Dates</th>
                <th className="px-4 py-3 text-left font-medium">Reason</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right font-medium">Approval</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{l.teacherName}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{l.leaveType}</td>
                  <td className="px-4 py-3 font-mono-num text-xs text-slate-600">
                    {l.fromDate} to {l.toDate}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{l.reason}</td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    <span
                      className={
                        l.status === 'Approved'
                          ? 'text-emerald-700'
                          : l.status === 'Rejected'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }
                    >
                      {l.status}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right space-x-2">
                      {l.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l.id, 'Approved')}
                            className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l.id, 'Rejected')}
                            className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-700"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'payroll' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Faculty Member</th>
                <th className="px-4 py-3 text-left font-medium">Month</th>
                <th className="px-4 py-3 text-right font-medium">Basic Salary</th>
                <th className="px-4 py-3 text-right font-medium">Allowances</th>
                <th className="px-4 py-3 text-right font-medium">Deductions</th>
                <th className="px-4 py-3 text-right font-medium">Net Salary</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {slips.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{s.teacherName}</p>
                    <p className="font-mono-num text-xs text-slate-500">{s.employeeCode}</p>
                  </td>
                  <td className="px-4 py-3 font-mono-num text-xs">{s.month}</td>
                  <td className="px-4 py-3 text-right font-mono-num">{formatPKR(s.basicSalary)}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-emerald-700">+{formatPKR(s.allowances)}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-red-700">-{formatPKR(s.deductions)}</td>
                  <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900">
                    {formatPKR(s.netSalary)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700">{s.status}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPrintSlip(s)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Slip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Teacher Modal */}
      {showAddTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddTeacher}
            className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Add Faculty / Staff Member</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                required
                placeholder="Employee Code (DUI-FAC-107)"
                value={teacherForm.employeeCode}
                onChange={(e) => setTeacherForm({ ...teacherForm, employeeCode: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
              <input
                required
                placeholder="Full Name"
                value={teacherForm.fullName}
                onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                required
                placeholder="CNIC (35202-1234567-1)"
                value={teacherForm.cnic}
                onChange={(e) => setTeacherForm({ ...teacherForm, cnic: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
              <input
                required
                placeholder="Phone"
                value={teacherForm.phone}
                onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
              <input
                required
                type="email"
                placeholder="Official Email"
                value={teacherForm.email}
                onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                required
                placeholder="Qualification (e.g. M.Phil Physics)"
                value={teacherForm.qualification}
                onChange={(e) => setTeacherForm({ ...teacherForm, qualification: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                required
                placeholder="Designation"
                value={teacherForm.designation}
                onChange={(e) => setTeacherForm({ ...teacherForm, designation: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                required
                placeholder="Department"
                value={teacherForm.department}
                onChange={(e) => setTeacherForm({ ...teacherForm, department: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                required
                type="number"
                placeholder="Monthly Salary (PKR)"
                value={teacherForm.monthlySalary}
                onChange={(e) => setTeacherForm({ ...teacherForm, monthlySalary: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono-num sm:col-span-2"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddTeacher(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Faculty
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Apply Leave Modal */}
      {showAddLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSubmitLeave}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Submit Leave Application</h3>
            {isAdmin && (
              <select
                value={leaveForm.teacherId}
                onChange={(e) => setLeaveForm({ ...leaveForm, teacherId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={leaveForm.fromDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={leaveForm.toDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <select
              value={leaveForm.leaveType}
              onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="Casual">Casual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Earned">Earned Leave</option>
            </select>
            <textarea
              required
              rows={3}
              placeholder="Reason for leave..."
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddLeave(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Submit Leave
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Issue Salary Slip Modal */}
      {showGenerateSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleGenerateSlip}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Generate Faculty Salary Slip</h3>
            <select
              value={slipForm.teacherId}
              onChange={(e) => setSlipForm({ ...slipForm, teacherId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {teachers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.fullName} ({formatPKR(t.monthlySalary)})
                </option>
              ))}
            </select>
            <input
              type="month"
              required
              value={slipForm.month}
              onChange={(e) => setSlipForm({ ...slipForm, month: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Allowances (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={slipForm.allowances}
                  onChange={(e) => setSlipForm({ ...slipForm, allowances: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Deductions (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={slipForm.deductions}
                  onChange={(e) => setSlipForm({ ...slipForm, deductions: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGenerateSlip(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Issue Salary Slip
              </button>
            </div>
          </form>
        </div>
      )}

      {printSlip && (
        <PrintModal title="Faculty Salary Slip" onClose={() => setPrintSlip(null)}>
          <SalarySlipPrint slip={printSlip} settings={settings} />
        </PrintModal>
      )}
    </div>
  );
}

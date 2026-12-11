import { useEffect, useState } from 'react';
import { ArrowUpRight, FileText, IdCard, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import {
  formatPKR,
  type AuthUser,
  type ClassItem,
  type CollegeSettings,
  type StudentItem,
} from '../../types/college.ts';
import { LeavingCertificatePrint, PrintModal, StudentIdCardPrint } from '../PrintDocuments.tsx';

export function StudentsModule({
  user,
  settings,
}: {
  user: AuthUser;
  settings: CollegeSettings | null;
}) {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('Active');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [promoteTargetClass, setPromoteTargetClass] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StudentItem | null>(null);
  const [printMode, setPrintMode] = useState<{ type: 'id' | 'leaving'; student: StudentItem } | null>(null);
  const [leavingModal, setLeavingModal] = useState<StudentItem | null>(null);
  const [leavingReason, setLeavingReason] = useState('Completed studies / Transfer requested');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    rollNumber: '',
    fullName: '',
    bFormCnic: '',
    dateOfBirth: '2010-01-15',
    gender: 'Male',
    guardianName: '',
    guardianCnic: '',
    guardianPhone: '',
    address: '',
    classId: '',
    monthlyDiscount: '0',
    scholarshipName: '',
    photoUrl: '',
  });

  const loadData = async () => {
    try {
      const [sRes, cRes] = await Promise.all([authFetch('/api/students'), authFetch('/api/classes')]);
      const sJson = await sRes.json();
      const cJson = await cRes.json();
      if (sRes.ok) setStudents(sJson.students ?? []);
      if (cRes.ok) {
        setClasses(cJson.classes ?? []);
        if (cJson.classes?.[0] && !form.classId) {
          setForm((prev) => ({ ...prev, classId: String(cJson.classes[0].id) }));
        }
      }
    } catch {
      setErr('Failed to load students.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      setErr('Photo must be under 500 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, photoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      rollNumber: `DUI-${new Date().getFullYear().toString().slice(-2)}-${Math.floor(100 + Math.random() * 899)}`,
      fullName: '',
      bFormCnic: '',
      dateOfBirth: '2010-01-15',
      gender: 'Male',
      guardianName: '',
      guardianCnic: '',
      guardianPhone: '',
      address: '',
      classId: classes[0] ? String(classes[0].id) : '',
      monthlyDiscount: '0',
      scholarshipName: '',
      photoUrl: '',
    });
    setShowForm(true);
  };

  const openEdit = (st: StudentItem) => {
    setEditing(st);
    setForm({
      rollNumber: st.rollNumber,
      fullName: st.fullName,
      bFormCnic: st.bFormCnic,
      dateOfBirth: st.dateOfBirth,
      gender: st.gender,
      guardianName: st.guardianName,
      guardianCnic: st.guardianCnic,
      guardianPhone: st.guardianPhone,
      address: st.address,
      classId: String(st.classId),
      monthlyDiscount: String(st.monthlyDiscount),
      scholarshipName: st.scholarshipName,
      photoUrl: st.photoUrl,
    });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const url = editing ? `/api/students/${editing.id}` : '/api/students';
    const method = editing ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify({
        ...form,
        classId: Number(form.classId),
        monthlyDiscount: Number(form.monthlyDiscount) || 0,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to save student.');
      return;
    }
    setShowForm(false);
    setMsg(editing ? 'Student record updated.' : 'Student admitted successfully.');
    loadData();
  };

  const handlePromote = async () => {
    if (!selectedIds.length || !promoteTargetClass) return;
    setErr('');
    setMsg('');
    const res = await authFetch('/api/students/promote', {
      method: 'POST',
      body: JSON.stringify({ studentIds: selectedIds, targetClassId: Number(promoteTargetClass) }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Promotion failed.');
      return;
    }
    setSelectedIds([]);
    setMsg(json.message);
    loadData();
  };

  const handleIssueLeaving = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leavingModal) return;
    const res = await authFetch(`/api/students/${leavingModal.id}/leaving`, {
      method: 'POST',
      body: JSON.stringify({
        leavingDate: new Date().toISOString().slice(0, 10),
        leavingReason,
        status: 'Left',
      }),
    });
    const json = await res.json();
    if (res.ok) {
      const updatedStudent = { ...leavingModal, ...json.student };
      setLeavingModal(null);
      setPrintMode({ type: 'leaving', student: updatedStudent });
      loadData();
    }
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/students/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setMsg('Student record deleted.');
      loadData();
    }
  };

  const filtered = students.filter((s) => {
    if (filterClass !== 'all' && String(s.classId) !== filterClass) return false;
    if (filterStatus !== 'all' && s.status !== filterStatus) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.bFormCnic.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Student Admissions & Profiles</h2>
          <p className="text-sm text-slate-500">
            Manage admissions, B-Form/CNIC records, promotions, ID cards, and leaving certificates.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" />
            New Admission
          </button>
        )}
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      {/* Filters & Bulk Promotion Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll no, B-Form..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name} ({c.section} · {c.academicGroup})
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="Active">Active</option>
            <option value="Left">Left / Alumni</option>
            <option value="all">All Statuses</option>
          </select>
        </div>

        {isAdmin && selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">{selectedIds.length} selected</span>
            <select
              value={promoteTargetClass}
              onChange={(e) => setPromoteTargetClass(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="">Promote to class...</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.section} · {c.academicGroup})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handlePromote}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Promote
            </button>
          </div>
        )}
      </div>

      {/* Students Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
            <tr>
              {isAdmin && <th className="px-4 py-3 text-left w-8"></th>}
              <th className="px-4 py-3 text-left font-medium">Student & Roll No</th>
              <th className="px-4 py-3 text-left font-medium">Class & Group</th>
              <th className="px-4 py-3 text-left font-medium">B-Form / CNIC</th>
              <th className="px-4 py-3 text-left font-medium">Guardian & Contact</th>
              <th className="px-4 py-3 text-right font-medium">Scholarship / Discount</th>
              <th className="px-4 py-3 text-right font-medium">Documents & Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                  No students match your filter criteria.
                </td>
              </tr>
            ) : (
              filtered.map((st) => (
                <tr key={st.id} className="hover:bg-slate-50">
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(st.id)}
                        onChange={(e) => {
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, st.id] : prev.filter((x) => x !== st.id),
                          );
                        }}
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-xs font-bold text-emerald-800 overflow-hidden shrink-0">
                        {st.photoUrl ? (
                          <img src={st.photoUrl} alt={st.fullName} className="h-full w-full object-cover" />
                        ) : (
                          st.fullName.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{st.fullName}</p>
                        <p className="text-xs font-mono-num text-slate-500">
                          {st.rollNumber} · {st.status}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {st.className} ({st.section}) · {st.academicGroup}
                  </td>
                  <td className="px-4 py-3 font-mono-num text-xs text-slate-700">{st.bFormCnic}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-slate-800">{st.guardianName}</p>
                    <p className="font-mono-num text-slate-500">{st.guardianPhone}</p>
                  </td>
                  <td className="px-4 py-3 text-right text-xs">
                    {st.monthlyDiscount > 0 ? (
                      <>
                        <p className="font-mono-num font-semibold text-emerald-700">
                          -{formatPKR(st.monthlyDiscount)}
                        </p>
                        <p className="text-slate-500">{st.scholarshipName}</p>
                      </>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => setPrintMode({ type: 'id', student: st })}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <IdCard className="h-3.5 w-3.5" />
                      ID Card
                    </button>
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setLeavingModal(st);
                            setLeavingReason(st.leavingReason || 'Completed academic term / Transfer requested');
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Leaving Cert
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(st)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(st.id)}
                          className="rounded-md border border-red-200 p-1 text-red-600 hover:bg-red-50"
                          aria-label="Delete student"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Admission / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl my-8"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editing ? `Edit Student · ${editing.rollNumber}` : 'New Student Admission Form'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Roll Number *</label>
                <input
                  required
                  value={form.rollNumber}
                  onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Student B-Form / CNIC *</label>
                <input
                  required
                  placeholder="35202-1234567-1"
                  value={form.bFormCnic}
                  onChange={(e) => setForm({ ...form, bFormCnic: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Class, Section & Group *</label>
                <select
                  required
                  value={form.classId}
                  onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name} ({c.section} · {c.academicGroup})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Guardian / Father Name *</label>
                <input
                  required
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Guardian CNIC</label>
                <input
                  placeholder="35202-7654321-1"
                  value={form.guardianCnic}
                  onChange={(e) => setForm({ ...form, guardianCnic: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Guardian Mobile</label>
                <input
                  placeholder="0300-1234567"
                  value={form.guardianPhone}
                  onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Monthly Fee Discount (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={form.monthlyDiscount}
                  onChange={(e) => setForm({ ...form, monthlyDiscount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Scholarship Label</label>
                <input
                  placeholder="e.g. Merit Scholarship"
                  value={form.scholarshipName}
                  onChange={(e) => setForm({ ...form, scholarshipName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Student Photo (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Home Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                {editing ? 'Update Student' : 'Complete Admission'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Leaving Certificate Confirmation */}
      {leavingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleIssueLeaving}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-base font-bold text-slate-900">
              Issue Leaving Certificate · {leavingModal.fullName}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reason for Leaving</label>
              <input
                required
                value={leavingReason}
                onChange={(e) => setLeavingReason(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLeavingModal(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Mark Left & Print Certificate
              </button>
            </div>
          </form>
        </div>
      )}

      {printMode && (
        <PrintModal
          title={printMode.type === 'id' ? 'Student Identity Card' : 'College Leaving Certificate'}
          onClose={() => setPrintMode(null)}
        >
          {printMode.type === 'id' ? (
            <StudentIdCardPrint student={printMode.student} settings={settings} />
          ) : (
            <LeavingCertificatePrint student={printMode.student} settings={settings} />
          )}
        </PrintModal>
      )}
    </div>
  );
}

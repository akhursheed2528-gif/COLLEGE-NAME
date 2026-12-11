import { useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { formatPKR, type AuthUser, type ClassItem, type TeacherItem } from '../../types/college.ts';

const CLASS_LEVELS = ['Pre-9th', '9th', '10th', '11th (1st Year)', '12th (2nd Year)'];
const ACADEMIC_GROUPS = ['Science', 'Arts', 'Pre-Medical', 'Pre-Engineering', 'ICS', 'Commerce'];

export function ClassesModule({ user }: { user: AuthUser }) {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [showAddClass, setShowAddClass] = useState(false);
  const [subjectModalClass, setSubjectModalClass] = useState<ClassItem | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [classForm, setClassForm] = useState({
    name: '9th',
    section: 'A',
    academicGroup: 'Science',
    inchargeTeacherId: '',
    roomNumber: 'Room 105',
    monthlyTuitionFee: '4500',
    admissionFee: '5000',
    examFee: '1500',
  });

  const [subjectForm, setSubjectForm] = useState({
    code: '',
    name: '',
    teacherId: '',
    totalMarks: '75',
    passingMarks: '25',
  });

  const loadData = async () => {
    try {
      const [cRes, tRes] = await Promise.all([authFetch('/api/classes'), authFetch('/api/teachers')]);
      const cJson = await cRes.json();
      const tJson = await tRes.json();
      if (cRes.ok) setClasses(cJson.classes ?? []);
      if (tRes.ok) setTeachers(tJson.teachers ?? []);
    } catch {
      setErr('Failed to load classes.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const res = await authFetch('/api/classes', {
      method: 'POST',
      body: JSON.stringify({
        ...classForm,
        inchargeTeacherId: classForm.inchargeTeacherId ? Number(classForm.inchargeTeacherId) : null,
        monthlyTuitionFee: Number(classForm.monthlyTuitionFee),
        admissionFee: Number(classForm.admissionFee),
        examFee: Number(classForm.examFee),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to add class.');
      return;
    }
    setShowAddClass(false);
    setMsg('Class created.');
    loadData();
  };

  const handleDeleteClass = async (id: number) => {
    setErr('');
    const res = await authFetch(`/api/classes/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to delete class.');
      return;
    }
    loadData();
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectModalClass) return;
    const res = await authFetch('/api/subjects', {
      method: 'POST',
      body: JSON.stringify({
        ...subjectForm,
        classId: subjectModalClass.id,
        teacherId: subjectForm.teacherId ? Number(subjectForm.teacherId) : null,
        totalMarks: Number(subjectForm.totalMarks) || 100,
        passingMarks: Number(subjectForm.passingMarks) || 33,
      }),
    });
    if (res.ok) {
      setSubjectModalClass(null);
      setSubjectForm({ code: '', name: '', teacherId: '', totalMarks: '75', passingMarks: '25' });
      setMsg('Subject assigned to class.');
      loadData();
    }
  };

  const handleDeleteSubject = async (id: number) => {
    await authFetch(`/api/subjects/${id}`, { method: 'DELETE' });
    loadData();
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Classes, Sections, Groups & Subjects</h2>
          <p className="text-sm text-slate-500">
            Pre-9th to 12th (2nd Year) across Science, Arts, Pre-Medical, Pre-Engineering, ICS, and Commerce.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAddClass(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Class Section
          </button>
        )}
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {classes.map((cls) => (
          <div key={cls.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  {cls.name} · Section {cls.section}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {cls.academicGroup} · {cls.roomNumber} · In-Charge: {cls.inchargeName}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono-num font-semibold text-emerald-800">
                  {formatPKR(cls.monthlyTuitionFee)}/mo
                </p>
                <p className="text-[11px] text-slate-500 font-mono-num">{cls.studentCount ?? 0} students</p>
              </div>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-emerald-700" />
                  Subjects ({cls.subjects?.length ?? 0})
                </span>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSubjectModalClass(cls)}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      + Add Subject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClass(cls.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Delete Class
                    </button>
                  </div>
                )}
              </div>

              {!cls.subjects || cls.subjects.length === 0 ? (
                <p className="text-xs text-slate-400">No subjects assigned yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {cls.subjects.map((sub) => (
                    <div key={sub.id} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <span className="font-mono-num font-semibold text-slate-700 mr-2">{sub.code}</span>
                        <span className="font-medium text-slate-900">{sub.name}</span>
                        <span className="text-slate-500 ml-2">· {sub.teacherName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-slate-500">{sub.totalMarks} marks</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubject(sub.id)}
                            className="text-red-500 hover:text-red-700"
                            aria-label="Remove subject"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {showAddClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddClass}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Create Class Section</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Class Level</label>
                <select
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {CLASS_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Section</label>
                <input
                  required
                  value={classForm.section}
                  onChange={(e) => setClassForm({ ...classForm, section: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Academic Group</label>
                <select
                  value={classForm.academicGroup}
                  onChange={(e) => setClassForm({ ...classForm, academicGroup: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {ACADEMIC_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Class In-Charge</label>
                <select
                  value={classForm.inchargeTeacherId}
                  onChange={(e) => setClassForm({ ...classForm, inchargeTeacherId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">Unassigned</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Room Number</label>
                <input
                  value={classForm.roomNumber}
                  onChange={(e) => setClassForm({ ...classForm, roomNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Monthly Tuition (PKR)</label>
                <input
                  type="number"
                  value={classForm.monthlyTuitionFee}
                  onChange={(e) => setClassForm({ ...classForm, monthlyTuitionFee: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddClass(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Class
              </button>
            </div>
          </form>
        </div>
      )}

      {subjectModalClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddSubject}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Add Subject · {subjectModalClass.name} ({subjectModalClass.section})
            </h3>
            <div className="space-y-3 text-sm">
              <input
                required
                placeholder="Subject Code (e.g. BIO-12)"
                value={subjectForm.code}
                onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
              <input
                required
                placeholder="Subject Name (e.g. Biology)"
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <select
                value={subjectForm.teacherId}
                onChange={(e) => setSubjectForm({ ...subjectForm, teacherId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Assign Teacher...</option>
                {teachers.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.fullName}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Total Marks</label>
                  <input
                    type="number"
                    value={subjectForm.totalMarks}
                    onChange={(e) => setSubjectForm({ ...subjectForm, totalMarks: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Passing Marks</label>
                  <input
                    type="number"
                    value={subjectForm.passingMarks}
                    onChange={(e) => setSubjectForm({ ...subjectForm, passingMarks: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSubjectModalClass(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Add Subject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

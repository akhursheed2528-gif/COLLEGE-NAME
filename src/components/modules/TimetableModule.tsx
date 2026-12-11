import { useEffect, useState } from 'react';
import { AlertTriangle, Plus, Printer, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type {
  AuthUser,
  ClassItem,
  CollegeSettings,
  SubjectItem,
  TeacherItem,
  TimetableSlotItem,
} from '../../types/college.ts';
import { PrintModal, TimetablePrintSheet } from '../PrintDocuments.tsx';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PERIODS = [1, 2, 3, 4, 5, 6];

export function TimetableModule({
  user,
  settings,
  studentClassId,
}: {
  user: AuthUser;
  settings: CollegeSettings | null;
  studentClassId?: number | null;
}) {
  const [slots, setSlots] = useState<TimetableSlotItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [viewBy, setViewBy] = useState<'class' | 'teacher'>(user.role === 'teacher' ? 'teacher' : 'class');
  const [selectedClassId, setSelectedClassId] = useState<string>(studentClassId ? String(studentClassId) : '');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    user.role === 'teacher' && user.linkedEntityId ? String(user.linkedEntityId) : '',
  );
  const [showAdd, setShowAdd] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [form, setForm] = useState({
    classId: '',
    subjectId: '',
    teacherId: '',
    dayOfWeek: 'Monday',
    periodNumber: '1',
    startTime: '08:00',
    endTime: '08:45',
    roomNumber: 'Room 102',
  });

  const loadData = async () => {
    try {
      const [ttRes, cRes, tRes] = await Promise.all([
        authFetch('/api/timetable'),
        authFetch('/api/classes'),
        authFetch('/api/teachers'),
      ]);
      const ttJson = await ttRes.json();
      const cJson = await cRes.json();
      const tJson = await tRes.json();
      setSlots(ttJson.slots ?? []);
      setClasses(cJson.classes ?? []);
      setSubjects(cJson.subjects ?? []);
      setTeachers(tJson.teachers ?? []);

      if (cJson.classes?.[0] && !selectedClassId) {
        setSelectedClassId(String(cJson.classes[0].id));
      }
      if (tJson.teachers?.[0] && !selectedTeacherId) {
        setSelectedTeacherId(String(tJson.teachers[0].id));
      }
      if (cJson.classes?.[0] && !form.classId) {
        const firstCls = cJson.classes[0];
        const firstSub = (cJson.subjects ?? []).find((s: SubjectItem) => s.classId === firstCls.id);
        setForm((prev) => ({
          ...prev,
          classId: String(firstCls.id),
          roomNumber: firstCls.roomNumber,
          subjectId: firstSub ? String(firstSub.id) : '',
          teacherId: tJson.teachers?.[0] ? String(tJson.teachers[0].id) : '',
        }));
      }
    } catch {
      setErr('Failed to load timetable.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await authFetch('/api/timetable', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        classId: Number(form.classId),
        subjectId: Number(form.subjectId),
        teacherId: Number(form.teacherId),
        periodNumber: Number(form.periodNumber),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Clash detected while scheduling slot.');
      return;
    }
    setShowAdd(false);
    setMsg('Lecture slot added with zero clashes.');
    loadData();
  };

  const handleDeleteSlot = async (id: number) => {
    await authFetch(`/api/timetable/${id}`, { method: 'DELETE' });
    loadData();
  };

  const visibleSlots = slots.filter((s) =>
    viewBy === 'class' ? String(s.classId) === selectedClassId : String(s.teacherId) === selectedTeacherId,
  );

  const activeTitle =
    viewBy === 'class'
      ? `Class Timetable · ${classes.find((c) => String(c.id) === selectedClassId)?.name ?? ''}`
      : `Teacher Timetable · ${teachers.find((t) => String(t.id) === selectedTeacherId)?.fullName ?? ''}`;

  const classSubjects = subjects.filter((s) => String(s.classId) === form.classId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Time Table & Clash Detection</h2>
          <p className="text-sm text-slate-500">
            Class-wise and teacher-wise schedules with automatic teacher, class, and room clash prevention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrint(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print Timetable
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setErr('');
                setShowAdd(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Schedule Lecture
            </button>
          )}
        </div>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        {user.role !== 'student' && (
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewBy('class')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewBy === 'class' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Class-Wise
            </button>
            <button
              type="button"
              onClick={() => setViewBy('teacher')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                viewBy === 'teacher' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Teacher-Wise
            </button>
          </div>
        )}

        {viewBy === 'class' ? (
          <select
            value={selectedClassId}
            disabled={user.role === 'student' && Boolean(studentClassId)}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name} ({c.section} · {c.academicGroup})
              </option>
            ))}
          </select>
        ) : (
          <select
            value={selectedTeacherId}
            disabled={user.role === 'teacher'}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {teachers.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.fullName} ({t.department})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Day</th>
              {PERIODS.map((p) => (
                <th key={p} className="px-4 py-3 text-left font-medium font-mono-num">
                  Period {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {DAYS.map((day) => (
              <tr key={day}>
                <td className="px-4 py-4 font-semibold text-slate-900 bg-slate-50/70 whitespace-nowrap">
                  {day}
                </td>
                {PERIODS.map((p) => {
                  const slot = visibleSlots.find((s) => s.dayOfWeek === day && s.periodNumber === p);
                  return (
                    <td key={p} className="px-3 py-3 align-top min-w-[150px] border-l border-slate-100">
                      {slot ? (
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-1">
                            <p className="font-semibold text-slate-900">{slot.subjectName}</p>
                            {user.role === 'admin' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSlot(slot.id)}
                                className="text-slate-400 hover:text-red-600"
                                aria-label="Remove slot"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-slate-600">
                            {viewBy === 'class' ? slot.teacherName : slot.className}
                          </p>
                          <p className="font-mono-num text-[11px] text-slate-500">
                            {slot.startTime}-{slot.endTime} · {slot.roomNumber}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddSlot}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Schedule Timetable Lecture</h3>
            {err && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>
            )}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Class</label>
                <select
                  value={form.classId}
                  onChange={(e) => {
                    const cId = e.target.value;
                    const firstSub = subjects.find((s) => String(s.classId) === cId);
                    const cls = classes.find((c) => String(c.id) === cId);
                    setForm({
                      ...form,
                      classId: cId,
                      subjectId: firstSub ? String(firstSub.id) : '',
                      roomNumber: cls?.roomNumber ?? form.roomNumber,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Subject</label>
                <select
                  required
                  value={form.subjectId}
                  onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">Select subject...</option>
                  {classSubjects.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Teacher</label>
                <select
                  value={form.teacherId}
                  onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Day</label>
                <select
                  value={form.dayOfWeek}
                  onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Period (1–6)</label>
                <select
                  value={form.periodNumber}
                  onChange={(e) => setForm({ ...form, periodNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white font-mono-num"
                >
                  {PERIODS.map((p) => (
                    <option key={p} value={String(p)}>
                      Period {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Room</label>
                <input
                  required
                  value={form.roomNumber}
                  onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Start Time</label>
                <input
                  type="time"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">End Time</label>
                <input
                  type="time"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Check Clash & Save
              </button>
            </div>
          </form>
        </div>
      )}

      {showPrint && (
        <PrintModal title={activeTitle} onClose={() => setShowPrint(false)}>
          <TimetablePrintSheet title={activeTitle} slots={visibleSlots} settings={settings} />
        </PrintModal>
      )}
    </div>
  );
}

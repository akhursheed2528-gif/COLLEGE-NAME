import { useEffect, useState } from 'react';
import { Award, Calendar, Check, FileCheck2, Plus, Printer, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type {
  AuthUser,
  ClassItem,
  CollegeSettings,
  ExamItem,
  ExamScheduleItem,
  ResultCardItem,
  StudentItem,
  SubjectItem,
} from '../../types/college.ts';
import { PrintModal, ResultCardSheet, RollNumberSlipPrint } from '../PrintDocuments.tsx';

export function ExamsResultsModule({
  user,
  settings,
  initialView = 'exams',
}: {
  user: AuthUser;
  settings: CollegeSettings | null;
  initialView?: 'exams' | 'results';
}) {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [schedules, setSchedules] = useState<ExamScheduleItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [subTab, setSubTab] = useState<'datesheet' | 'slips' | 'marks' | 'results'>(
    initialView === 'results' ? 'results' : 'datesheet',
  );
  const [marksDraft, setMarksDraft] = useState<
    Record<number, { obtained: string; isAbsent: boolean; remarks: string }>
  >({});
  const [resultCards, setResultCards] = useState<ResultCardItem[]>([]);
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [printSlipStudent, setPrintSlipStudent] = useState<StudentItem | null>(null);
  const [printResults, setPrintResults] = useState<ResultCardItem[] | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [examForm, setExamForm] = useState({
    title: '',
    examType: 'Monthly',
    sessionYear: settings?.sessionYear || '2026-2027',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
  });

  const [schForm, setSchForm] = useState({
    classId: '',
    subjectId: '',
    examDate: new Date().toISOString().slice(0, 10),
    startTime: '09:00',
    endTime: '12:00',
    roomNumber: 'Main Exam Hall',
  });

  useEffect(() => {
    setSubTab(initialView === 'results' ? 'results' : 'datesheet');
  }, [initialView]);

  const loadBase = async () => {
    try {
      const [eRes, cRes, sRes] = await Promise.all([
        authFetch('/api/exams'),
        authFetch('/api/classes'),
        authFetch('/api/students'),
      ]);
      const eJson = await eRes.json();
      const cJson = await cRes.json();
      const sJson = await sRes.json();
      setExams(eJson.exams ?? []);
      setSchedules(eJson.schedules ?? []);
      setClasses(cJson.classes ?? []);
      setSubjects(cJson.subjects ?? []);
      setStudents(sJson.students ?? []);

      if (eJson.exams?.[0] && !selectedExamId) {
        setSelectedExamId(String(eJson.exams[0].id));
      }
      if (cJson.classes?.[0] && !selectedClassId) {
        const defaultCls = cJson.classes.find((c: ClassItem) => c.name === '9th' && c.section === 'A') ?? cJson.classes[0];
        setSelectedClassId(String(defaultCls.id));
        const sub = (cJson.subjects ?? []).find((x: SubjectItem) => x.classId === defaultCls.id);
        if (sub) setSelectedSubjectId(String(sub.id));
        setSchForm((p) => ({
          ...p,
          classId: String(defaultCls.id),
          subjectId: sub ? String(sub.id) : '',
        }));
      }
    } catch {
      setErr('Failed to load examination data.');
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  useEffect(() => {
    if (!selectedExamId) return;
    if (subTab === 'marks' && selectedClassId && selectedSubjectId) {
      (async () => {
        const res = await authFetch(
          `/api/exams/${selectedExamId}/marks?classId=${selectedClassId}&subjectId=${selectedSubjectId}`,
        );
        const json = await res.json();
        if (res.ok) {
          const map: Record<number, { obtained: string; isAbsent: boolean; remarks: string }> = {};
          (json.marks ?? []).forEach(
            (m: { studentId: number; obtainedMarks: number; isAbsent: boolean; teacherRemarks: string }) => {
              map[m.studentId] = {
                obtained: String(m.obtainedMarks),
                isAbsent: m.isAbsent,
                remarks: m.teacherRemarks,
              };
            },
          );
          setMarksDraft(map);
        }
      })();
    } else if (subTab === 'results') {
      (async () => {
        const query = user.role === 'student' || !selectedClassId ? '' : `?classId=${selectedClassId}`;
        const res = await authFetch(`/api/exams/${selectedExamId}/results${query}`);
        const json = await res.json();
        if (res.ok) setResultCards(json.resultCards ?? []);
      })();
    }
  }, [selectedExamId, selectedClassId, selectedSubjectId, subTab, user.role]);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/exams', {
      method: 'POST',
      body: JSON.stringify(examForm),
    });
    const json = await res.json();
    if (res.ok) {
      setShowCreateExam(false);
      setSelectedExamId(String(json.exam.id));
      setMsg('Examination created.');
      loadBase();
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId) return;
    const res = await authFetch(`/api/exams/${selectedExamId}/schedules`, {
      method: 'POST',
      body: JSON.stringify({
        ...schForm,
        classId: Number(schForm.classId),
        subjectId: Number(schForm.subjectId),
      }),
    });
    if (res.ok) {
      setShowAddSchedule(false);
      setMsg('Date sheet entry added.');
      loadBase();
    }
  };

  const handleDeleteSchedule = async (id: number) => {
    await authFetch(`/api/exams/schedules/${id}`, { method: 'DELETE' });
    loadBase();
  };

  const activeSubject = subjects.find((s) => String(s.id) === selectedSubjectId);
  const classStudents = students.filter(
    (s) => s.status === 'Active' && String(s.classId) === selectedClassId,
  );
  const classSubjects = subjects.filter((s) => String(s.classId) === selectedClassId);

  const handleSaveMarks = async () => {
    if (!selectedExamId || !selectedSubjectId || !activeSubject) return;
    setErr('');
    setMsg('');
    const entries = classStudents.map((st) => {
      const draft = marksDraft[st.id];
      return {
        studentId: st.id,
        obtainedMarks: Number(draft?.obtained ?? 0),
        totalMarks: activeSubject.totalMarks,
        isAbsent: Boolean(draft?.isAbsent),
        teacherRemarks: draft?.remarks ?? '',
      };
    });
    const res = await authFetch(`/api/exams/${selectedExamId}/marks`, {
      method: 'POST',
      body: JSON.stringify({ subjectId: Number(selectedSubjectId), entries }),
    });
    if (res.ok) {
      setMsg('Subject marks saved and result cards updated.');
    } else {
      setErr('Failed to save marks.');
    }
  };

  const activeExam = exams.find((e) => String(e.id) === selectedExamId) ?? exams[0];
  const examSchedules = schedules.filter(
    (s) =>
      String(s.examId) === selectedExamId &&
      (user.role === 'student' || !selectedClassId || String(s.classId) === selectedClassId),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            {subTab === 'results' ? 'Automatic Result Cards & Positions' : 'Examinations, Date Sheet & Marks'}
          </h2>
          <p className="text-sm text-slate-500">
            Monthly, Mid-Term, Pre-Board & Final exams, roll number slips, marks entry, and printable result cards.
          </p>
        </div>
        {user.role === 'admin' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateExam(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              New Exam
            </button>
          </div>
        )}
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      {/* Exam & Class Selection Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium bg-white"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={String(ex.id)}>
                {ex.title} ({ex.examType})
              </option>
            ))}
          </select>

          {user.role !== 'student' && (
            <select
              value={selectedClassId}
              onChange={(e) => {
                const cId = e.target.value;
                setSelectedClassId(cId);
                const firstSub = subjects.find((s) => String(s.classId) === cId);
                setSelectedSubjectId(firstSub ? String(firstSub.id) : '');
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.section} · {c.academicGroup})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('datesheet')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'datesheet' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Date Sheet
          </button>
          <button
            type="button"
            onClick={() => setSubTab('slips')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'slips' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Roll No. Slips
          </button>
          {user.role !== 'student' && (
            <button
              type="button"
              onClick={() => setSubTab('marks')}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
                subTab === 'marks' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              Marks Entry
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubTab('results')}
            className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'results' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Result Cards
          </button>
        </div>
      </div>

      {/* DATE SHEET */}
      {subTab === 'datesheet' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Examination Date Sheet {activeExam ? `· ${activeExam.title}` : ''}
            </h3>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowAddSchedule(true)}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                + Add Date Sheet Paper
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Date</th>
                  <th className="px-4 py-3 text-left font-medium">Class</th>
                  <th className="px-4 py-3 text-left font-medium">Subject</th>
                  <th className="px-4 py-3 text-left font-medium">Timing</th>
                  <th className="px-4 py-3 text-left font-medium">Room</th>
                  {user.role === 'admin' && <th className="px-4 py-3 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examSchedules.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No papers scheduled for the selected exam and class yet.
                    </td>
                  </tr>
                ) : (
                  examSchedules.map((sch) => (
                    <tr key={sch.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono-num text-xs font-semibold">{sch.examDate}</td>
                      <td className="px-4 py-3 text-xs">{sch.className}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-900">
                        {sch.subjectCode} · {sch.subjectName}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-xs">
                        {sch.startTime} - {sch.endTime}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{sch.roomNumber}</td>
                      {user.role === 'admin' && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSchedule(sch.id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      )}

      {/* ROLL NUMBER SLIPS */}
      {subTab === 'slips' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Roll No</th>
                <th className="px-4 py-3 text-left font-medium">Student Name</th>
                <th className="px-4 py-3 text-left font-medium">Class</th>
                <th className="px-4 py-3 text-right font-medium">Roll Number Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(user.role === 'student' ? students : classStudents).map((st) => (
                <tr key={st.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono-num text-xs font-semibold">{st.rollNumber}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{st.fullName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {st.className} ({st.section} · {st.academicGroup})
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPrintSlipStudent(st)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print Roll Slip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MARKS ENTRY */}
      {subTab === 'marks' && user.role !== 'student' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-700">Subject:</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {classSubjects.map((sub) => (
                  <option key={sub.id} value={String(sub.id)}>
                    {sub.code} · {sub.name} (Max {sub.totalMarks})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleSaveMarks}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Check className="h-4 w-4" />
              Save Subject Marks
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Roll No</th>
                  <th className="px-4 py-3 text-left font-medium">Student Name</th>
                  <th className="px-4 py-3 text-left font-medium">Obtained (Max {activeSubject?.totalMarks ?? 100})</th>
                  <th className="px-4 py-3 text-left font-medium">Absent</th>
                  <th className="px-4 py-3 text-left font-medium">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStudents.map((st) => {
                  const row = marksDraft[st.id] ?? { obtained: '0', isAbsent: false, remarks: '' };
                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono-num text-xs font-semibold">{st.rollNumber}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{st.fullName}</td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          max={activeSubject?.totalMarks ?? 100}
                          disabled={row.isAbsent}
                          value={row.isAbsent ? '0' : row.obtained}
                          onChange={(e) =>
                            setMarksDraft((p) => ({
                              ...p,
                              [st.id]: { ...row, obtained: e.target.value },
                            }))
                          }
                          className="w-24 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-mono-num"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={row.isAbsent}
                          onChange={(e) =>
                            setMarksDraft((p) => ({
                              ...p,
                              [st.id]: { ...row, isAbsent: e.target.checked },
                            }))
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          placeholder="Teacher remarks..."
                          value={row.remarks}
                          onChange={(e) =>
                            setMarksDraft((p) => ({
                              ...p,
                              [st.id]: { ...row, remarks: e.target.value },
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
        </div>
      )}

      {/* RESULT CARDS */}
      {subTab === 'results' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-600">
              Showing {resultCards.length} computed result card(s) with automatic grading & class positions.
            </p>
            {resultCards.length > 0 && (
              <button
                type="button"
                onClick={() => setPrintResults(resultCards)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                Print Class-Wise Result Cards ({resultCards.length})
              </button>
            )}
          </div>

          {resultCards.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No marks have been entered for this exam and class yet.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Pos</th>
                    <th className="px-4 py-3 text-left font-medium">Roll No & Student</th>
                    <th className="px-4 py-3 text-left font-medium">Class</th>
                    <th className="px-4 py-3 text-right font-medium">Obtained / Max</th>
                    <th className="px-4 py-3 text-right font-medium">%</th>
                    <th className="px-4 py-3 text-center font-medium">Grade</th>
                    <th className="px-4 py-3 text-left font-medium">Result</th>
                    <th className="px-4 py-3 text-right font-medium">Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resultCards.map((card) => (
                    <tr key={card.studentId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono-num font-bold text-emerald-800">#{card.position}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{card.fullName}</p>
                        <p className="font-mono-num text-xs text-slate-500">{card.rollNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{card.classLabel}</td>
                      <td className="px-4 py-3 text-right font-mono-num">
                        {card.totalObtained} / {card.totalMaximum}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num font-semibold">{card.percentage}%</td>
                      <td className="px-4 py-3 text-center font-bold">{card.grade}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span className={card.status === 'Pass' ? 'text-emerald-700' : 'text-red-700'}>
                          {card.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintResults([card])}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Result Card
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Exam Modal */}
      {showCreateExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateExam}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Create New Examination</h3>
            <input
              required
              placeholder="Exam Title (e.g. Annual Final Exam 2027)"
              value={examForm.title}
              onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={examForm.examType}
              onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="Monthly">Monthly Test</option>
              <option value="Mid-Term">Mid-Term Exam</option>
              <option value="Pre-Board">Pre-Board / Send-Up</option>
              <option value="Final">Final Exam</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={examForm.startDate}
                onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
              />
              <input
                type="date"
                required
                value={examForm.endDate}
                onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateExam(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Create Exam
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Date Sheet Modal */}
      {showAddSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddSchedule}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Add Date Sheet Paper</h3>
            <select
              value={schForm.classId}
              onChange={(e) => {
                const cId = e.target.value;
                const firstSub = subjects.find((s) => String(s.classId) === cId);
                setSchForm({ ...schForm, classId: cId, subjectId: firstSub ? String(firstSub.id) : '' });
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.section} · {c.academicGroup})
                </option>
              ))}
            </select>
            <select
              required
              value={schForm.subjectId}
              onChange={(e) => setSchForm({ ...schForm, subjectId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {subjects
                .filter((s) => String(s.classId) === schForm.classId)
                .map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.code} · {s.name}
                  </option>
                ))}
            </select>
            <input
              type="date"
              required
              value={schForm.examDate}
              onChange={(e) => setSchForm({ ...schForm, examDate: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="time"
                value={schForm.startTime}
                onChange={(e) => setSchForm({ ...schForm, startTime: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
              />
              <input
                type="time"
                value={schForm.endTime}
                onChange={(e) => setSchForm({ ...schForm, endTime: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <input
              required
              placeholder="Exam Room"
              value={schForm.roomNumber}
              onChange={(e) => setSchForm({ ...schForm, roomNumber: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddSchedule(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Paper
              </button>
            </div>
          </form>
        </div>
      )}

      {printSlipStudent && activeExam && (
        <PrintModal title={`Roll Number Slip · ${printSlipStudent.rollNumber}`} onClose={() => setPrintSlipStudent(null)}>
          <RollNumberSlipPrint
            student={printSlipStudent}
            exam={activeExam}
            schedules={schedules}
            settings={settings}
          />
        </PrintModal>
      )}

      {printResults && activeExam && (
        <PrintModal
          title={printResults.length === 1 ? `Result Card · ${printResults[0].rollNumber}` : 'Class-Wise Result Cards'}
          onClose={() => setPrintResults(null)}
        >
          <div>
            {printResults.map((card, idx) => (
              <ResultCardSheet
                key={card.studentId}
                card={card}
                examTitle={activeExam.title}
                settings={settings}
                pageBreak={idx < printResults.length - 1}
              />
            ))}
          </div>
        </PrintModal>
      )}
    </div>
  );
}

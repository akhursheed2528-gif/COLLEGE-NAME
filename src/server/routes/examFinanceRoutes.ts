import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  classes,
  collegeSettings,
  examMarks,
  examSchedules,
  exams,
  expensesAndIncome,
  feeChallans,
  notices,
  salarySlips,
  students,
  subjects,
  teachers,
} from '../../db/schema.ts';
import { logActivity, requireAuth, requireRole, type AuthRequest } from '../auth.ts';
import { DEFAULT_GRADING_RULES, ensureCollegeSeeded } from '../seed.ts';

const router = Router();

interface GradingRule {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gpa: string;
  remarks: string;
}

function resolveGrade(percentage: number, rules: GradingRule[]): GradingRule {
  const sorted = [...rules].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const r of sorted) {
    if (percentage >= r.minPercentage) return r;
  }
  return sorted[sorted.length - 1] ?? {
    grade: 'F',
    minPercentage: 0,
    maxPercentage: 39.99,
    gpa: '0.0',
    remarks: 'Needs Improvement',
  };
}

// ========================
// EXAMS & RESULT CARDS
// ========================
router.get('/exams', requireAuth, async (_req, res) => {
  try {
    await ensureCollegeSeeded();
    const [examRows, scheduleRows, classRows, subjectRows] = await Promise.all([
      db.select().from(exams).orderBy(desc(exams.id)),
      db.select().from(examSchedules).orderBy(examSchedules.examDate),
      db.select().from(classes),
      db.select().from(subjects),
    ]);

    const enrichedSchedules = scheduleRows.map((sch) => {
      const cls = classRows.find((c) => c.id === sch.classId);
      const sub = subjectRows.find((s) => s.id === sch.subjectId);
      return {
        ...sch,
        className: cls ? `${cls.name} (${cls.section} · ${cls.academicGroup})` : '',
        subjectName: sub?.name ?? '',
        subjectCode: sub?.code ?? '',
      };
    });

    res.json({ exams: examRows, schedules: enrichedSchedules });
  } catch (error) {
    console.error('Get exams error:', error);
    res.status(500).json({ error: 'Failed to load exams.' });
  }
});

router.post('/exams', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { title, examType, sessionYear, startDate, endDate, status } = req.body ?? {};
    if (!title || !examType || !startDate || !endDate) {
      res.status(400).json({ error: 'Exam title, type, start date, and end date are required.' });
      return;
    }

    const inserted = await db
      .insert(exams)
      .values({
        title: String(title),
        examType: String(examType),
        sessionYear: String(sessionYear || '2026-2027'),
        startDate: String(startDate),
        endDate: String(endDate),
        status: String(status || 'Scheduled'),
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CREATE_EXAM',
      module: 'Exams',
      details: `Created exam ${title} (${examType})`,
    });

    res.status(201).json({ exam: inserted[0] });
  } catch (error) {
    console.error('Create exam error:', error);
    res.status(500).json({ error: 'Failed to create exam.' });
  }
});

router.delete('/exams/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(exams).where(eq(exams.id, id));
    res.json({ message: 'Exam deleted.' });
  } catch (error) {
    console.error('Delete exam error:', error);
    res.status(500).json({ error: 'Failed to delete exam.' });
  }
});

router.post('/exams/:id/schedules', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const examId = Number(req.params['id']);
    const { classId, subjectId, examDate, startTime, endTime, roomNumber } = req.body ?? {};
    if (!classId || !subjectId || !examDate) {
      res.status(400).json({ error: 'Class, subject, and exam date are required.' });
      return;
    }

    const inserted = await db
      .insert(examSchedules)
      .values({
        examId,
        classId: Number(classId),
        subjectId: Number(subjectId),
        examDate: String(examDate),
        startTime: String(startTime || '09:00'),
        endTime: String(endTime || '12:00'),
        roomNumber: String(roomNumber || 'Main Exam Hall'),
      })
      .returning();

    res.status(201).json({ schedule: inserted[0] });
  } catch (error) {
    console.error('Create schedule error:', error);
    res.status(500).json({ error: 'Failed to add date sheet entry.' });
  }
});

router.delete('/exams/schedules/:scheduleId', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['scheduleId']);
    await db.delete(examSchedules).where(eq(examSchedules.id, id));
    res.json({ message: 'Schedule entry deleted.' });
  } catch (error) {
    console.error('Delete schedule error:', error);
    res.status(500).json({ error: 'Failed to delete schedule entry.' });
  }
});

router.get('/exams/:id/marks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const examId = Number(req.params['id']);
    const classId = req.query['classId'] ? Number(req.query['classId']) : null;
    const subjectId = req.query['subjectId'] ? Number(req.query['subjectId']) : null;

    const marksRows = await db.select().from(examMarks).where(eq(examMarks.examId, examId));
    let filtered = marksRows;
    if (subjectId) {
      filtered = filtered.filter((m) => m.subjectId === subjectId);
    }
    if (classId) {
      const classStudents = await db.select({ id: students.id }).from(students).where(eq(students.classId, classId));
      const ids = new Set(classStudents.map((s) => s.id));
      filtered = filtered.filter((m) => ids.has(m.studentId));
    }
    res.json({ marks: filtered });
  } catch (error) {
    console.error('Get exam marks error:', error);
    res.status(500).json({ error: 'Failed to load exam marks.' });
  }
});

router.post('/exams/:id/marks', requireAuth, requireRole('admin', 'teacher'), async (req: AuthRequest, res) => {
  try {
    const examId = Number(req.params['id']);
    const { subjectId, entries } = req.body ?? {};
    if (!subjectId || !Array.isArray(entries)) {
      res.status(400).json({ error: 'Subject and marks entries are required.' });
      return;
    }

    const sId = Number(subjectId);
    for (const item of entries) {
      const studentId = Number(item.studentId);
      const obtainedMarks = Math.max(0, Number(item.obtainedMarks) || 0);
      const totalMarks = Math.max(1, Number(item.totalMarks) || 100);
      const isAbsent = Boolean(item.isAbsent);
      const teacherRemarks = String(item.teacherRemarks || '');
      if (!Number.isFinite(studentId)) continue;

      await db
        .delete(examMarks)
        .where(
          and(
            eq(examMarks.examId, examId),
            eq(examMarks.studentId, studentId),
            eq(examMarks.subjectId, sId),
          ),
        );

      await db.insert(examMarks).values({
        examId,
        studentId,
        subjectId: sId,
        obtainedMarks: isAbsent ? 0 : Math.min(obtainedMarks, totalMarks),
        totalMarks,
        isAbsent,
        teacherRemarks,
      });
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'ENTER_MARKS',
      module: 'Exams',
      details: `Saved marks for Exam #${examId}, Subject #${sId} (${entries.length} students)`,
    });

    res.json({ message: 'Marks saved successfully.' });
  } catch (error) {
    console.error('Save exam marks error:', error);
    res.status(500).json({ error: 'Failed to save marks.' });
  }
});

router.get('/exams/:id/results', requireAuth, async (req: AuthRequest, res) => {
  try {
    const examId = Number(req.params['id']);
    const classId = req.query['classId'] ? Number(req.query['classId']) : null;
    const user = req.authUser!;

    const [examRows, settingsRows, studentRows, classRows, subjectRows, marksRows] = await Promise.all([
      db.select().from(exams).where(eq(exams.id, examId)).limit(1),
      db.select().from(collegeSettings).limit(1),
      db.select().from(students),
      db.select().from(classes),
      db.select().from(subjects),
      db.select().from(examMarks).where(eq(examMarks.examId, examId)),
    ]);

    const exam = examRows[0];
    if (!exam) {
      res.status(404).json({ error: 'Exam not found.' });
      return;
    }

    let gradingRules: GradingRule[] = DEFAULT_GRADING_RULES;
    try {
      if (settingsRows[0]?.gradingRulesJson) {
        gradingRules = JSON.parse(settingsRows[0].gradingRulesJson);
      }
    } catch {
      gradingRules = DEFAULT_GRADING_RULES;
    }

    let targetStudents = studentRows.filter((s) => s.status === 'Active');
    if (user.role === 'student' && user.linkedEntityId) {
      targetStudents = targetStudents.filter((s) => s.id === user.linkedEntityId);
    } else if (classId) {
      targetStudents = targetStudents.filter((s) => s.classId === classId);
    }

    const cards = targetStudents
      .map((st) => {
        const cls = classRows.find((c) => c.id === st.classId);
        const classSubs = subjectRows.filter((sub) => sub.classId === st.classId);
        const stMarks = marksRows.filter((m) => m.studentId === st.id);

        if (stMarks.length === 0) return null;

        const subjectResults = classSubs
          .map((sub) => {
            const m = stMarks.find((x) => x.subjectId === sub.id);
            if (!m) return null;
            const pct = m.totalMarks > 0 ? Math.round((m.obtainedMarks / m.totalMarks) * 1000) / 10 : 0;
            const passed = !m.isAbsent && m.obtainedMarks >= sub.passingMarks;
            const gradeObj = resolveGrade(pct, gradingRules);
            return {
              subjectId: sub.id,
              code: sub.code,
              name: sub.name,
              totalMarks: m.totalMarks,
              passingMarks: sub.passingMarks,
              obtainedMarks: m.obtainedMarks,
              isAbsent: m.isAbsent,
              percentage: pct,
              grade: m.isAbsent ? 'AB' : gradeObj.grade,
              passed,
              teacherRemarks: m.teacherRemarks,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        if (subjectResults.length === 0) return null;

        const totalObtained = subjectResults.reduce((acc, s) => acc + s.obtainedMarks, 0);
        const totalMaximum = subjectResults.reduce((acc, s) => acc + s.totalMarks, 0);
        const percentage = totalMaximum > 0 ? Math.round((totalObtained / totalMaximum) * 10000) / 100 : 0;
        const allPassed = subjectResults.every((s) => s.passed);
        const gradeObj = resolveGrade(percentage, gradingRules);

        return {
          studentId: st.id,
          rollNumber: st.rollNumber,
          fullName: st.fullName,
          guardianName: st.guardianName,
          classId: st.classId,
          classLabel: cls ? `${cls.name} (${cls.section} · ${cls.academicGroup})` : '',
          subjects: subjectResults,
          totalObtained,
          totalMaximum,
          percentage,
          grade: allPassed ? gradeObj.grade : 'F',
          gpa: allPassed ? gradeObj.gpa : '0.0',
          status: allPassed && percentage >= 40 ? 'Pass' : 'Fail',
          remarks: allPassed ? gradeObj.remarks : 'Needs improvement in failed subject(s)',
          position: 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Compute class-wise rank/position
    const byClass = new Map<number, typeof cards>();
    cards.forEach((c) => {
      const list = byClass.get(c.classId) ?? [];
      list.push(c);
      byClass.set(c.classId, list);
    });
    byClass.forEach((list) => {
      list.sort((a, b) => b.percentage - a.percentage);
      list.forEach((item, idx) => {
        item.position = idx + 1;
      });
    });

    cards.sort((a, b) => a.position - b.position || b.percentage - a.percentage);

    res.json({ exam, gradingRules, resultCards: cards });
  } catch (error) {
    console.error('Get exam results error:', error);
    res.status(500).json({ error: 'Failed to compute result cards.' });
  }
});

// ========================
// NOTICES MODULE
// ========================
router.get('/notices', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const user = req.authUser!;
    const rows = await db.select().from(notices).orderBy(desc(notices.id));
    const filtered = rows.filter((n) => {
      if (user.role === 'admin') return true;
      if (n.audience === 'All') return true;
      if (user.role === 'teacher') return n.audience === 'Teachers';
      return n.audience === 'Students' || n.audience === 'Parents';
    });
    res.json({ notices: filtered });
  } catch (error) {
    console.error('Get notices error:', error);
    res.status(500).json({ error: 'Failed to load notices.' });
  }
});

router.post('/notices', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { title, content, audience, priority, publishedDate } = req.body ?? {};
    if (!title || !content) {
      res.status(400).json({ error: 'Notice title and content are required.' });
      return;
    }
    const inserted = await db
      .insert(notices)
      .values({
        title: String(title),
        content: String(content),
        audience: String(audience || 'All'),
        priority: priority === 'Urgent' ? 'Urgent' : 'Normal',
        publishedDate: String(publishedDate || new Date().toISOString().slice(0, 10)),
        authorName: req.authUser!.fullName,
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'PUBLISH_NOTICE',
      module: 'Notices',
      details: `Published notice "${title}" for ${audience || 'All'}`,
    });

    res.status(201).json({ notice: inserted[0] });
  } catch (error) {
    console.error('Create notice error:', error);
    res.status(500).json({ error: 'Failed to publish notice.' });
  }
});

router.delete('/notices/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(notices).where(eq(notices.id, id));
    res.json({ message: 'Notice deleted.' });
  } catch (error) {
    console.error('Delete notice error:', error);
    res.status(500).json({ error: 'Failed to delete notice.' });
  }
});

// ========================
// EXPENSES & FINANCIAL REPORTS
// ========================
router.get('/finance', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    await ensureCollegeSeeded();
    const [entries, challans, slips] = await Promise.all([
      db.select().from(expensesAndIncome).orderBy(desc(expensesAndIncome.entryDate), desc(expensesAndIncome.id)),
      db.select().from(feeChallans),
      db.select().from(salarySlips),
    ]);

    const feeRevenue = challans.reduce((acc, c) => acc + c.paidAmount, 0);
    const otherIncome = entries
      .filter((e) => e.entryType === 'Income')
      .reduce((acc, e) => acc + e.amount, 0);
    const operatingExpenses = entries
      .filter((e) => e.entryType === 'Expense')
      .reduce((acc, e) => acc + e.amount, 0);
    const salaryPaid = slips
      .filter((s) => s.status === 'Paid')
      .reduce((acc, s) => acc + s.netSalary, 0);

    const totalIncome = feeRevenue + otherIncome;
    const totalExpense = operatingExpenses + salaryPaid;

    res.json({
      entries,
      summary: {
        feeRevenue,
        otherIncome,
        totalIncome,
        operatingExpenses,
        salaryPaid,
        totalExpense,
        netBalance: totalIncome - totalExpense,
      },
    });
  } catch (error) {
    console.error('Get finance error:', error);
    res.status(500).json({ error: 'Failed to load financial records.' });
  }
});

router.post('/finance', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { entryType, category, title, amount, entryDate, referenceNo, notes } = req.body ?? {};
    if (!title || !category || !Number.isFinite(Number(amount))) {
      res.status(400).json({ error: 'Title, category, and valid PKR amount are required.' });
      return;
    }

    const inserted = await db
      .insert(expensesAndIncome)
      .values({
        entryType: entryType === 'Income' ? 'Income' : 'Expense',
        category: String(category),
        title: String(title),
        amount: Math.max(0, Number(amount)),
        entryDate: String(entryDate || new Date().toISOString().slice(0, 10)),
        referenceNo: String(referenceNo || ''),
        notes: String(notes || ''),
        recordedBy: req.authUser!.fullName,
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'RECORD_FINANCE',
      module: 'Finance',
      details: `Recorded ${inserted[0].entryType}: ${title} (PKR ${inserted[0].amount})`,
    });

    res.status(201).json({ entry: inserted[0] });
  } catch (error) {
    console.error('Create finance entry error:', error);
    res.status(500).json({ error: 'Failed to save financial record.' });
  }
});

router.delete('/finance/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(expensesAndIncome).where(eq(expensesAndIncome.id, id));
    res.json({ message: 'Record deleted.' });
  } catch (error) {
    console.error('Delete finance entry error:', error);
    res.status(500).json({ error: 'Failed to delete entry.' });
  }
});

// ========================
// SETTINGS, BACKUP & RESTORE
// ========================
router.get('/settings', requireAuth, async (_req, res) => {
  try {
    await ensureCollegeSeeded();
    const rows = await db.select().from(collegeSettings).limit(1);
    res.json({ settings: rows[0] ?? null });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Failed to load college settings.' });
  }
});

router.put('/settings', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const existing = await db.select().from(collegeSettings).limit(1);
    const rulesJson =
      typeof b.gradingRulesJson === 'string'
        ? b.gradingRulesJson
        : JSON.stringify(b.gradingRules ?? DEFAULT_GRADING_RULES);

    let saved;
    if (existing[0]) {
      const updated = await db
        .update(collegeSettings)
        .set({
          collegeName: String(b.collegeName || existing[0].collegeName),
          collegeTagline: String(b.collegeTagline || existing[0].collegeTagline),
          address: String(b.address || existing[0].address),
          phone: String(b.phone || existing[0].phone),
          email: String(b.email || existing[0].email),
          sessionYear: String(b.sessionYear || existing[0].sessionYear),
          logoUrl: String(b.logoUrl || existing[0].logoUrl),
          gradingRulesJson: rulesJson,
          updatedAt: new Date(),
        })
        .where(eq(collegeSettings.id, existing[0].id))
        .returning();
      saved = updated[0];
    } else {
      const inserted = await db
        .insert(collegeSettings)
        .values({
          collegeName: String(b.collegeName || 'DAR UL ILM College'),
          collegeTagline: String(b.collegeTagline || 'Knowledge Is Light'),
          address: String(b.address || ''),
          phone: String(b.phone || ''),
          email: String(b.email || ''),
          sessionYear: String(b.sessionYear || '2026-2027'),
          logoUrl: String(b.logoUrl || '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg'),
          gradingRulesJson: rulesJson,
        })
        .returning();
      saved = inserted[0];
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'UPDATE_SETTINGS',
      module: 'Settings',
      details: `Updated college settings & grading rules (${saved.collegeName})`,
    });

    res.json({ settings: saved });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Failed to save settings.' });
  }
});

router.get('/settings/backup', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const [
      settingsRows,
      classRows,
      subjectRows,
      teacherRows,
      studentRows,
      challanRows,
      examRows,
      noticeRows,
      financeRows,
    ] = await Promise.all([
      db.select().from(collegeSettings),
      db.select().from(classes),
      db.select().from(subjects),
      db.select().from(teachers),
      db.select().from(students),
      db.select().from(feeChallans),
      db.select().from(exams),
      db.select().from(notices),
      db.select().from(expensesAndIncome),
    ]);

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'BACKUP_EXPORT',
      module: 'Settings',
      details: 'Exported full college JSON backup',
    });

    res.json({
      exportedAt: new Date().toISOString(),
      college: 'DAR UL ILM College',
      data: {
        collegeSettings: settingsRows,
        classes: classRows,
        subjects: subjectRows,
        teachers: teacherRows,
        students: studentRows,
        feeChallans: challanRows,
        exams: examRows,
        notices: noticeRows,
        expensesAndIncome: financeRows,
      },
    });
  } catch (error) {
    console.error('Backup error:', error);
    res.status(500).json({ error: 'Failed to generate backup.' });
  }
});

router.post('/settings/restore', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { data } = req.body ?? {};
    if (!data || !Array.isArray(data.collegeSettings)) {
      res.status(400).json({ error: 'Invalid backup file format.' });
      return;
    }

    if (data.collegeSettings[0]) {
      const s = data.collegeSettings[0];
      const existing = await db.select().from(collegeSettings).limit(1);
      if (existing[0]) {
        await db
          .update(collegeSettings)
          .set({
            collegeName: String(s.collegeName || 'DAR UL ILM College'),
            collegeTagline: String(s.collegeTagline || 'Knowledge Is Light'),
            address: String(s.address || ''),
            phone: String(s.phone || ''),
            email: String(s.email || ''),
            sessionYear: String(s.sessionYear || '2026-2027'),
            gradingRulesJson: String(s.gradingRulesJson || JSON.stringify(DEFAULT_GRADING_RULES)),
            updatedAt: new Date(),
          })
          .where(eq(collegeSettings.id, existing[0].id));
      }
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'BACKUP_RESTORE',
      module: 'Settings',
      details: 'Restored college configuration from backup file',
    });

    res.json({ message: 'Settings restored from backup successfully.' });
  } catch (error) {
    console.error('Restore error:', error);
    res.status(500).json({ error: 'Failed to restore backup.' });
  }
});

export default router;

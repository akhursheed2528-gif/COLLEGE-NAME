import { Router } from 'express';
import { and, desc, eq, like } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  attendanceRecords,
  classes,
  feeChallans,
  feePayments,
  students,
  subjects,
  teachers,
  timetableSlots,
} from '../../db/schema.ts';
import { logActivity, requireAuth, requireRole, type AuthRequest } from '../auth.ts';
import { ensureCollegeSeeded } from '../seed.ts';

const router = Router();

// ========================
// ATTENDANCE MODULE
// ========================
router.get('/attendance', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const user = req.authUser!;
    const entityType = req.query['entityType'] === 'teacher' ? 'teacher' : 'student';
    const date = String(req.query['date'] || new Date().toISOString().slice(0, 10));
    const classId = req.query['classId'] ? Number(req.query['classId']) : null;

    if (user.role === 'student') {
      if (!user.linkedEntityId) {
        res.json({ records: [], summary: { present: 0, absent: 0, late: 0, leave: 0, total: 0 } });
        return;
      }
      const rows = await db
        .select()
        .from(attendanceRecords)
        .where(
          and(
            eq(attendanceRecords.entityType, 'student'),
            eq(attendanceRecords.entityId, user.linkedEntityId),
          ),
        )
        .orderBy(desc(attendanceRecords.date));

      res.json({
        records: rows,
        summary: {
          present: rows.filter((r) => r.status === 'Present').length,
          absent: rows.filter((r) => r.status === 'Absent').length,
          late: rows.filter((r) => r.status === 'Late').length,
          leave: rows.filter((r) => r.status === 'Leave').length,
          total: rows.length,
        },
      });
      return;
    }

    const conditions = [eq(attendanceRecords.entityType, entityType), eq(attendanceRecords.date, date)];
    if (entityType === 'student' && classId) {
      conditions.push(eq(attendanceRecords.classId, classId));
    }

    const rows = await db.select().from(attendanceRecords).where(and(...conditions));
    res.json({ records: rows });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ error: 'Failed to load attendance records.' });
  }
});

router.post('/attendance/mark', requireAuth, requireRole('admin', 'teacher'), async (req: AuthRequest, res) => {
  try {
    const { entityType, date, classId, entries } = req.body ?? {};
    if (
      (entityType !== 'student' && entityType !== 'teacher') ||
      !date ||
      !Array.isArray(entries)
    ) {
      res.status(400).json({ error: 'Invalid attendance payload.' });
      return;
    }

    if (entityType === 'teacher' && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Only Admin can mark teacher attendance.' });
      return;
    }

    // Replace existing records for that entityType + date + (classId)
    for (const item of entries) {
      const entityId = Number(item.entityId);
      const status = String(item.status || 'Present');
      const remarks = String(item.remarks || '');
      if (!Number.isFinite(entityId)) continue;

      await db
        .delete(attendanceRecords)
        .where(
          and(
            eq(attendanceRecords.entityType, entityType),
            eq(attendanceRecords.entityId, entityId),
            eq(attendanceRecords.date, String(date)),
          ),
        );

      await db.insert(attendanceRecords).values({
        entityType,
        entityId,
        classId: entityType === 'student' && classId ? Number(classId) : item.classId ? Number(item.classId) : null,
        date: String(date),
        status,
        remarks,
        markedBy: req.authUser!.fullName,
      });
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'MARK_ATTENDANCE',
      module: 'Attendance',
      details: `Marked ${entityType} attendance for ${date} (${entries.length} records)`,
    });

    res.json({ message: 'Attendance saved successfully.' });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ error: 'Failed to save attendance.' });
  }
});

router.get('/attendance/monthly-report', requireAuth, async (req: AuthRequest, res) => {
  try {
    const entityType = req.query['entityType'] === 'teacher' ? 'teacher' : 'student';
    const month = String(req.query['month'] || new Date().toISOString().slice(0, 7)); // YYYY-MM
    const classId = req.query['classId'] ? Number(req.query['classId']) : null;

    const allRecords = await db
      .select()
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.entityType, entityType), like(attendanceRecords.date, `${month}-%`)));

    if (entityType === 'student') {
      let studentList = await db.select().from(students);
      if (req.authUser!.role === 'student' && req.authUser!.linkedEntityId) {
        studentList = studentList.filter((s) => s.id === req.authUser!.linkedEntityId);
      } else if (classId) {
        studentList = studentList.filter((s) => s.classId === classId);
      }
      const report = studentList.map((s) => {
        const recs = allRecords.filter((r) => r.entityId === s.id);
        const present = recs.filter((r) => r.status === 'Present').length;
        const absent = recs.filter((r) => r.status === 'Absent').length;
        const late = recs.filter((r) => r.status === 'Late').length;
        const leave = recs.filter((r) => r.status === 'Leave').length;
        const total = recs.length;
        const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
        return {
          id: s.id,
          code: s.rollNumber,
          name: s.fullName,
          present,
          absent,
          late,
          leave,
          total,
          percentage: pct,
        };
      });
      res.json({ report });
      return;
    }

    const teacherList = await db.select().from(teachers);
    const report = teacherList.map((t) => {
      const recs = allRecords.filter((r) => r.entityId === t.id);
      const present = recs.filter((r) => r.status === 'Present').length;
      const absent = recs.filter((r) => r.status === 'Absent').length;
      const late = recs.filter((r) => r.status === 'Late').length;
      const leave = recs.filter((r) => r.status === 'Leave').length;
      const total = recs.length;
      const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
      return {
        id: t.id,
        code: t.employeeCode,
        name: t.fullName,
        present,
        absent,
        late,
        leave,
        total,
        percentage: pct,
      };
    });
    res.json({ report });
  } catch (error) {
    console.error('Monthly attendance report error:', error);
    res.status(500).json({ error: 'Failed to generate monthly attendance report.' });
  }
});

// ========================
// TIMETABLE MODULE (WITH CLASH DETECTION)
// ========================
router.get('/timetable', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const [slotRows, classRows, subjectRows, teacherRows] = await Promise.all([
      db.select().from(timetableSlots).orderBy(timetableSlots.periodNumber),
      db.select().from(classes),
      db.select().from(subjects),
      db.select().from(teachers),
    ]);

    const enriched = slotRows.map((slot) => {
      const cls = classRows.find((c) => c.id === slot.classId);
      const sub = subjectRows.find((s) => s.id === slot.subjectId);
      const tr = teacherRows.find((t) => t.id === slot.teacherId);
      return {
        ...slot,
        className: cls ? `${cls.name} (${cls.section} · ${cls.academicGroup})` : '',
        subjectName: sub?.name ?? '',
        subjectCode: sub?.code ?? '',
        teacherName: tr?.fullName ?? '',
      };
    });

    res.json({ slots: enriched });
  } catch (error) {
    console.error('Get timetable error:', error);
    res.status(500).json({ error: 'Failed to load timetable.' });
  }
});

router.post('/timetable', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { classId, subjectId, teacherId, dayOfWeek, periodNumber, startTime, endTime, roomNumber } = req.body ?? {};
    if (!classId || !subjectId || !teacherId || !dayOfWeek || !periodNumber || !roomNumber) {
      res.status(400).json({ error: 'All timetable slot fields are required.' });
      return;
    }

    const pNum = Number(periodNumber);
    const cId = Number(classId);
    const tId = Number(teacherId);
    const room = String(roomNumber).trim();

    // Automatic Clash Detection (Class, Teacher, and Room in the same Day + Period)
    const sameDayPeriod = await db
      .select()
      .from(timetableSlots)
      .where(and(eq(timetableSlots.dayOfWeek, String(dayOfWeek)), eq(timetableSlots.periodNumber, pNum)));

    const classClash = sameDayPeriod.find((s) => s.classId === cId);
    if (classClash) {
      res.status(409).json({
        error: `Class Clash: This class already has a lecture scheduled on ${dayOfWeek}, Period ${pNum}.`,
      });
      return;
    }

    const teacherClash = sameDayPeriod.find((s) => s.teacherId === tId);
    if (teacherClash) {
      res.status(409).json({
        error: `Teacher Clash: Selected faculty member is already teaching another class on ${dayOfWeek}, Period ${pNum} (${teacherClash.roomNumber}).`,
      });
      return;
    }

    const roomClash = sameDayPeriod.find((s) => s.roomNumber.toLowerCase() === room.toLowerCase());
    if (roomClash) {
      res.status(409).json({
        error: `Room Clash: ${room} is already occupied on ${dayOfWeek}, Period ${pNum}.`,
      });
      return;
    }

    const inserted = await db
      .insert(timetableSlots)
      .values({
        classId: cId,
        subjectId: Number(subjectId),
        teacherId: tId,
        dayOfWeek: String(dayOfWeek),
        periodNumber: pNum,
        startTime: String(startTime || '08:00'),
        endTime: String(endTime || '08:45'),
        roomNumber: room,
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CREATE_TIMETABLE_SLOT',
      module: 'Timetable',
      details: `Added ${dayOfWeek} Period ${pNum} in ${room}`,
    });

    res.status(201).json({ slot: inserted[0] });
  } catch (error) {
    console.error('Create timetable slot error:', error);
    res.status(500).json({ error: 'Failed to schedule timetable slot.' });
  }
});

router.delete('/timetable/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(timetableSlots).where(eq(timetableSlots.id, id));
    res.json({ message: 'Timetable slot deleted.' });
  } catch (error) {
    console.error('Delete timetable error:', error);
    res.status(500).json({ error: 'Failed to delete timetable slot.' });
  }
});

// ========================
// FEE MANAGEMENT (PKR)
// ========================
router.get('/fees', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const user = req.authUser!;
    const [challans, payments, studentRows, classRows] = await Promise.all([
      db.select().from(feeChallans).orderBy(desc(feeChallans.id)),
      db.select().from(feePayments).orderBy(desc(feePayments.id)),
      db.select().from(students),
      db.select().from(classes),
    ]);

    const visibleChallans =
      user.role === 'student' && user.linkedEntityId
        ? challans.filter((c) => c.studentId === user.linkedEntityId)
        : challans;

    const visibleIds = new Set(visibleChallans.map((c) => c.id));
    const visiblePayments = payments.filter((p) => visibleIds.has(p.challanId));

    const enrichedChallans = visibleChallans.map((c) => {
      const st = studentRows.find((s) => s.id === c.studentId);
      const cls = st ? classRows.find((cl) => cl.id === st.classId) : undefined;
      return {
        ...c,
        studentName: st?.fullName ?? '',
        rollNumber: st?.rollNumber ?? '',
        guardianName: st?.guardianName ?? '',
        guardianPhone: st?.guardianPhone ?? '',
        className: cls ? `${cls.name} (${cls.section} · ${cls.academicGroup})` : '',
        balanceDue: Math.max(0, c.totalPayable - c.paidAmount),
      };
    });

    const defaulters = enrichedChallans.filter((c) => c.balanceDue > 0);
    const totalExpected = enrichedChallans.reduce((acc, c) => acc + c.totalPayable, 0);
    const totalCollected = enrichedChallans.reduce((acc, c) => acc + c.paidAmount, 0);
    const totalPending = enrichedChallans.reduce((acc, c) => acc + c.balanceDue, 0);

    // Monthly aggregation
    const monthlyMap = new Map<string, { month: string; billed: number; collected: number; pending: number }>();
    enrichedChallans.forEach((c) => {
      const cur = monthlyMap.get(c.month) ?? { month: c.month, billed: 0, collected: 0, pending: 0 };
      cur.billed += c.totalPayable;
      cur.collected += c.paidAmount;
      cur.pending += c.balanceDue;
      monthlyMap.set(c.month, cur);
    });

    res.json({
      challans: enrichedChallans,
      payments: visiblePayments,
      defaulters,
      summary: { totalExpected, totalCollected, totalPending },
      monthlyReport: Array.from(monthlyMap.values()).sort((a, b) => b.month.localeCompare(a.month)),
    });
  } catch (error) {
    console.error('Get fees error:', error);
    res.status(500).json({ error: 'Failed to load fee records.' });
  }
});

router.post('/fees/challans', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const b = req.body ?? {};
    const studentId = Number(b.studentId);
    const stRows = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (!stRows[0]) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const tuition = Number(b.tuitionAmount) || 0;
    const exam = Number(b.examAmount) || 0;
    const admission = Number(b.admissionAmount) || 0;
    const fine = Number(b.fineAmount) || 0;
    const discount = Number(b.discountAmount) || 0;
    const totalPayable = Math.max(0, tuition + exam + admission + fine - discount);
    const month = String(b.month || new Date().toISOString().slice(0, 7));
    const challanNumber = `CH-${month.replace('-', '')}-${Math.floor(1000 + Math.random() * 8999)}`;

    const inserted = await db
      .insert(feeChallans)
      .values({
        challanNumber,
        studentId,
        feeType: String(b.feeType || 'Monthly'),
        month,
        tuitionAmount: tuition,
        examAmount: exam,
        admissionAmount: admission,
        fineAmount: fine,
        discountAmount: discount,
        totalPayable,
        paidAmount: 0,
        dueDate: String(b.dueDate || `${month}-10`),
        status: 'Unpaid',
        notes: String(b.notes || ''),
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CREATE_CHALLAN',
      module: 'Fee',
      details: `Generated ${challanNumber} for ${stRows[0].fullName} (PKR ${totalPayable})`,
    });

    res.status(201).json({ challan: inserted[0] });
  } catch (error) {
    console.error('Create challan error:', error);
    res.status(500).json({ error: 'Failed to create fee challan.' });
  }
});

router.post('/fees/generate-monthly', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { classId, month, dueDate } = req.body ?? {};
    const targetMonth = String(month || new Date().toISOString().slice(0, 7));
    const targetDue = String(dueDate || `${targetMonth}-10`);

    const [studentRows, classRows, existingChallans] = await Promise.all([
      db.select().from(students).where(eq(students.status, 'Active')),
      db.select().from(classes),
      db.select().from(feeChallans).where(eq(feeChallans.month, targetMonth)),
    ]);

    const targets = classId ? studentRows.filter((s) => s.classId === Number(classId)) : studentRows;
    const existingStudentIds = new Set(
      existingChallans.filter((c) => c.feeType === 'Monthly').map((c) => c.studentId),
    );

    const toCreate = targets.filter((s) => !existingStudentIds.has(s.id));
    if (toCreate.length === 0) {
      res.json({ message: `Monthly challans for ${targetMonth} are already generated for selected students.`, count: 0 });
      return;
    }

    const values = toCreate.map((s, idx) => {
      const cls = classRows.find((c) => c.id === s.classId);
      const tuition = cls?.monthlyTuitionFee ?? 4500;
      const discount = s.monthlyDiscount ?? 0;
      const total = Math.max(0, tuition - discount);
      return {
        challanNumber: `CH-${targetMonth.replace('-', '')}-${s.id}-${String(idx + 1).padStart(2, '0')}`,
        studentId: s.id,
        feeType: 'Monthly',
        month: targetMonth,
        tuitionAmount: tuition,
        examAmount: 0,
        admissionAmount: 0,
        fineAmount: 0,
        discountAmount: discount,
        totalPayable: total,
        paidAmount: 0,
        dueDate: targetDue,
        status: 'Unpaid',
        notes: s.scholarshipName ? `Scholarship: ${s.scholarshipName}` : '',
      };
    });

    await db.insert(feeChallans).values(values);

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'BULK_CHALLANS',
      module: 'Fee',
      details: `Generated ${values.length} monthly fee challans for ${targetMonth}`,
    });

    res.status(201).json({ message: `Generated ${values.length} monthly fee challan(s).`, count: values.length });
  } catch (error) {
    console.error('Bulk generate challans error:', error);
    res.status(500).json({ error: 'Failed to generate monthly challans.' });
  }
});

router.post('/fees/collect', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { challanId, amount, paymentMethod, paymentDate } = req.body ?? {};
    const id = Number(challanId);
    const payAmt = Number(amount);
    if (!Number.isFinite(id) || !Number.isFinite(payAmt) || payAmt <= 0) {
      res.status(400).json({ error: 'Valid challan and positive payment amount required.' });
      return;
    }

    const rows = await db.select().from(feeChallans).where(eq(feeChallans.id, id)).limit(1);
    const ch = rows[0];
    if (!ch) {
      res.status(404).json({ error: 'Challan not found.' });
      return;
    }

    const remaining = Math.max(0, ch.totalPayable - ch.paidAmount);
    const appliedAmount = Math.min(payAmt, remaining);
    if (appliedAmount <= 0) {
      res.status(400).json({ error: 'This challan is already fully paid.' });
      return;
    }

    const newPaid = ch.paidAmount + appliedAmount;
    const newStatus = newPaid >= ch.totalPayable ? 'Paid' : 'Partial';
    const pDate = String(paymentDate || new Date().toISOString().slice(0, 10));
    const receiptNumber = `RCP-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;

    await db
      .update(feeChallans)
      .set({ paidAmount: newPaid, status: newStatus, paidDate: pDate })
      .where(eq(feeChallans.id, id));

    const payment = await db
      .insert(feePayments)
      .values({
        challanId: id,
        receiptNumber,
        amount: appliedAmount,
        paymentMethod: String(paymentMethod || 'Cash'),
        paymentDate: pDate,
        collectedBy: req.authUser!.fullName,
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'COLLECT_FEE',
      module: 'Fee',
      details: `Collected PKR ${appliedAmount} for ${ch.challanNumber} (${receiptNumber})`,
    });

    res.json({ payment: payment[0], status: newStatus });
  } catch (error) {
    console.error('Collect fee error:', error);
    res.status(500).json({ error: 'Failed to collect fee payment.' });
  }
});

router.delete('/fees/challans/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(feeChallans).where(eq(feeChallans.id, id));
    res.json({ message: 'Challan deleted.' });
  } catch (error) {
    console.error('Delete challan error:', error);
    res.status(500).json({ error: 'Failed to delete challan.' });
  }
});

export default router;

import { Router } from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  attendanceRecords,
  classes,
  exams,
  feeChallans,
  notices,
  salarySlips,
  students,
  subjects,
  teacherLeaves,
  teachers,
  users,
} from '../../db/schema.ts';
import { logActivity, requireAuth, requireRole, type AuthRequest } from '../auth.ts';
import { ensureCollegeSeeded } from '../seed.ts';

const router = Router();

// Dashboard Overview
router.get('/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const today = new Date().toISOString().slice(0, 10);
    const user = req.authUser!;

    const [allStudents, allTeachers, allClasses, todayAttendance, allChallans, allExams, allNotices] = await Promise.all([
      db.select().from(students),
      db.select().from(teachers),
      db.select().from(classes),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.date, today)),
      db.select().from(feeChallans),
      db.select().from(exams).orderBy(desc(exams.id)),
      db.select().from(notices).orderBy(desc(notices.id)).limit(10),
    ]);

    const activeStudents = allStudents.filter((s) => s.status === 'Active');
    const activeTeachers = allTeachers.filter((t) => t.status === 'Active');

    const studentAttToday = todayAttendance.filter((a) => a.entityType === 'student');
    const presentStudentsToday = studentAttToday.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const teacherAttToday = todayAttendance.filter((a) => a.entityType === 'teacher');
    const presentTeachersToday = teacherAttToday.filter((a) => a.status === 'Present' || a.status === 'Late').length;

    const totalFeeCollected = allChallans.reduce((acc, c) => acc + c.paidAmount, 0);
    const totalPendingFee = allChallans.reduce((acc, c) => acc + Math.max(0, c.totalPayable - c.paidAmount), 0);

    // Filter notices by role
    const visibleNotices = allNotices.filter((n) => {
      if (user.role === 'admin') return true;
      if (n.audience === 'All') return true;
      if (user.role === 'teacher') return n.audience === 'Teachers';
      return n.audience === 'Students' || n.audience === 'Parents';
    });

    // Student-specific stats if logged in as student
    let studentSummary = null;
    if (user.role === 'student' && user.linkedEntityId) {
      const myChallans = allChallans.filter((c) => c.studentId === user.linkedEntityId);
      const myAtt = await db
        .select()
        .from(attendanceRecords)
        .where(and(eq(attendanceRecords.entityType, 'student'), eq(attendanceRecords.entityId, user.linkedEntityId)));
      const presentCount = myAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
      studentSummary = {
        pendingFee: myChallans.reduce((acc, c) => acc + Math.max(0, c.totalPayable - c.paidAmount), 0),
        paidFee: myChallans.reduce((acc, c) => acc + c.paidAmount, 0),
        attendancePercent: myAtt.length ? Math.round((presentCount / myAtt.length) * 100) : 100,
        totalClassesAttended: presentCount,
        totalAttendanceDays: myAtt.length,
      };
    }

    // Class strength breakdown
    const classBreakdown = allClasses.map((cls) => ({
      id: cls.id,
      label: `${cls.name} · ${cls.section} (${cls.academicGroup})`,
      studentCount: activeStudents.filter((s) => s.classId === cls.id).length,
      monthlyTuitionFee: cls.monthlyTuitionFee,
    }));

    res.json({
      stats: {
        totalStudents: activeStudents.length,
        totalTeachers: activeTeachers.length,
        totalClasses: allClasses.length,
        studentPresentToday: presentStudentsToday,
        studentMarkedToday: studentAttToday.length,
        teacherPresentToday: presentTeachersToday,
        teacherMarkedToday: teacherAttToday.length,
        totalFeeCollected,
        totalPendingFee,
      },
      upcomingExams: allExams.slice(0, 4),
      notices: visibleNotices.slice(0, 5),
      classBreakdown,
      studentSummary,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to load dashboard data.' });
  }
});

// Classes & Subjects
router.get('/classes', requireAuth, async (_req, res) => {
  try {
    await ensureCollegeSeeded();
    const [classRows, subjectRows, teacherRows, studentRows] = await Promise.all([
      db.select().from(classes).orderBy(classes.id),
      db.select().from(subjects).orderBy(subjects.id),
      db.select().from(teachers),
      db.select().from(students),
    ]);

    const enriched = classRows.map((c) => {
      const incharge = teacherRows.find((t) => t.id === c.inchargeTeacherId);
      const classSubjects = subjectRows
        .filter((s) => s.classId === c.id)
        .map((s) => ({
          ...s,
          teacherName: teacherRows.find((t) => t.id === s.teacherId)?.fullName ?? 'Unassigned',
        }));
      return {
        ...c,
        inchargeName: incharge?.fullName ?? 'Unassigned',
        studentCount: studentRows.filter((st) => st.classId === c.id && st.status === 'Active').length,
        subjects: classSubjects,
      };
    });

    res.json({ classes: enriched, subjects: subjectRows });
  } catch (error) {
    console.error('Get classes error:', error);
    res.status(500).json({ error: 'Failed to load classes and subjects.' });
  }
});

router.post('/classes', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const {
      name,
      section,
      academicGroup,
      inchargeTeacherId,
      roomNumber,
      monthlyTuitionFee,
      admissionFee,
      examFee,
    } = req.body ?? {};
    if (!name || !section || !academicGroup) {
      res.status(400).json({ error: 'Class name, section, and academic group are required.' });
      return;
    }

    const inserted = await db
      .insert(classes)
      .values({
        name: String(name),
        section: String(section),
        academicGroup: String(academicGroup),
        inchargeTeacherId: inchargeTeacherId ? Number(inchargeTeacherId) : null,
        roomNumber: String(roomNumber || 'Room 101'),
        monthlyTuitionFee: Number(monthlyTuitionFee) || 4500,
        admissionFee: Number(admissionFee) || 5000,
        examFee: Number(examFee) || 1500,
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CREATE_CLASS',
      module: 'Classes',
      details: `Created class ${name} (${section} - ${academicGroup})`,
    });

    res.status(201).json({ classItem: inserted[0] });
  } catch (error) {
    console.error('Create class error:', error);
    res.status(500).json({ error: 'Failed to create class.' });
  }
});

router.put('/classes/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const {
      name,
      section,
      academicGroup,
      inchargeTeacherId,
      roomNumber,
      monthlyTuitionFee,
      admissionFee,
      examFee,
    } = req.body ?? {};
    const updated = await db
      .update(classes)
      .set({
        name: String(name),
        section: String(section),
        academicGroup: String(academicGroup),
        inchargeTeacherId: inchargeTeacherId ? Number(inchargeTeacherId) : null,
        roomNumber: String(roomNumber || 'Room 101'),
        monthlyTuitionFee: Number(monthlyTuitionFee) || 4500,
        admissionFee: Number(admissionFee) || 5000,
        examFee: Number(examFee) || 1500,
      })
      .where(eq(classes.id, id))
      .returning();

    if (!updated.length) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'UPDATE_CLASS',
      module: 'Classes',
      details: `Updated class ${updated[0].name} (${updated[0].section})`,
    });

    res.json({ classItem: updated[0] });
  } catch (error) {
    console.error('Update class error:', error);
    res.status(500).json({ error: 'Failed to update class.' });
  }
});

router.delete('/classes/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const enrolled = await db.select({ id: students.id }).from(students).where(eq(students.classId, id)).limit(1);
    if (enrolled.length > 0) {
      res.status(409).json({ error: 'Cannot delete a class with enrolled students. Promote or transfer students first.' });
      return;
    }
    await db.delete(classes).where(eq(classes.id, id));
    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'DELETE_CLASS',
      module: 'Classes',
      details: `Deleted class ID ${id}`,
    });
    res.json({ message: 'Class deleted.' });
  } catch (error) {
    console.error('Delete class error:', error);
    res.status(500).json({ error: 'Failed to delete class.' });
  }
});

router.post('/subjects', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { code, name, classId, teacherId, totalMarks, passingMarks } = req.body ?? {};
    if (!code || !name || !classId) {
      res.status(400).json({ error: 'Subject code, name, and class are required.' });
      return;
    }
    const inserted = await db
      .insert(subjects)
      .values({
        code: String(code).toUpperCase(),
        name: String(name),
        classId: Number(classId),
        teacherId: teacherId ? Number(teacherId) : null,
        totalMarks: Number(totalMarks) || 100,
        passingMarks: Number(passingMarks) || 33,
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CREATE_SUBJECT',
      module: 'Classes',
      details: `Added subject ${name} (${code})`,
    });

    res.status(201).json({ subject: inserted[0] });
  } catch (error) {
    console.error('Create subject error:', error);
    res.status(500).json({ error: 'Failed to add subject.' });
  }
});

router.delete('/subjects/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(subjects).where(eq(subjects.id, id));
    res.json({ message: 'Subject deleted.' });
  } catch (error) {
    console.error('Delete subject error:', error);
    res.status(500).json({ error: 'Failed to delete subject.' });
  }
});

// Students Module
router.get('/students', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const user = req.authUser!;
    const [studentRows, classRows] = await Promise.all([
      db.select().from(students).orderBy(students.rollNumber),
      db.select().from(classes),
    ]);

    let filtered = studentRows;
    if (user.role === 'student') {
      filtered = user.linkedEntityId
        ? studentRows.filter((s) => s.id === user.linkedEntityId)
        : [];
    }

    const enriched = filtered.map((s) => {
      const cls = classRows.find((c) => c.id === s.classId);
      return {
        ...s,
        className: cls?.name ?? '',
        section: cls?.section ?? '',
        academicGroup: cls?.academicGroup ?? '',
      };
    });

    res.json({ students: enriched });
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({ error: 'Failed to load students.' });
  }
});

router.post('/students', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const b = req.body ?? {};
    if (!b.rollNumber || !b.fullName || !b.bFormCnic || !b.guardianName || !b.classId) {
      res.status(400).json({ error: 'Roll number, name, B-Form/CNIC, guardian, and class are required.' });
      return;
    }

    const admissionNumber = b.admissionNumber || `ADM-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
    const inserted = await db
      .insert(students)
      .values({
        rollNumber: String(b.rollNumber).trim().toUpperCase(),
        admissionNumber: String(admissionNumber).trim().toUpperCase(),
        fullName: String(b.fullName).trim(),
        bFormCnic: String(b.bFormCnic).trim(),
        dateOfBirth: String(b.dateOfBirth || '2010-01-01'),
        gender: String(b.gender || 'Male'),
        guardianName: String(b.guardianName).trim(),
        guardianCnic: String(b.guardianCnic || b.bFormCnic).trim(),
        guardianPhone: String(b.guardianPhone || '').trim(),
        address: String(b.address || '').trim(),
        classId: Number(b.classId),
        admissionDate: String(b.admissionDate || new Date().toISOString().slice(0, 10)),
        monthlyDiscount: Number(b.monthlyDiscount) || 0,
        scholarshipName: String(b.scholarshipName || ''),
        status: 'Active',
        photoUrl: String(b.photoUrl || ''),
      })
      .returning();

    const st = inserted[0];
    await db
      .insert(users)
      .values({
        email: `${st.rollNumber.toLowerCase()}@student.darulilm.edu.pk`,
        username: st.rollNumber.toLowerCase(),
        fullName: st.fullName,
        role: 'student',
        linkedEntityId: st.id,
        isActive: true,
      })
      .onConflictDoNothing();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'ADMIT_STUDENT',
      module: 'Students',
      details: `Admitted ${st.fullName} (${st.rollNumber})`,
    });

    res.status(201).json({ student: st });
  } catch (error) {
    console.error('Create student error:', error);
    res.status(500).json({ error: 'Failed to admit student. Ensure Roll Number is unique.' });
  }
});

router.put('/students/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(students)
      .set({
        rollNumber: String(b.rollNumber).trim().toUpperCase(),
        fullName: String(b.fullName).trim(),
        bFormCnic: String(b.bFormCnic).trim(),
        dateOfBirth: String(b.dateOfBirth),
        gender: String(b.gender),
        guardianName: String(b.guardianName).trim(),
        guardianCnic: String(b.guardianCnic).trim(),
        guardianPhone: String(b.guardianPhone).trim(),
        address: String(b.address).trim(),
        classId: Number(b.classId),
        monthlyDiscount: Number(b.monthlyDiscount) || 0,
        scholarshipName: String(b.scholarshipName || ''),
        status: String(b.status || 'Active'),
        photoUrl: String(b.photoUrl || ''),
      })
      .where(eq(students.id, id))
      .returning();

    if (!updated.length) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'UPDATE_STUDENT',
      module: 'Students',
      details: `Updated student ${updated[0].fullName} (${updated[0].rollNumber})`,
    });

    res.json({ student: updated[0] });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({ error: 'Failed to update student record.' });
  }
});

router.post('/students/promote', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { studentIds, targetClassId } = req.body ?? {};
    if (!Array.isArray(studentIds) || !studentIds.length || !targetClassId) {
      res.status(400).json({ error: 'Select students and target class for promotion.' });
      return;
    }
    const ids = studentIds.map(Number).filter(Number.isFinite);
    await db
      .update(students)
      .set({ classId: Number(targetClassId) })
      .where(inArray(students.id, ids));

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'PROMOTE_STUDENTS',
      module: 'Students',
      details: `Promoted ${ids.length} student(s) to class ID ${targetClassId}`,
    });

    res.json({ message: `${ids.length} student(s) promoted successfully.` });
  } catch (error) {
    console.error('Promote students error:', error);
    res.status(500).json({ error: 'Failed to promote students.' });
  }
});

router.post('/students/:id/leaving', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const { leavingDate, leavingReason, status } = req.body ?? {};
    const updated = await db
      .update(students)
      .set({
        status: status === 'Graduated' ? 'Graduated' : 'Left',
        leavingDate: String(leavingDate || new Date().toISOString().slice(0, 10)),
        leavingReason: String(leavingReason || 'Completed studies / Transfer requested'),
      })
      .where(eq(students.id, id))
      .returning();

    if (!updated.length) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'LEAVING_CERTIFICATE',
      module: 'Students',
      details: `Issued leaving status (${updated[0].status}) for ${updated[0].fullName}`,
    });

    res.json({ student: updated[0] });
  } catch (error) {
    console.error('Leaving certificate error:', error);
    res.status(500).json({ error: 'Failed to update student leaving record.' });
  }
});

router.delete('/students/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(students).where(eq(students.id, id));
    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'DELETE_STUDENT',
      module: 'Students',
      details: `Deleted student ID ${id}`,
    });
    res.json({ message: 'Student deleted.' });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({ error: 'Failed to delete student.' });
  }
});

// Teachers & Staff Module
router.get('/teachers', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCollegeSeeded();
    const user = req.authUser!;
    const [teacherRows, subjectRows, classRows, leaveRows, slipRows] = await Promise.all([
      db.select().from(teachers).orderBy(teachers.employeeCode),
      db.select().from(subjects),
      db.select().from(classes),
      db.select().from(teacherLeaves).orderBy(desc(teacherLeaves.id)),
      db.select().from(salarySlips).orderBy(desc(salarySlips.id)),
    ]);

    const visibleTeachers =
      user.role === 'teacher' && user.linkedEntityId
        ? teacherRows.filter((t) => t.id === user.linkedEntityId)
        : teacherRows;

    const enriched = visibleTeachers.map((t) => ({
      ...t,
      assignedClasses: classRows.filter((c) => c.inchargeTeacherId === t.id),
      assignedSubjects: subjectRows
        .filter((s) => s.teacherId === t.id)
        .map((s) => {
          const cls = classRows.find((c) => c.id === s.classId);
          return { ...s, classLabel: cls ? `${cls.name} (${cls.section})` : '' };
        }),
    }));

    const visibleLeaves =
      user.role === 'teacher' && user.linkedEntityId
        ? leaveRows.filter((l) => l.teacherId === user.linkedEntityId)
        : leaveRows;

    const visibleSlips =
      user.role === 'teacher' && user.linkedEntityId
        ? slipRows.filter((s) => s.teacherId === user.linkedEntityId)
        : slipRows;

    res.json({
      teachers: enriched,
      leaves: visibleLeaves.map((l) => ({
        ...l,
        teacherName: teacherRows.find((t) => t.id === l.teacherId)?.fullName ?? '',
      })),
      salarySlips: visibleSlips.map((s) => ({
        ...s,
        teacherName: teacherRows.find((t) => t.id === s.teacherId)?.fullName ?? '',
        employeeCode: teacherRows.find((t) => t.id === s.teacherId)?.employeeCode ?? '',
        designation: teacherRows.find((t) => t.id === s.teacherId)?.designation ?? '',
      })),
    });
  } catch (error) {
    console.error('Get teachers error:', error);
    res.status(500).json({ error: 'Failed to load faculty and staff records.' });
  }
});

router.post('/teachers', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const b = req.body ?? {};
    if (!b.employeeCode || !b.fullName || !b.cnic || !b.email || !b.qualification) {
      res.status(400).json({ error: 'Employee code, name, CNIC, email, and qualification are required.' });
      return;
    }

    const inserted = await db
      .insert(teachers)
      .values({
        employeeCode: String(b.employeeCode).trim().toUpperCase(),
        fullName: String(b.fullName).trim(),
        cnic: String(b.cnic).trim(),
        phone: String(b.phone || '').trim(),
        email: String(b.email).trim().toLowerCase(),
        qualification: String(b.qualification).trim(),
        designation: String(b.designation || 'Lecturer').trim(),
        department: String(b.department || 'General').trim(),
        joiningDate: String(b.joiningDate || new Date().toISOString().slice(0, 10)),
        monthlySalary: Number(b.monthlySalary) || 55000,
        status: 'Active',
        photoUrl: String(b.photoUrl || ''),
      })
      .returning();

    const tr = inserted[0];
    await db
      .insert(users)
      .values({
        email: tr.email,
        username: tr.employeeCode.toLowerCase(),
        fullName: tr.fullName,
        role: 'teacher',
        linkedEntityId: tr.id,
        isActive: true,
      })
      .onConflictDoNothing();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CREATE_TEACHER',
      module: 'Teachers',
      details: `Added faculty ${tr.fullName} (${tr.employeeCode})`,
    });

    res.status(201).json({ teacher: tr });
  } catch (error) {
    console.error('Create teacher error:', error);
    res.status(500).json({ error: 'Failed to add staff member. Employee code must be unique.' });
  }
});

router.put('/teachers/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const b = req.body ?? {};
    const updated = await db
      .update(teachers)
      .set({
        fullName: String(b.fullName).trim(),
        cnic: String(b.cnic).trim(),
        phone: String(b.phone).trim(),
        email: String(b.email).trim().toLowerCase(),
        qualification: String(b.qualification).trim(),
        designation: String(b.designation).trim(),
        department: String(b.department).trim(),
        monthlySalary: Number(b.monthlySalary) || 55000,
        status: String(b.status || 'Active'),
      })
      .where(eq(teachers.id, id))
      .returning();

    if (!updated.length) {
      res.status(404).json({ error: 'Teacher not found.' });
      return;
    }

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'UPDATE_TEACHER',
      module: 'Teachers',
      details: `Updated faculty ${updated[0].fullName}`,
    });

    res.json({ teacher: updated[0] });
  } catch (error) {
    console.error('Update teacher error:', error);
    res.status(500).json({ error: 'Failed to update teacher.' });
  }
});

router.delete('/teachers/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    await db.delete(teachers).where(eq(teachers.id, id));
    res.json({ message: 'Teacher removed.' });
  } catch (error) {
    console.error('Delete teacher error:', error);
    res.status(500).json({ error: 'Failed to delete teacher.' });
  }
});

router.post('/teacher-leaves', requireAuth, requireRole('admin', 'teacher'), async (req: AuthRequest, res) => {
  try {
    const { teacherId, fromDate, toDate, leaveType, reason } = req.body ?? {};
    const effectiveTeacherId =
      req.authUser!.role === 'teacher' ? req.authUser!.linkedEntityId : Number(teacherId);
    if (!effectiveTeacherId || !fromDate || !toDate || !reason) {
      res.status(400).json({ error: 'Teacher, dates, and reason are required.' });
      return;
    }

    const inserted = await db
      .insert(teacherLeaves)
      .values({
        teacherId: effectiveTeacherId,
        fromDate: String(fromDate),
        toDate: String(toDate),
        leaveType: String(leaveType || 'Casual'),
        reason: String(reason),
        status: req.authUser!.role === 'admin' ? 'Approved' : 'Pending',
      })
      .returning();

    res.status(201).json({ leave: inserted[0] });
  } catch (error) {
    console.error('Create leave error:', error);
    res.status(500).json({ error: 'Failed to submit leave request.' });
  }
});

router.put('/teacher-leaves/:id', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const { status } = req.body ?? {};
    const updated = await db
      .update(teacherLeaves)
      .set({ status: String(status) })
      .where(eq(teacherLeaves.id, id))
      .returning();
    res.json({ leave: updated[0] });
  } catch (error) {
    console.error('Update leave error:', error);
    res.status(500).json({ error: 'Failed to update leave status.' });
  }
});

router.post('/salary-slips', requireAuth, requireRole('admin'), async (req: AuthRequest, res) => {
  try {
    const { teacherId, month, allowances, deductions, status } = req.body ?? {};
    const tr = await db.select().from(teachers).where(eq(teachers.id, Number(teacherId))).limit(1);
    if (!tr[0]) {
      res.status(404).json({ error: 'Teacher not found.' });
      return;
    }
    const basic = tr[0].monthlySalary;
    const allow = Number(allowances) || 0;
    const ded = Number(deductions) || 0;
    const net = Math.max(0, basic + allow - ded);

    const inserted = await db
      .insert(salarySlips)
      .values({
        teacherId: tr[0].id,
        month: String(month || new Date().toISOString().slice(0, 7)),
        basicSalary: basic,
        allowances: allow,
        deductions: ded,
        netSalary: net,
        status: status === 'Pending' ? 'Pending' : 'Paid',
        paidDate: status === 'Pending' ? '' : new Date().toISOString().slice(0, 10),
      })
      .returning();

    await logActivity({
      userId: req.authUser!.id,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'GENERATE_SALARY_SLIP',
      module: 'Teachers',
      details: `Generated salary slip for ${tr[0].fullName} (${month}): PKR ${net}`,
    });

    res.status(201).json({ salarySlip: inserted[0] });
  } catch (error) {
    console.error('Salary slip error:', error);
    res.status(500).json({ error: 'Failed to generate salary slip.' });
  }
});

export default router;

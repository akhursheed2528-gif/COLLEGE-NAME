import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  attendanceRecords,
  classes,
  collegeSettings,
  examMarks,
  examSchedules,
  exams,
  expensesAndIncome,
  feeChallans,
  feePayments,
  notices,
  salarySlips,
  students,
  subjects,
  teacherLeaves,
  teachers,
  timetableSlots,
  users,
} from '../db/schema.ts';

export const DEFAULT_GRADING_RULES = [
  { grade: 'A+', minPercentage: 90, maxPercentage: 100, gpa: '4.0', remarks: 'Outstanding' },
  { grade: 'A', minPercentage: 80, maxPercentage: 89.99, gpa: '3.7', remarks: 'Excellent' },
  { grade: 'B', minPercentage: 70, maxPercentage: 79.99, gpa: '3.0', remarks: 'Very Good' },
  { grade: 'C', minPercentage: 60, maxPercentage: 69.99, gpa: '2.5', remarks: 'Good' },
  { grade: 'D', minPercentage: 50, maxPercentage: 59.99, gpa: '2.0', remarks: 'Satisfactory' },
  { grade: 'E', minPercentage: 40, maxPercentage: 49.99, gpa: '1.5', remarks: 'Pass' },
  { grade: 'F', minPercentage: 0, maxPercentage: 39.99, gpa: '0.0', remarks: 'Fail - Needs Improvement' },
];

let seedPromise: Promise<void> | null = null;

export async function ensureCollegeSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().finally(() => {
    seedPromise = null;
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  try {
    const settingsCount = await db.select({ value: count() }).from(collegeSettings);
    if ((settingsCount[0]?.value ?? 0) === 0) {
      await db.insert(collegeSettings).values({
        collegeName: 'DAR UL ILM College',
        collegeTagline: 'Knowledge Is Light · علم نور ہے',
        address: 'Plot 14-B, Education Avenue, Johar Town, Lahore',
        phone: '+92 42 3578 1400',
        email: 'principal@darulilm.edu.pk',
        sessionYear: '2026-2027',
        logoUrl: '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg',
        currency: 'PKR',
        gradingRulesJson: JSON.stringify(DEFAULT_GRADING_RULES),
      });
    }

    const classCount = await db.select({ value: count() }).from(classes);
    if ((classCount[0]?.value ?? 0) > 0) {
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const currentMonth = today.slice(0, 7);

    // 1. Seed Teachers
    const insertedTeachers = await db
      .insert(teachers)
      .values([
        {
          employeeCode: 'DUI-FAC-101',
          fullName: 'Prof. Tariq Mahmood',
          cnic: '35202-1948271-1',
          phone: '0300-4418290',
          email: 'tariq.mahmood@darulilm.edu.pk',
          qualification: 'M.Phil Physics (PU)',
          designation: 'Senior Lecturer',
          department: 'Physics',
          joiningDate: '2022-08-15',
          monthlySalary: 78000,
          status: 'Active',
        },
        {
          employeeCode: 'DUI-FAC-102',
          fullName: 'Dr. Ayesha Siddiqui',
          cnic: '35201-7728192-4',
          phone: '0321-8841203',
          email: 'ayesha.siddiqui@darulilm.edu.pk',
          qualification: 'Ph.D. Chemistry',
          designation: 'Head of Science',
          department: 'Chemistry',
          joiningDate: '2021-03-01',
          monthlySalary: 88000,
          status: 'Active',
        },
        {
          employeeCode: 'DUI-FAC-103',
          fullName: 'Prof. Kamran Qureshi',
          cnic: '35202-6619201-3',
          phone: '0333-4120987',
          email: 'kamran.qureshi@darulilm.edu.pk',
          qualification: 'M.Phil Mathematics (GCU)',
          designation: 'Subject Specialist',
          department: 'Mathematics',
          joiningDate: '2023-01-10',
          monthlySalary: 72000,
          status: 'Active',
        },
        {
          employeeCode: 'DUI-FAC-104',
          fullName: 'Ms. Sana Farooq',
          cnic: '35202-5510293-8',
          phone: '0345-9901823',
          email: 'sana.farooq@darulilm.edu.pk',
          qualification: 'MS Computer Science',
          designation: 'Lecturer ICS',
          department: 'Computer Science',
          joiningDate: '2023-09-01',
          monthlySalary: 68000,
          status: 'Active',
        },
        {
          employeeCode: 'DUI-FAC-105',
          fullName: 'Prof. Zubair Ahmed',
          cnic: '35201-3349182-5',
          phone: '0301-7762910',
          email: 'zubair.ahmed@darulilm.edu.pk',
          qualification: 'M.A English Literature',
          designation: 'Senior Lecturer',
          department: 'English',
          joiningDate: '2022-04-12',
          monthlySalary: 64000,
          status: 'Active',
        },
        {
          employeeCode: 'DUI-FAC-106',
          fullName: 'Prof. Bilal Chaudhry',
          cnic: '35202-8829104-7',
          phone: '0312-5540192',
          email: 'bilal.chaudhry@darulilm.edu.pk',
          qualification: 'M.Com (Hons) Finance',
          designation: 'Lecturer Commerce',
          department: 'Commerce',
          joiningDate: '2024-02-01',
          monthlySalary: 62000,
          status: 'Active',
        },
      ])
      .returning();

    const [t1, t2, t3, t4, t5, t6] = insertedTeachers;

    // Seed Teacher User Accounts (passwords can be claimed/set via Security or Forgot/Claim flow)
    await db
      .insert(users)
      .values(
        insertedTeachers.map((t) => ({
          email: t.email,
          username: t.employeeCode.toLowerCase(),
          fullName: t.fullName,
          role: 'teacher',
          linkedEntityId: t.id,
          isActive: true,
        })),
      )
      .onConflictDoNothing();

    // Seed Salary Slips & Teacher Leaves
    await db.insert(salarySlips).values([
      {
        teacherId: t1.id,
        month: currentMonth,
        basicSalary: t1.monthlySalary,
        allowances: 5000,
        deductions: 0,
        netSalary: t1.monthlySalary + 5000,
        status: 'Paid',
        paidDate: today,
      },
      {
        teacherId: t2.id,
        month: currentMonth,
        basicSalary: t2.monthlySalary,
        allowances: 7000,
        deductions: 0,
        netSalary: t2.monthlySalary + 7000,
        status: 'Paid',
        paidDate: today,
      },
      {
        teacherId: t3.id,
        month: currentMonth,
        basicSalary: t3.monthlySalary,
        allowances: 3000,
        deductions: 1500,
        netSalary: t3.monthlySalary + 1500,
        status: 'Pending',
        paidDate: '',
      },
    ]);

    await db.insert(teacherLeaves).values([
      {
        teacherId: t5.id,
        fromDate: today,
        toDate: today,
        leaveType: 'Casual',
        reason: 'Family medical appointment',
        status: 'Approved',
      },
    ]);

    // 2. Seed Classes (Pre-9th, 9th, 10th, 11th (1st Year), 12th (2nd Year))
    const insertedClasses = await db
      .insert(classes)
      .values([
        {
          name: 'Pre-9th',
          section: 'A',
          academicGroup: 'Science',
          inchargeTeacherId: t5.id,
          roomNumber: 'Room 101',
          monthlyTuitionFee: 4000,
          admissionFee: 5000,
          examFee: 1200,
        },
        {
          name: '9th',
          section: 'A',
          academicGroup: 'Science',
          inchargeTeacherId: t1.id,
          roomNumber: 'Room 102',
          monthlyTuitionFee: 4500,
          admissionFee: 5000,
          examFee: 1500,
        },
        {
          name: '9th',
          section: 'B',
          academicGroup: 'Arts',
          inchargeTeacherId: t5.id,
          roomNumber: 'Room 103',
          monthlyTuitionFee: 4000,
          admissionFee: 4500,
          examFee: 1500,
        },
        {
          name: '10th',
          section: 'A',
          academicGroup: 'Science',
          inchargeTeacherId: t3.id,
          roomNumber: 'Room 104',
          monthlyTuitionFee: 4800,
          admissionFee: 5000,
          examFee: 1800,
        },
        {
          name: '11th (1st Year)',
          section: 'A',
          academicGroup: 'Pre-Medical',
          inchargeTeacherId: t2.id,
          roomNumber: 'Room 201',
          monthlyTuitionFee: 6500,
          admissionFee: 8000,
          examFee: 2200,
        },
        {
          name: '11th (1st Year)',
          section: 'B',
          academicGroup: 'Pre-Engineering',
          inchargeTeacherId: t3.id,
          roomNumber: 'Room 202',
          monthlyTuitionFee: 6500,
          admissionFee: 8000,
          examFee: 2200,
        },
        {
          name: '11th (1st Year)',
          section: 'C',
          academicGroup: 'ICS',
          inchargeTeacherId: t4.id,
          roomNumber: 'CS Lab 1',
          monthlyTuitionFee: 6500,
          admissionFee: 8000,
          examFee: 2200,
        },
        {
          name: '12th (2nd Year)',
          section: 'A',
          academicGroup: 'Commerce',
          inchargeTeacherId: t6.id,
          roomNumber: 'Room 204',
          monthlyTuitionFee: 6000,
          admissionFee: 8000,
          examFee: 2500,
        },
      ])
      .returning();

    const [cPre9, c9A, c9B, c10A, c11Med, c11Eng, c11Ics, c12Com] = insertedClasses;

    // 3. Seed Subjects
    const insertedSubjects = await db
      .insert(subjects)
      .values([
        // 9th Science
        { code: 'PHY-09', name: 'Physics', classId: c9A.id, teacherId: t1.id, totalMarks: 75, passingMarks: 25 },
        { code: 'CHM-09', name: 'Chemistry', classId: c9A.id, teacherId: t2.id, totalMarks: 75, passingMarks: 25 },
        { code: 'MTH-09', name: 'Mathematics', classId: c9A.id, teacherId: t3.id, totalMarks: 75, passingMarks: 25 },
        { code: 'ENG-09', name: 'English', classId: c9A.id, teacherId: t5.id, totalMarks: 75, passingMarks: 25 },
        // 10th Science
        { code: 'PHY-10', name: 'Physics', classId: c10A.id, teacherId: t1.id, totalMarks: 75, passingMarks: 25 },
        { code: 'CHM-10', name: 'Chemistry', classId: c10A.id, teacherId: t2.id, totalMarks: 75, passingMarks: 25 },
        { code: 'MTH-10', name: 'Mathematics', classId: c10A.id, teacherId: t3.id, totalMarks: 75, passingMarks: 25 },
        { code: 'ENG-10', name: 'English', classId: c10A.id, teacherId: t5.id, totalMarks: 75, passingMarks: 25 },
        // 11th Pre-Medical
        { code: 'BIO-11', name: 'Biology', classId: c11Med.id, teacherId: t2.id, totalMarks: 85, passingMarks: 28 },
        { code: 'CHM-11', name: 'Chemistry', classId: c11Med.id, teacherId: t2.id, totalMarks: 85, passingMarks: 28 },
        { code: 'PHY-11', name: 'Physics', classId: c11Med.id, teacherId: t1.id, totalMarks: 85, passingMarks: 28 },
        { code: 'ENG-11', name: 'English', classId: c11Med.id, teacherId: t5.id, totalMarks: 100, passingMarks: 33 },
        // 11th Pre-Engineering
        { code: 'MTH-11E', name: 'Mathematics', classId: c11Eng.id, teacherId: t3.id, totalMarks: 100, passingMarks: 33 },
        { code: 'PHY-11E', name: 'Physics', classId: c11Eng.id, teacherId: t1.id, totalMarks: 85, passingMarks: 28 },
        { code: 'CHM-11E', name: 'Chemistry', classId: c11Eng.id, teacherId: t2.id, totalMarks: 85, passingMarks: 28 },
        // 11th ICS
        { code: 'CSC-11', name: 'Computer Science', classId: c11Ics.id, teacherId: t4.id, totalMarks: 75, passingMarks: 25 },
        { code: 'MTH-11I', name: 'Mathematics', classId: c11Ics.id, teacherId: t3.id, totalMarks: 100, passingMarks: 33 },
        { code: 'STA-11', name: 'Statistics', classId: c11Ics.id, teacherId: t6.id, totalMarks: 100, passingMarks: 33 },
        // 12th Commerce
        { code: 'ACC-12', name: 'Principles of Accounting', classId: c12Com.id, teacherId: t6.id, totalMarks: 100, passingMarks: 33 },
        { code: 'COM-12', name: 'Banking & Finance', classId: c12Com.id, teacherId: t6.id, totalMarks: 75, passingMarks: 25 },
        // Pre-9th & 9th Arts
        { code: 'GSC-P9', name: 'General Science', classId: cPre9.id, teacherId: t1.id, totalMarks: 75, passingMarks: 25 },
        { code: 'ENG-P9', name: 'English Foundation', classId: cPre9.id, teacherId: t5.id, totalMarks: 75, passingMarks: 25 },
        { code: 'GEN-9B', name: 'General Mathematics', classId: c9B.id, teacherId: t3.id, totalMarks: 75, passingMarks: 25 },
        { code: 'CIV-9B', name: 'Civics & Ethics', classId: c9B.id, teacherId: t5.id, totalMarks: 75, passingMarks: 25 },
      ])
      .returning();

    // 4. Seed Students
    const insertedStudents = await db
      .insert(students)
      .values([
        {
          rollNumber: 'DUI-P9-001',
          admissionNumber: 'ADM-2026-001',
          fullName: 'Hamza Tariq',
          bFormCnic: '35202-8812345-1',
          dateOfBirth: '2012-05-14',
          gender: 'Male',
          guardianName: 'Tariq Jamil',
          guardianCnic: '35202-1122334-1',
          guardianPhone: '0300-8812345',
          address: 'House 22, Block C, Johar Town, Lahore',
          classId: cPre9.id,
          admissionDate: '2026-04-01',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-09A-001',
          admissionNumber: 'ADM-2025-101',
          fullName: 'Zainab Fatima',
          bFormCnic: '35202-4490123-2',
          dateOfBirth: '2011-02-19',
          gender: 'Female',
          guardianName: 'Muhammad Farooq',
          guardianCnic: '35202-5543210-1',
          guardianPhone: '0321-4490123',
          address: 'Street 4, Wapda Town, Lahore',
          classId: c9A.id,
          admissionDate: '2025-04-05',
          monthlyDiscount: 1000,
          scholarshipName: 'Merit Scholarship',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-09A-002',
          admissionNumber: 'ADM-2025-102',
          fullName: 'Usman Ali Raza',
          bFormCnic: '35201-7712390-3',
          dateOfBirth: '2011-08-23',
          gender: 'Male',
          guardianName: 'Raza ul Haq',
          guardianCnic: '35201-9988776-5',
          guardianPhone: '0333-7712390',
          address: 'House 19, Faisal Town, Lahore',
          classId: c9A.id,
          admissionDate: '2025-04-07',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-09A-003',
          admissionNumber: 'ADM-2025-103',
          fullName: 'Amina Noor',
          bFormCnic: '35202-6623410-4',
          dateOfBirth: '2011-11-04',
          gender: 'Female',
          guardianName: 'Khalid Mehmood',
          guardianCnic: '35202-1199882-3',
          guardianPhone: '0302-6623410',
          address: 'Flat 8, Township Sector A2, Lahore',
          classId: c9A.id,
          admissionDate: '2025-04-10',
          monthlyDiscount: 500,
          scholarshipName: 'Sibling Concession',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-09B-001',
          admissionNumber: 'ADM-2025-115',
          fullName: 'Saad Bin Waleed',
          bFormCnic: '35202-3310928-5',
          dateOfBirth: '2011-06-30',
          gender: 'Male',
          guardianName: 'Waleed Hassan',
          guardianCnic: '35202-4433221-7',
          guardianPhone: '0345-3310928',
          address: 'Mohalla Shadman, Lahore',
          classId: c9B.id,
          admissionDate: '2025-04-12',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-10A-001',
          admissionNumber: 'ADM-2024-201',
          fullName: 'Muhammad Bilal Aslam',
          bFormCnic: '35202-9910234-1',
          dateOfBirth: '2010-03-11',
          gender: 'Male',
          guardianName: 'Aslam Pervaiz',
          guardianCnic: '35202-7766554-1',
          guardianPhone: '0300-9910234',
          address: 'House 71, Model Town Link Road, Lahore',
          classId: c10A.id,
          admissionDate: '2024-04-02',
          monthlyDiscount: 1200,
          scholarshipName: 'Top Position Holder',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-10A-002',
          admissionNumber: 'ADM-2024-202',
          fullName: 'Hira Sohail',
          bFormCnic: '35201-5520193-6',
          dateOfBirth: '2010-09-27',
          gender: 'Female',
          guardianName: 'Sohail Akram',
          guardianCnic: '35201-4455667-9',
          guardianPhone: '0322-5520193',
          address: 'Block G, Sabzazar, Lahore',
          classId: c10A.id,
          admissionDate: '2024-04-04',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-11M-001',
          admissionNumber: 'ADM-2026-301',
          fullName: 'Ayesha Kamran',
          bFormCnic: '35202-1192837-2',
          dateOfBirth: '2009-01-18',
          gender: 'Female',
          guardianName: 'Kamran Majeed',
          guardianCnic: '35202-6677889-1',
          guardianPhone: '0300-1192837',
          address: 'House 9, Garden Town, Lahore',
          classId: c11Med.id,
          admissionDate: '2026-08-18',
          monthlyDiscount: 1500,
          scholarshipName: 'Matric A+ Scholarship',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-11M-002',
          admissionNumber: 'ADM-2026-302',
          fullName: 'Fatima Zahra',
          bFormCnic: '35202-2283910-8',
          dateOfBirth: '2009-04-09',
          gender: 'Female',
          guardianName: 'Syed Ali Raza',
          guardianCnic: '35202-3344556-7',
          guardianPhone: '0321-2283910',
          address: 'Street 11, Iqbal Town, Lahore',
          classId: c11Med.id,
          admissionDate: '2026-08-19',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-11E-001',
          admissionNumber: 'ADM-2026-311',
          fullName: 'Ahmed Mustafa',
          bFormCnic: '35201-4455123-3',
          dateOfBirth: '2009-07-22',
          gender: 'Male',
          guardianName: 'Mustafa Kamal',
          guardianCnic: '35201-8899001-5',
          guardianPhone: '0334-4455123',
          address: 'House 45, Gulberg III, Lahore',
          classId: c11Eng.id,
          admissionDate: '2026-08-20',
          monthlyDiscount: 1000,
          scholarshipName: 'Science Merit',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-11I-001',
          admissionNumber: 'ADM-2026-321',
          fullName: 'Daniyal Haider',
          bFormCnic: '35202-7788991-1',
          dateOfBirth: '2009-10-15',
          gender: 'Male',
          guardianName: 'Haider Ali',
          guardianCnic: '35202-2233445-1',
          guardianPhone: '0305-7788991',
          address: 'Block K, Valencia Town, Lahore',
          classId: c11Ics.id,
          admissionDate: '2026-08-21',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
        {
          rollNumber: 'DUI-12C-001',
          admissionNumber: 'ADM-2025-401',
          fullName: 'Hassan Raza Butt',
          bFormCnic: '35202-6655443-9',
          dateOfBirth: '2008-12-03',
          gender: 'Male',
          guardianName: 'Tariq Butt',
          guardianCnic: '35202-9900112-3',
          guardianPhone: '0311-6655443',
          address: 'House 12, Samanabad, Lahore',
          classId: c12Com.id,
          admissionDate: '2025-08-15',
          monthlyDiscount: 0,
          scholarshipName: '',
          status: 'Active',
        },
      ])
      .returning();

    // Create student portal user records
    await db
      .insert(users)
      .values(
        insertedStudents.map((s) => ({
          email: `${s.rollNumber.toLowerCase()}@student.darulilm.edu.pk`,
          username: s.rollNumber.toLowerCase(),
          fullName: s.fullName,
          role: 'student',
          linkedEntityId: s.id,
          isActive: true,
        })),
      )
      .onConflictDoNothing();

    // 5. Seed Fee Challans & Receipts
    const challanRows = await db
      .insert(feeChallans)
      .values(
        insertedStudents.map((s, idx) => {
          const cls = insertedClasses.find((c) => c.id === s.classId)!;
          const tuition = cls.monthlyTuitionFee;
          const discount = s.monthlyDiscount;
          const fine = idx % 4 === 2 ? 300 : 0;
          const total = Math.max(0, tuition + fine - discount);
          const isPaid = idx % 3 === 0;
          const isPartial = idx % 3 === 1;
          const paidAmount = isPaid ? total : isPartial ? Math.round(total / 2) : 0;
          const status = isPaid ? 'Paid' : isPartial ? 'Partial' : 'Unpaid';
          return {
            challanNumber: `CH-${currentMonth.replace('-', '')}-${String(idx + 101)}`,
            studentId: s.id,
            feeType: 'Monthly',
            month: currentMonth,
            tuitionAmount: tuition,
            examAmount: 0,
            admissionAmount: 0,
            fineAmount: fine,
            discountAmount: discount,
            totalPayable: total,
            paidAmount,
            dueDate: `${currentMonth}-10`,
            paidDate: paidAmount > 0 ? today : '',
            status,
            notes: s.scholarshipName ? `Scholarship: ${s.scholarshipName}` : '',
          };
        }),
      )
      .returning();

    const paidChallans = challanRows.filter((ch) => ch.paidAmount > 0);
    if (paidChallans.length > 0) {
      await db.insert(feePayments).values(
        paidChallans.map((ch, idx) => ({
          challanId: ch.id,
          receiptNumber: `RCP-${currentMonth.replace('-', '')}-${1001 + idx}`,
          amount: ch.paidAmount,
          paymentMethod: idx % 2 === 0 ? 'Cash' : 'Bank Transfer',
          paymentDate: today,
          collectedBy: 'Accounts Office',
        })),
      );
    }

    // 6. Seed Today's Attendance
    await db.insert(attendanceRecords).values([
      ...insertedStudents.map((s, i) => ({
        entityType: 'student',
        entityId: s.id,
        classId: s.classId,
        date: today,
        status: i === 2 ? 'Absent' : i === 6 ? 'Late' : 'Present',
        remarks: i === 2 ? 'Informed by parent' : '',
        markedBy: 'Prof. Tariq Mahmood',
      })),
      ...insertedTeachers.map((t, i) => ({
        entityType: 'teacher',
        entityId: t.id,
        classId: null,
        date: today,
        status: i === 4 ? 'Leave' : 'Present',
        remarks: i === 4 ? 'Approved casual leave' : '',
        markedBy: 'Principal Office',
      })),
    ]);

    // 7. Seed Clash-Free Timetable Slots
    const s9Phy = insertedSubjects.find((s) => s.code === 'PHY-09')!;
    const s9Chm = insertedSubjects.find((s) => s.code === 'CHM-09')!;
    const s9Mth = insertedSubjects.find((s) => s.code === 'MTH-09')!;
    const s9Eng = insertedSubjects.find((s) => s.code === 'ENG-09')!;
    const s10Phy = insertedSubjects.find((s) => s.code === 'PHY-10')!;
    const s10Mth = insertedSubjects.find((s) => s.code === 'MTH-10')!;
    const s11Bio = insertedSubjects.find((s) => s.code === 'BIO-11')!;
    const s11Cs = insertedSubjects.find((s) => s.code === 'CSC-11')!;

    await db.insert(timetableSlots).values([
      { classId: c9A.id, subjectId: s9Phy.id, teacherId: t1.id, dayOfWeek: 'Monday', periodNumber: 1, startTime: '08:00', endTime: '08:45', roomNumber: 'Room 102' },
      { classId: c9A.id, subjectId: s9Mth.id, teacherId: t3.id, dayOfWeek: 'Monday', periodNumber: 2, startTime: '08:45', endTime: '09:30', roomNumber: 'Room 102' },
      { classId: c9A.id, subjectId: s9Chm.id, teacherId: t2.id, dayOfWeek: 'Monday', periodNumber: 3, startTime: '09:30', endTime: '10:15', roomNumber: 'Room 102' },
      { classId: c9A.id, subjectId: s9Eng.id, teacherId: t5.id, dayOfWeek: 'Tuesday', periodNumber: 1, startTime: '08:00', endTime: '08:45', roomNumber: 'Room 102' },
      { classId: c10A.id, subjectId: s10Mth.id, teacherId: t3.id, dayOfWeek: 'Monday', periodNumber: 1, startTime: '08:00', endTime: '08:45', roomNumber: 'Room 104' },
      { classId: c10A.id, subjectId: s10Phy.id, teacherId: t1.id, dayOfWeek: 'Monday', periodNumber: 2, startTime: '08:45', endTime: '09:30', roomNumber: 'Room 104' },
      { classId: c11Med.id, subjectId: s11Bio.id, teacherId: t2.id, dayOfWeek: 'Monday', periodNumber: 1, startTime: '08:00', endTime: '08:45', roomNumber: 'Room 201' },
      { classId: c11Ics.id, subjectId: s11Cs.id, teacherId: t4.id, dayOfWeek: 'Monday', periodNumber: 1, startTime: '08:00', endTime: '08:45', roomNumber: 'CS Lab 1' },
    ]);

    // 8. Seed Exams, Date Sheet & Sample Marks
    const insertedExams = await db
      .insert(exams)
      .values([
        {
          title: 'Mid-Term Examination 2026',
          examType: 'Mid-Term',
          sessionYear: '2026-2027',
          startDate: '2026-11-16',
          endDate: '2026-11-26',
          status: 'Completed',
        },
        {
          title: 'Pre-Board & Send-Up Assessment',
          examType: 'Pre-Board',
          sessionYear: '2026-2027',
          startDate: '2026-12-21',
          endDate: '2026-12-30',
          status: 'Scheduled',
        },
      ])
      .returning();

    const [midExam, preBoardExam] = insertedExams;

    await db.insert(examSchedules).values([
      { examId: preBoardExam.id, classId: c9A.id, subjectId: s9Phy.id, examDate: '2026-12-21', startTime: '09:00', endTime: '12:00', roomNumber: 'Main Hall A' },
      { examId: preBoardExam.id, classId: c9A.id, subjectId: s9Mth.id, examDate: '2026-12-23', startTime: '09:00', endTime: '12:00', roomNumber: 'Main Hall A' },
      { examId: preBoardExam.id, classId: c9A.id, subjectId: s9Chm.id, examDate: '2026-12-26', startTime: '09:00', endTime: '12:00', roomNumber: 'Main Hall A' },
      { examId: preBoardExam.id, classId: c10A.id, subjectId: s10Phy.id, examDate: '2026-12-21', startTime: '09:00', endTime: '12:00', roomNumber: 'Main Hall B' },
      { examId: preBoardExam.id, classId: c10A.id, subjectId: s10Mth.id, examDate: '2026-12-24', startTime: '09:00', endTime: '12:00', roomNumber: 'Main Hall B' },
    ]);

    const c9Students = insertedStudents.filter((s) => s.classId === c9A.id);
    const c9Subjects = insertedSubjects.filter((s) => s.classId === c9A.id);
    const marksToInsert: Array<{
      examId: number;
      studentId: number;
      subjectId: number;
      obtainedMarks: number;
      totalMarks: number;
      isAbsent: boolean;
      teacherRemarks: string;
    }> = [];

    c9Students.forEach((st, sIdx) => {
      c9Subjects.forEach((sub, subIdx) => {
        const base = sIdx === 0 ? 69 : sIdx === 1 ? 57 : 63;
        const obtained = Math.min(sub.totalMarks, base + ((subIdx * 3) % 6));
        marksToInsert.push({
          examId: midExam.id,
          studentId: st.id,
          subjectId: sub.id,
          obtainedMarks: obtained,
          totalMarks: sub.totalMarks,
          isAbsent: false,
          teacherRemarks: obtained >= 65 ? 'Excellent grasp of concepts' : 'Consistent performance',
        });
      });
    });
    if (marksToInsert.length > 0) {
      await db.insert(examMarks).values(marksToInsert);
    }

    // 9. Seed Notices
    await db.insert(notices).values([
      {
        title: 'Pre-Board & Send-Up Date Sheet Published',
        content: 'All 9th, 10th, 11th, and 12th class students are notified that Pre-Board examinations commence from 21 December 2026. Download your Roll Number Slip from the Examination Office or Student Portal after clearing December dues.',
        audience: 'Students',
        priority: 'Urgent',
        publishedDate: today,
        authorName: 'Controller of Examinations',
      },
      {
        title: 'Parent-Teacher Meeting (PTM) Schedule',
        content: 'Parents are cordially invited to review Mid-Term Result Cards with Class In-Charges this Saturday from 09:00 AM to 01:30 PM.',
        audience: 'Parents',
        priority: 'Normal',
        publishedDate: today,
        authorName: 'Principal Office',
      },
      {
        title: 'Faculty Academic Review & Marks Verification',
        content: 'All subject teachers must finalize Mid-Term practical marks and verify Pre-Board question papers with their Department Heads by Friday.',
        audience: 'Teachers',
        priority: 'Normal',
        publishedDate: today,
        authorName: 'Vice Principal Academics',
      },
    ]);

    // 10. Seed Expenses & Income
    await db.insert(expensesAndIncome).values([
      {
        entryType: 'Expense',
        category: 'Utilities',
        title: 'LESCO Electricity & Generator Fuel',
        amount: 42500,
        entryDate: today,
        referenceNo: 'EXP-2026-081',
        notes: 'Monthly campus electricity & backup diesel',
        recordedBy: 'Accounts Office',
      },
      {
        entryType: 'Expense',
        category: 'Laboratory',
        title: 'Chemistry & Physics Lab Apparatus',
        amount: 28000,
        entryDate: today,
        referenceNo: 'EXP-2026-082',
        notes: 'Glassware and titration reagents for 11th Pre-Medical',
        recordedBy: 'Accounts Office',
      },
      {
        entryType: 'Income',
        category: 'Other Income',
        title: 'Prospectus & Admission Form Sales',
        amount: 18500,
        entryDate: today,
        referenceNo: 'INC-2026-019',
        notes: 'Session 2026-2027 admission booklets',
        recordedBy: 'Accounts Office',
      },
    ]);
  } catch (err) {
    console.error('Seed failed:', err);
  }
}

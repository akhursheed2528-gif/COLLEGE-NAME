import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().unique(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(), // 'admin' | 'teacher' | 'student'
  passwordHash: text('password_hash'),
  resetTokenHash: text('reset_token_hash'),
  resetTokenExpiresAt: timestamp('reset_token_expires_at'),
  linkedEntityId: integer('linked_entity_id'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  module: text('module').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeSettings = pgTable('college_settings', {
  id: serial('id').primaryKey(),
  collegeName: text('college_name').notNull().default('DAR UL ILM College'),
  collegeTagline: text('college_tagline').notNull().default('Knowledge Is Light'),
  address: text('address').notNull().default('Main Campus, University Road, Lahore'),
  phone: text('phone').notNull().default('+92 42 3578 1400'),
  email: text('email').notNull().default('info@darulilm.edu.pk'),
  sessionYear: text('session_year').notNull().default('2026-2027'),
  logoUrl: text('logo_url').notNull().default('/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg'),
  currency: text('currency').notNull().default('PKR'),
  gradingRulesJson: text('grading_rules_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const teachers = pgTable('teachers', {
  id: serial('id').primaryKey(),
  employeeCode: text('employee_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  cnic: text('cnic').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  qualification: text('qualification').notNull(),
  designation: text('designation').notNull(),
  department: text('department').notNull(),
  joiningDate: text('joining_date').notNull(),
  monthlySalary: integer('monthly_salary').notNull(),
  status: text('status').notNull().default('Active'),
  photoUrl: text('photo_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const classes = pgTable('classes', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(), // Pre-9th, 9th, 10th, 11th (1st Year), 12th (2nd Year)
  section: text('section').notNull(), // A, B, C
  academicGroup: text('academic_group').notNull(), // Science, Arts, Pre-Medical, Pre-Engineering, ICS, Commerce
  inchargeTeacherId: integer('incharge_teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  roomNumber: text('room_number').notNull().default('Room 101'),
  monthlyTuitionFee: integer('monthly_tuition_fee').notNull().default(4500),
  admissionFee: integer('admission_fee').notNull().default(5000),
  examFee: integer('exam_fee').notNull().default(1500),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'cascade' }).notNull(),
  teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
  totalMarks: integer('total_marks').notNull().default(100),
  passingMarks: integer('passing_marks').notNull().default(33),
});

export const teacherLeaves = pgTable('teacher_leaves', {
  id: serial('id').primaryKey(),
  teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'cascade' }).notNull(),
  fromDate: text('from_date').notNull(),
  toDate: text('to_date').notNull(),
  leaveType: text('leave_type').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('Pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const salarySlips = pgTable('salary_slips', {
  id: serial('id').primaryKey(),
  teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'cascade' }).notNull(),
  month: text('month').notNull(),
  basicSalary: integer('basic_salary').notNull(),
  allowances: integer('allowances').notNull().default(0),
  deductions: integer('deductions').notNull().default(0),
  netSalary: integer('net_salary').notNull(),
  status: text('status').notNull().default('Paid'),
  paidDate: text('paid_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  rollNumber: text('roll_number').notNull().unique(),
  admissionNumber: text('admission_number').notNull().unique(),
  fullName: text('full_name').notNull(),
  bFormCnic: text('b_form_cnic').notNull(),
  dateOfBirth: text('date_of_birth').notNull(),
  gender: text('gender').notNull(),
  guardianName: text('guardian_name').notNull(),
  guardianCnic: text('guardian_cnic').notNull(),
  guardianPhone: text('guardian_phone').notNull(),
  address: text('address').notNull(),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'restrict' }).notNull(),
  admissionDate: text('admission_date').notNull(),
  monthlyDiscount: integer('monthly_discount').notNull().default(0),
  scholarshipName: text('scholarship_name').notNull().default(''),
  status: text('status').notNull().default('Active'),
  leavingDate: text('leaving_date').notNull().default(''),
  leavingReason: text('leaving_reason').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const feeChallans = pgTable('fee_challans', {
  id: serial('id').primaryKey(),
  challanNumber: text('challan_number').notNull().unique(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }).notNull(),
  feeType: text('fee_type').notNull(), // Monthly, Admission, Exam, Other
  month: text('month').notNull(), // YYYY-MM
  tuitionAmount: integer('tuition_amount').notNull().default(0),
  examAmount: integer('exam_amount').notNull().default(0),
  admissionAmount: integer('admission_amount').notNull().default(0),
  fineAmount: integer('fine_amount').notNull().default(0),
  discountAmount: integer('discount_amount').notNull().default(0),
  totalPayable: integer('total_payable').notNull(),
  paidAmount: integer('paid_amount').notNull().default(0),
  dueDate: text('due_date').notNull(),
  paidDate: text('paid_date').notNull().default(''),
  status: text('status').notNull().default('Unpaid'), // Paid, Partial, Unpaid
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const feePayments = pgTable('fee_payments', {
  id: serial('id').primaryKey(),
  challanId: integer('challan_id').references(() => feeChallans.id, { onDelete: 'cascade' }).notNull(),
  receiptNumber: text('receipt_number').notNull().unique(),
  amount: integer('amount').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentDate: text('payment_date').notNull(),
  collectedBy: text('collected_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  entityType: text('entity_type').notNull(), // 'student' | 'teacher'
  entityId: integer('entity_id').notNull(),
  classId: integer('class_id'),
  date: text('date').notNull(),
  status: text('status').notNull(), // Present, Absent, Late, Leave
  remarks: text('remarks').notNull().default(''),
  markedBy: text('marked_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const timetableSlots = pgTable('timetable_slots', {
  id: serial('id').primaryKey(),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'cascade' }).notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'cascade' }).notNull(),
  teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'cascade' }).notNull(),
  dayOfWeek: text('day_of_week').notNull(),
  periodNumber: integer('period_number').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  roomNumber: text('room_number').notNull(),
});

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  examType: text('exam_type').notNull(), // Monthly, Mid-Term, Final, Pre-Board
  sessionYear: text('session_year').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  status: text('status').notNull().default('Scheduled'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const examSchedules = pgTable('exam_schedules', {
  id: serial('id').primaryKey(),
  examId: integer('exam_id').references(() => exams.id, { onDelete: 'cascade' }).notNull(),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'cascade' }).notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'cascade' }).notNull(),
  examDate: text('exam_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  roomNumber: text('room_number').notNull(),
});

export const examMarks = pgTable('exam_marks', {
  id: serial('id').primaryKey(),
  examId: integer('exam_id').references(() => exams.id, { onDelete: 'cascade' }).notNull(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }).notNull(),
  subjectId: integer('subject_id').references(() => subjects.id, { onDelete: 'cascade' }).notNull(),
  obtainedMarks: integer('obtained_marks').notNull(),
  totalMarks: integer('total_marks').notNull(),
  isAbsent: boolean('is_absent').notNull().default(false),
  teacherRemarks: text('teacher_remarks').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notices = pgTable('notices', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  audience: text('audience').notNull(), // All, Students, Teachers, Parents
  priority: text('priority').notNull().default('Normal'), // Normal, Urgent
  publishedDate: text('published_date').notNull(),
  authorName: text('author_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expensesAndIncome = pgTable('expenses_and_income', {
  id: serial('id').primaryKey(),
  entryType: text('entry_type').notNull(), // Expense, Income
  category: text('category').notNull(),
  title: text('title').notNull(),
  amount: integer('amount').notNull(),
  entryDate: text('entry_date').notNull(),
  referenceNo: text('reference_no').notNull().default(''),
  notes: text('notes').notNull().default(''),
  recordedBy: text('recorded_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type UserRole = 'admin' | 'teacher' | 'student';
export type Lang = 'en' | 'ur';

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  fullName: string;
  role: UserRole;
  linkedEntityId: number | null;
}

export interface GradingRule {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gpa: string;
  remarks: string;
}

export interface CollegeSettings {
  id: number;
  collegeName: string;
  collegeTagline: string;
  address: string;
  phone: string;
  email: string;
  sessionYear: string;
  logoUrl: string;
  currency: string;
  gradingRulesJson: string;
}

export interface ClassItem {
  id: number;
  name: string;
  section: string;
  academicGroup: string;
  inchargeTeacherId: number | null;
  inchargeName?: string;
  roomNumber: string;
  monthlyTuitionFee: number;
  admissionFee: number;
  examFee: number;
  studentCount?: number;
  subjects?: SubjectItem[];
}

export interface SubjectItem {
  id: number;
  code: string;
  name: string;
  classId: number;
  teacherId: number | null;
  teacherName?: string;
  totalMarks: number;
  passingMarks: number;
}

export interface StudentItem {
  id: number;
  rollNumber: string;
  admissionNumber: string;
  fullName: string;
  bFormCnic: string;
  dateOfBirth: string;
  gender: string;
  guardianName: string;
  guardianCnic: string;
  guardianPhone: string;
  address: string;
  classId: number;
  className?: string;
  section?: string;
  academicGroup?: string;
  admissionDate: string;
  monthlyDiscount: number;
  scholarshipName: string;
  status: string;
  leavingDate: string;
  leavingReason: string;
  photoUrl: string;
}

export interface TeacherItem {
  id: number;
  employeeCode: string;
  fullName: string;
  cnic: string;
  phone: string;
  email: string;
  qualification: string;
  designation: string;
  department: string;
  joiningDate: string;
  monthlySalary: number;
  status: string;
  photoUrl: string;
  assignedClasses?: ClassItem[];
  assignedSubjects?: Array<SubjectItem & { classLabel?: string }>;
}

export interface FeeChallanItem {
  id: number;
  challanNumber: string;
  studentId: number;
  studentName: string;
  rollNumber: string;
  guardianName: string;
  guardianPhone: string;
  className: string;
  feeType: string;
  month: string;
  tuitionAmount: number;
  examAmount: number;
  admissionAmount: number;
  fineAmount: number;
  discountAmount: number;
  totalPayable: number;
  paidAmount: number;
  balanceDue: number;
  dueDate: string;
  paidDate: string;
  status: string;
  notes: string;
}

export interface FeePaymentItem {
  id: number;
  challanId: number;
  receiptNumber: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  collectedBy: string;
}

export interface TimetableSlotItem {
  id: number;
  classId: number;
  subjectId: number;
  teacherId: number;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  roomNumber: string;
  className: string;
  subjectName: string;
  subjectCode: string;
  teacherName: string;
}

export interface ExamItem {
  id: number;
  title: string;
  examType: string;
  sessionYear: string;
  startDate: string;
  endDate: string;
  status: string;
}

export interface ExamScheduleItem {
  id: number;
  examId: number;
  classId: number;
  subjectId: number;
  examDate: string;
  startTime: string;
  endTime: string;
  roomNumber: string;
  className: string;
  subjectName: string;
  subjectCode: string;
}

export interface ResultCardItem {
  studentId: number;
  rollNumber: string;
  fullName: string;
  guardianName: string;
  classId: number;
  classLabel: string;
  subjects: Array<{
    subjectId: number;
    code: string;
    name: string;
    totalMarks: number;
    passingMarks: number;
    obtainedMarks: number;
    isAbsent: boolean;
    percentage: number;
    grade: string;
    passed: boolean;
    teacherRemarks: string;
  }>;
  totalObtained: number;
  totalMaximum: number;
  percentage: number;
  grade: string;
  gpa: string;
  status: string;
  remarks: string;
  position: number;
}

export interface NoticeItem {
  id: number;
  title: string;
  content: string;
  audience: string;
  priority: string;
  publishedDate: string;
  authorName: string;
}

export interface FinanceEntryItem {
  id: number;
  entryType: 'Expense' | 'Income';
  category: string;
  title: string;
  amount: number;
  entryDate: string;
  referenceNo: string;
  notes: string;
  recordedBy: string;
}

export function formatPKR(amount: number): string {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;
}

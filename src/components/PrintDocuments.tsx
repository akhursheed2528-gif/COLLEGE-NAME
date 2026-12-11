import { Printer, X } from 'lucide-react';
import {
  formatPKR,
  type CollegeSettings,
  type ExamItem,
  type ExamScheduleItem,
  type FeeChallanItem,
  type FeePaymentItem,
  type ResultCardItem,
  type StudentItem,
  type TimetableSlotItem,
} from '../types/college.ts';

interface PrintModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function PrintModal({ title, onClose, children }: PrintModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 sm:p-6">
      <div className="w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Print Document
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Close print preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="print-area p-6 sm:p-8">{children}</div>
      </div>
    </div>
  );
}

function CollegePrintHeader({ settings, subtitle }: { settings: CollegeSettings | null; subtitle: string }) {
  return (
    <div className="flex items-center justify-between border-b-2 border-emerald-900 pb-4 mb-6">
      <div className="flex items-center gap-4">
        <img
          src={settings?.logoUrl || '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg'}
          alt="DAR UL ILM Crest"
          referrerPolicy="no-referrer"
          className="h-16 w-16 rounded-lg object-contain border border-slate-200 bg-white p-1"
        />
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {settings?.collegeName || 'DAR UL ILM College'}
          </h2>
          <p className="text-xs text-slate-600">{settings?.address || 'Main Campus, Lahore'}</p>
          <p className="text-xs text-slate-500">
            {settings?.phone} · {settings?.email}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-sm font-bold text-emerald-900 uppercase tracking-wide">{subtitle}</p>
        <p className="text-xs text-slate-600 font-mono-num">
          Session {settings?.sessionYear || '2026-2027'}
        </p>
      </div>
    </div>
  );
}

export function StudentIdCardPrint({
  student,
  settings,
}: {
  student: StudentItem;
  settings: CollegeSettings | null;
}) {
  return (
    <div className="mx-auto max-w-md rounded-xl border-2 border-emerald-900 bg-white p-6">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-3 mb-4">
        <img
          src={settings?.logoUrl || '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg'}
          alt="Logo"
          className="h-12 w-12 object-contain"
        />
        <div>
          <h3 className="text-base font-bold text-emerald-950">{settings?.collegeName || 'DAR UL ILM College'}</h3>
          <p className="text-xs text-slate-600">Student Identity Card · {settings?.sessionYear || '2026-2027'}</p>
        </div>
      </div>
      <div className="flex gap-4 items-start">
        <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-500">
          {student.photoUrl ? (
            <img src={student.photoUrl} alt={student.fullName} className="h-full w-full object-cover" />
          ) : (
            <span>PHOTO</span>
          )}
        </div>
        <div className="space-y-1 text-xs">
          <p className="text-base font-bold text-slate-900">{student.fullName}</p>
          <p className="text-slate-700">
            <span className="font-semibold">Roll No:</span>{' '}
            <span className="font-mono-num">{student.rollNumber}</span>
          </p>
          <p className="text-slate-700">
            <span className="font-semibold">Class:</span> {student.className} ({student.section} ·{' '}
            {student.academicGroup})
          </p>
          <p className="text-slate-700">
            <span className="font-semibold">Guardian:</span> {student.guardianName}
          </p>
          <p className="text-slate-700">
            <span className="font-semibold">B-Form:</span>{' '}
            <span className="font-mono-num">{student.bFormCnic}</span>
          </p>
          <p className="text-slate-700">
            <span className="font-semibold">Emergency:</span>{' '}
            <span className="font-mono-num">{student.guardianPhone}</span>
          </p>
        </div>
      </div>
      <div className="mt-6 flex items-end justify-between border-t border-slate-200 pt-3 text-[11px] text-slate-600">
        <span>{settings?.address}</span>
        <span className="font-semibold text-slate-900 border-t border-slate-400 pt-0.5 px-2">Principal</span>
      </div>
    </div>
  );
}

export function LeavingCertificatePrint({
  student,
  settings,
}: {
  student: StudentItem;
  settings: CollegeSettings | null;
}) {
  return (
    <div className="border-2 border-slate-800 p-8 bg-white">
      <CollegePrintHeader settings={settings} subtitle="College Leaving Certificate" />
      <div className="flex justify-between text-xs text-slate-600 mb-6 font-mono-num">
        <span>Admission No: {student.admissionNumber}</span>
        <span>Roll No: {student.rollNumber}</span>
        <span>Issue Date: {student.leavingDate || new Date().toISOString().slice(0, 10)}</span>
      </div>
      <div className="space-y-4 text-sm leading-relaxed text-slate-800">
        <p>
          This is to certify that <strong className="underline">{student.fullName}</strong>, son/daughter of{' '}
          <strong className="underline">{student.guardianName}</strong>, bearing B-Form / CNIC{' '}
          <strong className="font-mono-num">{student.bFormCnic}</strong> and Date of Birth{' '}
          <strong className="font-mono-num">{student.dateOfBirth}</strong>, remained a bona fide student of{' '}
          <strong>{settings?.collegeName || 'DAR UL ILM College'}</strong> from{' '}
          <strong className="font-mono-num">{student.admissionDate}</strong> to{' '}
          <strong className="font-mono-num">{student.leavingDate || new Date().toISOString().slice(0, 10)}</strong>.
        </p>
        <table className="w-full border-collapse border border-slate-300 text-xs mt-4">
          <tbody>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-semibold bg-slate-50 w-1/3">Last Class Studied</td>
              <td className="border border-slate-300 px-3 py-2">
                {student.className} ({student.section} · {student.academicGroup})
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-semibold bg-slate-50">Academic Conduct & Character</td>
              <td className="border border-slate-300 px-3 py-2">Good and Satisfactory</td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-semibold bg-slate-50">Reason for Leaving</td>
              <td className="border border-slate-300 px-3 py-2">
                {student.leavingReason || 'Completed academic term / Transfer requested'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 px-3 py-2 font-semibold bg-slate-50">Fee Dues Status</td>
              <td className="border border-slate-300 px-3 py-2">All college dues cleared up to date</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-16 flex justify-between text-xs font-semibold text-slate-800">
        <span className="border-t border-slate-700 pt-1 px-6">Admission In-Charge</span>
        <span className="border-t border-slate-700 pt-1 px-6">Principal Signature & Stamp</span>
      </div>
    </div>
  );
}

export function FeeChallanPrint({
  challan,
  settings,
}: {
  challan: FeeChallanItem;
  settings: CollegeSettings | null;
}) {
  const copies = ['Bank Copy', 'College Office Copy', 'Student / Parent Copy'];
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {copies.map((copyLabel) => (
        <div key={copyLabel} className="border border-slate-400 p-3 text-xs bg-white">
          <div className="flex items-center gap-2 border-b border-slate-300 pb-2 mb-2">
            <img
              src={settings?.logoUrl || '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg'}
              alt="Logo"
              className="h-8 w-8 object-contain"
            />
            <div>
              <p className="font-bold text-slate-900 leading-tight">
                {settings?.collegeName || 'DAR UL ILM College'}
              </p>
              <p className="text-[10px] text-slate-600">{copyLabel}</p>
            </div>
          </div>
          <div className="space-y-1 mb-3">
            <p>
              <span className="font-semibold">Challan #:</span>{' '}
              <span className="font-mono-num">{challan.challanNumber}</span>
            </p>
            <p>
              <span className="font-semibold">Student:</span> {challan.studentName}
            </p>
            <p>
              <span className="font-semibold">Roll No:</span>{' '}
              <span className="font-mono-num">{challan.rollNumber}</span>
            </p>
            <p>
              <span className="font-semibold">Class:</span> {challan.className}
            </p>
            <p>
              <span className="font-semibold">Month / Type:</span> {challan.month} · {challan.feeType}
            </p>
            <p>
              <span className="font-semibold">Due Date:</span>{' '}
              <span className="font-mono-num">{challan.dueDate}</span>
            </p>
          </div>
          <table className="w-full border-collapse border border-slate-300 mb-3">
            <tbody>
              <tr>
                <td className="border border-slate-300 px-2 py-1">Tuition Fee</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                  {formatPKR(challan.tuitionAmount)}
                </td>
              </tr>
              {challan.admissionAmount > 0 && (
                <tr>
                  <td className="border border-slate-300 px-2 py-1">Admission Fee</td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                    {formatPKR(challan.admissionAmount)}
                  </td>
                </tr>
              )}
              {challan.examAmount > 0 && (
                <tr>
                  <td className="border border-slate-300 px-2 py-1">Exam Fee</td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                    {formatPKR(challan.examAmount)}
                  </td>
                </tr>
              )}
              {challan.fineAmount > 0 && (
                <tr>
                  <td className="border border-slate-300 px-2 py-1">Late Fine</td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                    {formatPKR(challan.fineAmount)}
                  </td>
                </tr>
              )}
              {challan.discountAmount > 0 && (
                <tr>
                  <td className="border border-slate-300 px-2 py-1">Discount / Scholarship</td>
                  <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                    -{formatPKR(challan.discountAmount)}
                  </td>
                </tr>
              )}
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-300 px-2 py-1">Total Payable</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                  {formatPKR(challan.totalPayable)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-2 py-1">Paid / Balance</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono-num">
                  {formatPKR(challan.paidAmount)} / {formatPKR(challan.balanceDue)}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-[10px] text-slate-500">Status: {challan.status}</p>
        </div>
      ))}
    </div>
  );
}

export function FeeReceiptPrint({
  payment,
  challan,
  settings,
}: {
  payment: FeePaymentItem;
  challan?: FeeChallanItem;
  settings: CollegeSettings | null;
}) {
  return (
    <div className="mx-auto max-w-xl border border-slate-300 p-6 bg-white">
      <CollegePrintHeader settings={settings} subtitle="Official Fee Receipt" />
      <div className="grid grid-cols-2 gap-3 text-sm mb-6">
        <div>
          <p className="text-xs text-slate-500">Receipt Number</p>
          <p className="font-mono-num font-bold">{payment.receiptNumber}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Payment Date</p>
          <p className="font-mono-num font-semibold">{payment.paymentDate}</p>
        </div>
        {challan && (
          <>
            <div>
              <p className="text-xs text-slate-500">Student Name</p>
              <p className="font-semibold">{challan.studentName} ({challan.rollNumber})</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Challan Reference</p>
              <p className="font-mono-num">{challan.challanNumber}</p>
            </div>
          </>
        )}
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex items-center justify-between mb-6">
        <div>
          <p className="text-xs text-slate-600">Amount Received ({payment.paymentMethod})</p>
          <p className="text-xs text-slate-500">Collected by {payment.collectedBy}</p>
        </div>
        <p className="text-2xl font-bold font-mono-num text-emerald-900">{formatPKR(payment.amount)}</p>
      </div>
      <div className="flex justify-between text-xs text-slate-600 pt-6 border-t border-slate-200">
        <span>Computer generated official receipt</span>
        <span className="font-semibold text-slate-900">Accounts Officer</span>
      </div>
    </div>
  );
}

export function SalarySlipPrint({
  slip,
  settings,
}: {
  slip: {
    teacherName: string;
    employeeCode: string;
    designation: string;
    month: string;
    basicSalary: number;
    allowances: number;
    deductions: number;
    netSalary: number;
    status: string;
    paidDate: string;
  };
  settings: CollegeSettings | null;
}) {
  return (
    <div className="mx-auto max-w-xl border border-slate-300 p-6 bg-white">
      <CollegePrintHeader settings={settings} subtitle="Faculty Salary Slip" />
      <div className="grid grid-cols-2 gap-3 text-sm mb-6">
        <div>
          <p className="text-xs text-slate-500">Employee Name</p>
          <p className="font-semibold">{slip.teacherName}</p>
          <p className="text-xs text-slate-600">{slip.designation}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Employee Code & Month</p>
          <p className="font-mono-num font-semibold">{slip.employeeCode} · {slip.month}</p>
          <p className="text-xs text-slate-600">Status: {slip.status} {slip.paidDate ? `(${slip.paidDate})` : ''}</p>
        </div>
      </div>
      <table className="w-full border-collapse border border-slate-300 text-sm mb-6">
        <tbody>
          <tr>
            <td className="border border-slate-300 px-3 py-2">Basic Monthly Salary</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{formatPKR(slip.basicSalary)}</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-3 py-2">Allowances & Bonuses</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">+{formatPKR(slip.allowances)}</td>
          </tr>
          <tr>
            <td className="border border-slate-300 px-3 py-2">Deductions</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">-{formatPKR(slip.deductions)}</td>
          </tr>
          <tr className="bg-slate-100 font-bold">
            <td className="border border-slate-300 px-3 py-2">Net Salary Payable</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num text-emerald-900">
              {formatPKR(slip.netSalary)}
            </td>
          </tr>
        </tbody>
      </table>
      <div className="flex justify-between text-xs text-slate-600 pt-8">
        <span className="border-t border-slate-400 pt-1 px-4">Employee Signature</span>
        <span className="border-t border-slate-400 pt-1 px-4">Principal / Accounts</span>
      </div>
    </div>
  );
}

export function RollNumberSlipPrint({
  student,
  exam,
  schedules,
  settings,
}: {
  student: StudentItem;
  exam: ExamItem;
  schedules: ExamScheduleItem[];
  settings: CollegeSettings | null;
}) {
  const mySchedules = schedules.filter((s) => s.examId === exam.id && s.classId === student.classId);
  return (
    <div className="border border-slate-400 p-6 bg-white">
      <CollegePrintHeader settings={settings} subtitle={`Roll Number Slip · ${exam.title}`} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 bg-slate-50 p-3 rounded-lg mb-5">
        <div>
          <span className="text-slate-500 block">Student Name</span>
          <strong className="text-slate-900">{student.fullName}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Roll Number</span>
          <strong className="font-mono-num text-slate-900">{student.rollNumber}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Father / Guardian</span>
          <strong className="text-slate-900">{student.guardianName}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Class & Group</span>
          <strong className="text-slate-900">
            {student.className} ({student.section} · {student.academicGroup})
          </strong>
        </div>
      </div>
      <table className="w-full border-collapse border border-slate-300 text-xs mb-6">
        <thead className="bg-slate-100">
          <tr>
            <th className="border border-slate-300 px-3 py-2 text-left">Date</th>
            <th className="border border-slate-300 px-3 py-2 text-left">Subject</th>
            <th className="border border-slate-300 px-3 py-2 text-left">Timing</th>
            <th className="border border-slate-300 px-3 py-2 text-left">Exam Room</th>
          </tr>
        </thead>
        <tbody>
          {mySchedules.length === 0 ? (
            <tr>
              <td colSpan={4} className="border border-slate-300 px-3 py-4 text-center text-slate-500">
                Date sheet entries for this class have not been scheduled yet.
              </td>
            </tr>
          ) : (
            mySchedules.map((sch) => (
              <tr key={sch.id}>
                <td className="border border-slate-300 px-3 py-2 font-mono-num">{sch.examDate}</td>
                <td className="border border-slate-300 px-3 py-2 font-medium">
                  {sch.subjectCode} · {sch.subjectName}
                </td>
                <td className="border border-slate-300 px-3 py-2 font-mono-num">
                  {sch.startTime} - {sch.endTime}
                </td>
                <td className="border border-slate-300 px-3 py-2">{sch.roomNumber}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div className="flex justify-between text-xs text-slate-600 pt-8">
        <span>Bring this slip & college ID card to the examination hall.</span>
        <span className="border-t border-slate-400 pt-1 px-4 font-semibold text-slate-900">
          Controller of Examinations
        </span>
      </div>
    </div>
  );
}

export function ResultCardSheet({
  card,
  examTitle,
  settings,
  pageBreak = false,
}: {
  card: ResultCardItem;
  examTitle: string;
  settings: CollegeSettings | null;
  pageBreak?: boolean;
}) {
  return (
    <div className={`border-2 border-slate-800 p-6 bg-white mb-6 ${pageBreak ? 'page-break' : ''}`}>
      <CollegePrintHeader settings={settings} subtitle={`Result Card · ${examTitle}`} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 bg-slate-50 p-3 rounded-lg mb-5">
        <div>
          <span className="text-slate-500 block">Student Name</span>
          <strong className="text-slate-900 text-sm">{card.fullName}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Roll Number</span>
          <strong className="font-mono-num text-slate-900 text-sm">{card.rollNumber}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Guardian Name</span>
          <strong className="text-slate-900">{card.guardianName}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Class & Section</span>
          <strong className="text-slate-900">{card.classLabel}</strong>
        </div>
      </div>

      <table className="w-full border-collapse border border-slate-300 text-xs mb-5">
        <thead className="bg-slate-100">
          <tr>
            <th className="border border-slate-300 px-3 py-2 text-left">Subject</th>
            <th className="border border-slate-300 px-3 py-2 text-right">Max Marks</th>
            <th className="border border-slate-300 px-3 py-2 text-right">Passing</th>
            <th className="border border-slate-300 px-3 py-2 text-right">Obtained</th>
            <th className="border border-slate-300 px-3 py-2 text-right">%</th>
            <th className="border border-slate-300 px-3 py-2 text-center">Grade</th>
            <th className="border border-slate-300 px-3 py-2 text-left">Status</th>
          </tr>
        </thead>
        <tbody>
          {card.subjects.map((sub) => (
            <tr key={sub.subjectId}>
              <td className="border border-slate-300 px-3 py-2 font-medium">
                {sub.name} <span className="text-slate-500 font-mono-num">({sub.code})</span>
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{sub.totalMarks}</td>
              <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{sub.passingMarks}</td>
              <td className="border border-slate-300 px-3 py-2 text-right font-mono-num font-semibold">
                {sub.isAbsent ? 'AB' : sub.obtainedMarks}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{sub.percentage}%</td>
              <td className="border border-slate-300 px-3 py-2 text-center font-semibold">{sub.grade}</td>
              <td className="border border-slate-300 px-3 py-2">
                {sub.passed ? 'Pass' : 'Fail'}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-slate-50 font-bold">
          <tr>
            <td className="border border-slate-300 px-3 py-2">Grand Total</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{card.totalMaximum}</td>
            <td className="border border-slate-300 px-3 py-2"></td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{card.totalObtained}</td>
            <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">{card.percentage}%</td>
            <td className="border border-slate-300 px-3 py-2 text-center">{card.grade}</td>
            <td className="border border-slate-300 px-3 py-2">{card.status}</td>
          </tr>
        </tfoot>
      </table>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-slate-200 p-3 rounded-lg mb-8">
        <div>
          <span className="text-slate-500 block">Overall Result</span>
          <strong className={card.status === 'Pass' ? 'text-emerald-700' : 'text-red-700'}>{card.status}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Class Position</span>
          <strong className="font-mono-num">#{card.position}</strong>
        </div>
        <div>
          <span className="text-slate-500 block">Grade / GPA</span>
          <strong className="font-mono-num">
            {card.grade} ({card.gpa})
          </strong>
        </div>
        <div>
          <span className="text-slate-500 block">Remarks</span>
          <strong>{card.remarks}</strong>
        </div>
      </div>

      <div className="flex justify-between text-xs text-slate-700 pt-6">
        <span className="border-t border-slate-400 pt-1 px-4">Class In-Charge</span>
        <span className="border-t border-slate-400 pt-1 px-4">Controller of Exams</span>
        <span className="border-t border-slate-400 pt-1 px-4">Principal</span>
      </div>
    </div>
  );
}

export function TimetablePrintSheet({
  title,
  slots,
  settings,
}: {
  title: string;
  slots: TimetableSlotItem[];
  settings: CollegeSettings | null;
}) {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const periods = [1, 2, 3, 4, 5, 6];
  return (
    <div className="bg-white">
      <CollegePrintHeader settings={settings} subtitle={title} />
      <table className="w-full border-collapse border border-slate-300 text-xs">
        <thead className="bg-slate-100">
          <tr>
            <th className="border border-slate-300 px-2 py-2 text-left">Day / Period</th>
            {periods.map((p) => (
              <th key={p} className="border border-slate-300 px-2 py-2 text-center font-mono-num">
                Period {p}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day}>
              <td className="border border-slate-300 px-2 py-3 font-semibold bg-slate-50">{day}</td>
              {periods.map((p) => {
                const match = slots.find((s) => s.dayOfWeek === day && s.periodNumber === p);
                return (
                  <td key={p} className="border border-slate-300 px-2 py-2 align-top">
                    {match ? (
                      <div>
                        <p className="font-semibold text-slate-900">{match.subjectName}</p>
                        <p className="text-[11px] text-slate-600">{match.teacherName}</p>
                        <p className="text-[10px] text-slate-500 font-mono-num">
                          {match.startTime}-{match.endTime} · {match.roomNumber}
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
  );
}

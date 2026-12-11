import { useEffect, useState } from 'react';
import { Banknote, FileSpreadsheet, Plus, Printer, Receipt, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import {
  formatPKR,
  type AuthUser,
  type ClassItem,
  type CollegeSettings,
  type FeeChallanItem,
  type FeePaymentItem,
  type StudentItem,
} from '../../types/college.ts';
import { FeeChallanPrint, FeeReceiptPrint, PrintModal } from '../PrintDocuments.tsx';

export function FeeModule({
  user,
  settings,
}: {
  user: AuthUser;
  settings: CollegeSettings | null;
}) {
  const [challans, setChallans] = useState<FeeChallanItem[]>([]);
  const [payments, setPayments] = useState<FeePaymentItem[]>([]);
  const [defaulters, setDefaulters] = useState<FeeChallanItem[]>([]);
  const [summary, setSummary] = useState({ totalExpected: 0, totalCollected: 0, totalPending: 0 });
  const [monthlyReport, setMonthlyReport] = useState<
    Array<{ month: string; billed: number; collected: number; pending: number }>
  >([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subTab, setSubTab] = useState<'challans' | 'defaulters' | 'receipts' | 'reports'>('challans');
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showSingleModal, setShowSingleModal] = useState(false);
  const [collectTarget, setCollectTarget] = useState<FeeChallanItem | null>(null);
  const [printChallan, setPrintChallan] = useState<FeeChallanItem | null>(null);
  const [printReceipt, setPrintReceipt] = useState<FeePaymentItem | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [bulkForm, setBulkForm] = useState({
    classId: '',
    month: new Date().toISOString().slice(0, 7),
    dueDate: `${new Date().toISOString().slice(0, 7)}-10`,
  });

  const [singleForm, setSingleForm] = useState({
    studentId: '',
    feeType: 'Admission',
    month: new Date().toISOString().slice(0, 7),
    tuitionAmount: '0',
    admissionAmount: '5000',
    examAmount: '0',
    fineAmount: '0',
    discountAmount: '0',
    dueDate: `${new Date().toISOString().slice(0, 7)}-10`,
    notes: '',
  });

  const [collectForm, setCollectForm] = useState({
    amount: '',
    paymentMethod: 'Cash',
    paymentDate: new Date().toISOString().slice(0, 10),
  });

  const loadData = async () => {
    try {
      const res = await authFetch('/api/fees');
      const json = await res.json();
      if (res.ok) {
        setChallans(json.challans ?? []);
        setPayments(json.payments ?? []);
        setDefaulters(json.defaulters ?? []);
        setSummary(json.summary ?? { totalExpected: 0, totalCollected: 0, totalPending: 0 });
        setMonthlyReport(json.monthlyReport ?? []);
      }

      if (user.role === 'admin') {
        const [sRes, cRes] = await Promise.all([authFetch('/api/students'), authFetch('/api/classes')]);
        const sJson = await sRes.json();
        const cJson = await cRes.json();
        setStudents(sJson.students ?? []);
        setClasses(cJson.classes ?? []);
        if (sJson.students?.[0] && !singleForm.studentId) {
          setSingleForm((p) => ({ ...p, studentId: String(sJson.students[0].id) }));
        }
      }
    } catch {
      setErr('Failed to load fee data.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await authFetch('/api/fees/generate-monthly', {
      method: 'POST',
      body: JSON.stringify({
        classId: bulkForm.classId ? Number(bulkForm.classId) : null,
        month: bulkForm.month,
        dueDate: bulkForm.dueDate,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to generate challans.');
      return;
    }
    setShowBulkModal(false);
    setMsg(json.message);
    loadData();
  };

  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const res = await authFetch('/api/fees/challans', {
      method: 'POST',
      body: JSON.stringify({
        ...singleForm,
        studentId: Number(singleForm.studentId),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Failed to create challan.');
      return;
    }
    setShowSingleModal(false);
    setMsg('Fee challan created.');
    loadData();
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setErr('');
    const res = await authFetch('/api/fees/collect', {
      method: 'POST',
      body: JSON.stringify({
        challanId: collectTarget.id,
        amount: Number(collectForm.amount),
        paymentMethod: collectForm.paymentMethod,
        paymentDate: collectForm.paymentDate,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || 'Payment collection failed.');
      return;
    }
    setCollectTarget(null);
    setMsg(`Receipt ${json.payment.receiptNumber} recorded.`);
    loadData();
  };

  const handleDeleteChallan = async (id: number) => {
    await authFetch(`/api/fees/challans/${id}`, { method: 'DELETE' });
    loadData();
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Fee Management & PKR Challans</h2>
          <p className="text-sm text-slate-500">
            Monthly challans, admission & exam fees, scholarships, partial payments, defaulters, and receipts.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Generate Monthly Challans
            </button>
            <button
              type="button"
              onClick={() => setShowSingleModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Admission / Exam Challan
            </button>
          </div>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Billed</p>
          <p className="mt-1 text-xl font-bold font-mono-num text-slate-900">{formatPKR(summary.totalExpected)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Collected</p>
          <p className="mt-1 text-xl font-bold font-mono-num text-emerald-700">{formatPKR(summary.totalCollected)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Outstanding Dues</p>
          <p className="mt-1 text-xl font-bold font-mono-num text-amber-700">{formatPKR(summary.totalPending)}</p>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(
          [
            { id: 'challans', label: `All Challans (${challans.length})` },
            { id: 'defaulters', label: `Defaulters (${defaulters.length})` },
            { id: 'receipts', label: `Receipts (${payments.length})` },
            { id: 'reports', label: 'Monthly PKR Summary' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              subTab === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {(subTab === 'challans' || subTab === 'defaulters') && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Challan #</th>
                <th className="px-4 py-3 text-left font-medium">Student & Class</th>
                <th className="px-4 py-3 text-left font-medium">Type & Month</th>
                <th className="px-4 py-3 text-right font-medium">Payable</th>
                <th className="px-4 py-3 text-right font-medium">Paid</th>
                <th className="px-4 py-3 text-right font-medium">Balance</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(subTab === 'defaulters' ? defaulters : challans).map((ch) => (
                <tr key={ch.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono-num text-xs font-semibold text-slate-800">{ch.challanNumber}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-semibold text-slate-900">{ch.studentName}</p>
                    <p className="text-slate-500">
                      {ch.rollNumber} · {ch.className}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {ch.feeType} · <span className="font-mono-num">{ch.month}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num">{formatPKR(ch.totalPayable)}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-emerald-700">{formatPKR(ch.paidAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono-num font-semibold text-amber-700">
                    {formatPKR(ch.balanceDue)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    <span
                      className={
                        ch.status === 'Paid'
                          ? 'text-emerald-700'
                          : ch.status === 'Partial'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }
                    >
                      {ch.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => setPrintChallan(ch)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Challan
                    </button>
                    {isAdmin && ch.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCollectTarget(ch);
                          setCollectForm({
                            amount: String(ch.balanceDue),
                            paymentMethod: 'Cash',
                            paymentDate: new Date().toISOString().slice(0, 10),
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Banknote className="h-3.5 w-3.5" />
                        Collect
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteChallan(ch.id)}
                        className="rounded-md border border-red-200 p-1 text-red-600 hover:bg-red-50"
                        aria-label="Delete challan"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'receipts' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Receipt #</th>
                <th className="px-4 py-3 text-left font-medium">Payment Date</th>
                <th className="px-4 py-3 text-left font-medium">Method</th>
                <th className="px-4 py-3 text-left font-medium">Collected By</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
                <th className="px-4 py-3 text-right font-medium">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono-num text-xs font-semibold">{p.receiptNumber}</td>
                  <td className="px-4 py-3 font-mono-num text-xs">{p.paymentDate}</td>
                  <td className="px-4 py-3 text-xs">{p.paymentMethod}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{p.collectedBy}</td>
                  <td className="px-4 py-3 text-right font-mono-num font-semibold text-emerald-700">
                    {formatPKR(p.amount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPrintReceipt(p)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'reports' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Month</th>
                <th className="px-4 py-3 text-right font-medium">Total Billed</th>
                <th className="px-4 py-3 text-right font-medium">Collected (PKR)</th>
                <th className="px-4 py-3 text-right font-medium">Pending (PKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyReport.map((m) => (
                <tr key={m.month}>
                  <td className="px-4 py-3 font-mono-num font-semibold">{m.month}</td>
                  <td className="px-4 py-3 text-right font-mono-num">{formatPKR(m.billed)}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-emerald-700">{formatPKR(m.collected)}</td>
                  <td className="px-4 py-3 text-right font-mono-num text-amber-700">{formatPKR(m.pending)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Bulk Generate Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleBulkGenerate}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Generate Monthly Fee Challans</h3>
            <select
              value={bulkForm.classId}
              onChange={(e) => setBulkForm({ ...bulkForm, classId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All Active Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.section} · {c.academicGroup})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Month</label>
                <input
                  type="month"
                  required
                  value={bulkForm.month}
                  onChange={(e) => setBulkForm({ ...bulkForm, month: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={bulkForm.dueDate}
                  onChange={(e) => setBulkForm({ ...bulkForm, dueDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Generate Challans
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Single / Admission / Exam Challan Modal */}
      {showSingleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateSingle}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Create Custom / Admission / Exam Challan</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2">
                <label className="block text-xs text-slate-600 mb-1">Student</label>
                <select
                  value={singleForm.studentId}
                  onChange={(e) => setSingleForm({ ...singleForm, studentId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  {students.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.rollNumber} · {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Fee Type</label>
                <select
                  value={singleForm.feeType}
                  onChange={(e) => setSingleForm({ ...singleForm, feeType: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="Admission">Admission Fee</option>
                  <option value="Exam">Exam Fee</option>
                  <option value="Monthly">Monthly Tuition</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Month</label>
                <input
                  type="month"
                  value={singleForm.month}
                  onChange={(e) => setSingleForm({ ...singleForm, month: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Admission Fee (PKR)</label>
                <input
                  type="number"
                  value={singleForm.admissionAmount}
                  onChange={(e) => setSingleForm({ ...singleForm, admissionAmount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Exam Fee (PKR)</label>
                <input
                  type="number"
                  value={singleForm.examAmount}
                  onChange={(e) => setSingleForm({ ...singleForm, examAmount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Tuition Fee (PKR)</label>
                <input
                  type="number"
                  value={singleForm.tuitionAmount}
                  onChange={(e) => setSingleForm({ ...singleForm, tuitionAmount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Fine / Discount (PKR)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="Fine"
                    value={singleForm.fineAmount}
                    onChange={(e) => setSingleForm({ ...singleForm, fineAmount: e.target.value })}
                    className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 font-mono-num"
                  />
                  <input
                    type="number"
                    placeholder="Disc"
                    value={singleForm.discountAmount}
                    onChange={(e) => setSingleForm({ ...singleForm, discountAmount: e.target.value })}
                    className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 font-mono-num"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSingleModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Create Challan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Collect Payment Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCollectPayment}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Record Payment · {collectTarget.challanNumber}
            </h3>
            <p className="text-xs text-slate-600">
              {collectTarget.studentName} · Remaining Balance:{' '}
              <strong className="font-mono-num">{formatPKR(collectTarget.balanceDue)}</strong>
            </p>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Amount Received (PKR - supports partial)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={collectTarget.balanceDue}
                  value={collectForm.amount}
                  onChange={(e) => setCollectForm({ ...collectForm, amount: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Payment Method</label>
                <select
                  value={collectForm.paymentMethod}
                  onChange={(e) => setCollectForm({ ...collectForm, paymentMethod: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="JazzCash/EasyPaisa">JazzCash / EasyPaisa</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Payment Date</label>
                <input
                  type="date"
                  required
                  value={collectForm.paymentDate}
                  onChange={(e) => setCollectForm({ ...collectForm, paymentDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirm Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {printChallan && (
        <PrintModal title={`Fee Challan · ${printChallan.challanNumber}`} onClose={() => setPrintChallan(null)}>
          <FeeChallanPrint challan={printChallan} settings={settings} />
        </PrintModal>
      )}

      {printReceipt && (
        <PrintModal title={`Fee Receipt · ${printReceipt.receiptNumber}`} onClose={() => setPrintReceipt(null)}>
          <FeeReceiptPrint
            payment={printReceipt}
            challan={challans.find((c) => c.id === printReceipt.challanId)}
            settings={settings}
          />
        </PrintModal>
      )}
    </div>
  );
}

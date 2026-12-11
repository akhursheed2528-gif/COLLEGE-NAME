import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Megaphone, Plus, Printer, Save, Trash2, Upload } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import {
  formatPKR,
  type AuthUser,
  type CollegeSettings,
  type FinanceEntryItem,
  type GradingRule,
  type NoticeItem,
} from '../../types/college.ts';
import { PrintModal } from '../PrintDocuments.tsx';

// ========================
// MODULE 11: NOTICES
// ========================
export function NoticesModule({ user }: { user: AuthUser }) {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    audience: 'All',
    priority: 'Normal',
  });

  const loadNotices = async () => {
    const res = await authFetch('/api/notices');
    const json = await res.json();
    if (res.ok) setNotices(json.notices ?? []);
  };

  useEffect(() => {
    loadNotices();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/notices', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ title: '', content: '', audience: 'All', priority: 'Normal' });
      loadNotices();
    }
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/notices/${id}`, { method: 'DELETE' });
    loadNotices();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Announcements & Notice Board</h2>
          <p className="text-sm text-slate-500">Official circulars for students, faculty, and parents.</p>
        </div>
        {user.role === 'admin' && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Megaphone className="h-4 w-4" />
            Publish Notice
          </button>
        )}
      </div>

      <div className="space-y-4">
        {notices.map((n) => (
          <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">{n.title}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Audience: {n.audience} · Priority: {n.priority} · Published{' '}
                  <span className="font-mono-num">{n.publishedDate}</span> · By {n.authorName}
                </p>
              </div>
              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{n.content}</p>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handlePublish}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Publish College Notice</h3>
            <input
              required
              placeholder="Notice Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="All">All (Campus-Wide)</option>
                <option value="Students">Students</option>
                <option value="Parents">Parents</option>
                <option value="Teachers">Teachers</option>
              </select>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="Normal">Normal</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <textarea
              required
              rows={4}
              placeholder="Write official notice details..."
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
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
                Publish
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ========================
// MODULE 12: EXPENSES & REPORTS
// ========================
export function FinanceModule({ settings }: { settings: CollegeSettings | null }) {
  const [entries, setEntries] = useState<FinanceEntryItem[]>([]);
  const [summary, setSummary] = useState({
    feeRevenue: 0,
    otherIncome: 0,
    totalIncome: 0,
    operatingExpenses: 0,
    salaryPaid: 0,
    totalExpense: 0,
    netBalance: 0,
  });
  const [showAdd, setShowAdd] = useState(false);
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [form, setForm] = useState({
    entryType: 'Expense' as 'Expense' | 'Income',
    category: 'Utilities',
    title: '',
    amount: '',
    entryDate: new Date().toISOString().slice(0, 10),
    referenceNo: '',
    notes: '',
  });

  const loadFinance = async () => {
    const res = await authFetch('/api/finance');
    const json = await res.json();
    if (res.ok) {
      setEntries(json.entries ?? []);
      setSummary(json.summary ?? summary);
    }
  };

  useEffect(() => {
    loadFinance();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/finance', {
      method: 'POST',
      body: JSON.stringify({ ...form, amount: Number(form.amount) }),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({
        entryType: 'Expense',
        category: 'Utilities',
        title: '',
        amount: '',
        entryDate: new Date().toISOString().slice(0, 10),
        referenceNo: '',
        notes: '',
      });
      loadFinance();
    }
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/finance/${id}`, { method: 'DELETE' });
    loadFinance();
  };

  const handleExportExcel = () => {
    const summaryRows = [
      ['Metric', 'Amount (PKR)'],
      ['Fee Revenue', summary.feeRevenue],
      ['Other Income', summary.otherIncome],
      ['Total Income', summary.totalIncome],
      ['Operating Expenses', summary.operatingExpenses],
      ['Faculty Salaries Paid', summary.salaryPaid],
      ['Total Expenses', summary.totalExpense],
      ['Net Balance', summary.netBalance],
    ];

    const ledgerRows = [
      ['Date', 'Type', 'Category', 'Title', 'Reference', 'Amount (PKR)', 'Recorded By'],
      ...entries.map((e) => [
        e.entryDate,
        e.entryType,
        e.category,
        e.title,
        e.referenceNo,
        e.amount,
        e.recordedBy,
      ]),
    ];

    const toSheetXml = (name: string, rows: Array<Array<string | number>>) => {
      const xmlRows = rows
        .map(
          (row) =>
            `<Row>${row
              .map((cell) =>
                typeof cell === 'number'
                  ? `<Cell><Data ss:Type="Number">${cell}</Data></Cell>`
                  : `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`,
              )
              .join('')}</Row>`,
        )
        .join('');
      return `<Worksheet ss:Name="${escapeXml(name)}"><Table>${xmlRows}</Table></Worksheet>`;
    };

    const workbookXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  ${toSheetXml('Summary', summaryRows)}
  ${toSheetXml('Ledger', ledgerRows)}
</Workbook>`;

    const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DAR_UL_ILM_Finance_${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Expenses, Income & Financial Reports</h2>
          <p className="text-sm text-slate-500">
            Track campus income and expenses in PKR with Excel (.xlsx) and printable PDF financial statements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Export Excel (.xls)
          </button>
          <button
            type="button"
            onClick={() => setShowPrintReport(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            PDF / Print Report
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            Record Entry
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Income (Fees + Other)</p>
          <p className="mt-1 text-xl font-bold font-mono-num text-emerald-700">{formatPKR(summary.totalIncome)}</p>
          <p className="text-[11px] text-slate-400 font-mono-num">Fee Revenue: {formatPKR(summary.feeRevenue)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Faculty Salaries Paid</p>
          <p className="mt-1 text-xl font-bold font-mono-num text-slate-900">{formatPKR(summary.salaryPaid)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Operating Expenses</p>
          <p className="mt-1 text-xl font-bold font-mono-num text-red-700">{formatPKR(summary.operatingExpenses)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Net Surplus / Balance</p>
          <p
            className={`mt-1 text-xl font-bold font-mono-num ${
              summary.netBalance >= 0 ? 'text-emerald-800' : 'text-red-700'
            }`}
          >
            {formatPKR(summary.netBalance)}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Date</th>
              <th className="px-4 py-3 text-left font-medium">Type</th>
              <th className="px-4 py-3 text-left font-medium">Category</th>
              <th className="px-4 py-3 text-left font-medium">Description</th>
              <th className="px-4 py-3 text-left font-medium">Ref #</th>
              <th className="px-4 py-3 text-right font-medium">Amount (PKR)</th>
              <th className="px-4 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono-num text-xs">{item.entryDate}</td>
                <td className="px-4 py-3 text-xs font-semibold">
                  <span className={item.entryType === 'Income' ? 'text-emerald-700' : 'text-red-700'}>
                    {item.entryType}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{item.category}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{item.title}</td>
                <td className="px-4 py-3 font-mono-num text-xs text-slate-500">{item.referenceNo || '—'}</td>
                <td className="px-4 py-3 text-right font-mono-num font-semibold">{formatPKR(item.amount)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Record Income / Expense</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <select
                value={form.entryType}
                onChange={(e) => setForm({ ...form, entryType: e.target.value as 'Expense' | 'Income' })}
                className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="Expense">Expense</option>
                <option value="Income">Income</option>
              </select>
              <input
                required
                placeholder="Category (Utilities, Lab...)"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <input
              required
              placeholder="Title / Description"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3 text-sm">
              <input
                required
                type="number"
                min={1}
                placeholder="Amount (PKR)"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
              <input
                type="date"
                required
                value={form.entryDate}
                onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <input
              placeholder="Voucher / Ref #"
              value={form.referenceNo}
              onChange={(e) => setForm({ ...form, referenceNo: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
            />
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
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}

      {showPrintReport && (
        <PrintModal title="DAR UL ILM Financial Statement" onClose={() => setShowPrintReport(false)}>
          <div className="space-y-6 bg-white">
            <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold">{settings?.collegeName || 'DAR UL ILM College'}</h2>
                <p className="text-xs text-slate-600">Income & Expenditure Financial Statement (PKR)</p>
              </div>
              <p className="text-xs font-mono-num">Generated: {new Date().toISOString().slice(0, 10)}</p>
            </div>
            <div className="grid grid-cols-3 gap-4 border border-slate-300 p-4 text-xs">
              <div>
                <span className="text-slate-500 block">Total Income</span>
                <strong className="font-mono-num text-base">{formatPKR(summary.totalIncome)}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Total Expenses + Salaries</span>
                <strong className="font-mono-num text-base">{formatPKR(summary.totalExpense)}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Net Balance</span>
                <strong className="font-mono-num text-base">{formatPKR(summary.netBalance)}</strong>
              </div>
            </div>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-3 py-2 text-left">Date</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Type</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Category</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Title</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">Amount (PKR)</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.id}>
                    <td className="border border-slate-300 px-3 py-2 font-mono-num">{e.entryDate}</td>
                    <td className="border border-slate-300 px-3 py-2">{e.entryType}</td>
                    <td className="border border-slate-300 px-3 py-2">{e.category}</td>
                    <td className="border border-slate-300 px-3 py-2">{e.title}</td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono-num">
                      {formatPKR(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PrintModal>
      )}
    </div>
  );
}

// ========================
// MODULE 13: SETTINGS, GRADING RULES, BACKUP & RESTORE
// ========================
export function SettingsModule({
  settings,
  onSettingsUpdated,
}: {
  settings: CollegeSettings | null;
  onSettingsUpdated: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    collegeName: settings?.collegeName ?? 'DAR UL ILM College',
    collegeTagline: settings?.collegeTagline ?? 'Knowledge Is Light',
    address: settings?.address ?? '',
    phone: settings?.phone ?? '',
    email: settings?.email ?? '',
    sessionYear: settings?.sessionYear ?? '2026-2027',
    logoUrl: settings?.logoUrl ?? '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg',
  });
  const [rules, setRules] = useState<GradingRule[]>(() => {
    try {
      return settings?.gradingRulesJson ? JSON.parse(settings.gradingRulesJson) : [];
    } catch {
      return [];
    }
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (settings) {
      setForm({
        collegeName: settings.collegeName,
        collegeTagline: settings.collegeTagline,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        sessionYear: settings.sessionYear,
        logoUrl: settings.logoUrl,
      });
      try {
        setRules(JSON.parse(settings.gradingRulesJson));
      } catch {
        // ignore
      }
    }
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await authFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        ...form,
        gradingRules: rules,
      }),
    });
    if (!res.ok) {
      setErr('Failed to save settings.');
      return;
    }
    setMsg('College settings and grading rules saved.');
    await onSettingsUpdated();
  };

  const handleDownloadBackup = async () => {
    const res = await authFetch('/api/settings/backup');
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DAR_UL_ILM_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await authFetch('/api/settings/restore', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Restore failed');
      setMsg(json.message);
      await onSettingsUpdated();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Invalid backup file.');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((p) => ({ ...p, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">College Settings, Grading System & Backup</h2>
        <p className="text-sm text-slate-500">
          Configure institution branding, active academic session, result card grading rules, and database backups.
        </p>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{err}</div>}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">College Profile & Session</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs text-slate-600 mb-1">College Name</label>
              <input
                required
                value={form.collegeName}
                onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Session Year</label>
              <input
                required
                value={form.sessionYear}
                onChange={(e) => setForm({ ...form, sessionYear: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Tagline / Motto</label>
              <input
                value={form.collegeTagline}
                onChange={(e) => setForm({ ...form, collegeTagline: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Official Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Official Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Logo Upload (optional)</label>
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="w-full text-xs" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-600 mb-1">Campus Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">Editable Grading System</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left">Grade</th>
                  <th className="px-3 py-2 text-left">Min %</th>
                  <th className="px-3 py-2 text-left">Max %</th>
                  <th className="px-3 py-2 text-left">GPA</th>
                  <th className="px-3 py-2 text-left">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.map((r, idx) => (
                  <tr key={r.grade}>
                    <td className="px-3 py-2 font-bold">{r.grade}</td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.01"
                        value={r.minPercentage}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, minPercentage: Number(e.target.value) };
                          setRules(next);
                        }}
                        className="w-20 rounded border border-slate-300 px-2 py-1 font-mono-num"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.01"
                        value={r.maxPercentage}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, maxPercentage: Number(e.target.value) };
                          setRules(next);
                        }}
                        className="w-20 rounded border border-slate-300 px-2 py-1 font-mono-num"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={r.gpa}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, gpa: e.target.value };
                          setRules(next);
                        }}
                        className="w-16 rounded border border-slate-300 px-2 py-1 font-mono-num"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={r.remarks}
                        onChange={(e) => {
                          const next = [...rules];
                          next[idx] = { ...r, remarks: e.target.value };
                          setRules(next);
                        }}
                        className="w-full rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <Save className="h-4 w-4" />
              Save Settings & Grading Rules
            </button>
          </div>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">Backup & Restore</h3>
          <p className="text-xs text-slate-500">
            Download a full JSON snapshot of college data or restore configuration from backup.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Download Full Backup (.json)
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            <Upload className="h-4 w-4" />
            Restore Backup
            <input type="file" accept="application/json" onChange={handleRestoreBackup} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { auth, authFetch, getInMemorySessionToken, logOutAll } from './lib/firebase.ts';
import { t } from './lib/i18n.ts';
import type { AuthUser, CollegeSettings, Lang, UserRole } from './types/college.ts';
import { LoginView } from './components/LoginView.tsx';
import { DashboardView, SecurityModule } from './components/modules/DashboardView.tsx';
import { StudentsModule } from './components/modules/StudentsModule.tsx';
import { TeachersModule } from './components/modules/TeachersModule.tsx';
import { ClassesModule } from './components/modules/ClassesModule.tsx';
import { FeeModule } from './components/modules/FeeModule.tsx';
import { AttendanceModule } from './components/modules/AttendanceModule.tsx';
import { TimetableModule } from './components/modules/TimetableModule.tsx';
import { ExamsResultsModule } from './components/modules/ExamsResultsModule.tsx';
import {
  FinanceModule,
  NoticesModule,
  SettingsModule,
} from './components/modules/NoticesFinanceSettingsModule.tsx';

interface NavItem {
  id: string;
  labelKey: keyof typeof import('./lib/i18n.ts').TRANSLATIONS.en;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard, roles: ['admin', 'teacher', 'student'] },
  { id: 'students', labelKey: 'students', icon: GraduationCap, roles: ['admin', 'teacher', 'student'] },
  { id: 'teachers', labelKey: 'teachers', icon: Users, roles: ['admin', 'teacher'] },
  { id: 'classes', labelKey: 'classes', icon: BookOpen, roles: ['admin', 'teacher'] },
  { id: 'fees', labelKey: 'fees', icon: CreditCard, roles: ['admin', 'student'] },
  { id: 'attendance', labelKey: 'attendance', icon: CalendarCheck, roles: ['admin', 'teacher', 'student'] },
  { id: 'timetable', labelKey: 'timetable', icon: Clock, roles: ['admin', 'teacher', 'student'] },
  { id: 'exams', labelKey: 'exams', icon: FileText, roles: ['admin', 'teacher', 'student'] },
  { id: 'results', labelKey: 'results', icon: Award, roles: ['admin', 'teacher', 'student'] },
  { id: 'notices', labelKey: 'notices', icon: Bell, roles: ['admin', 'teacher', 'student'] },
  { id: 'finance', labelKey: 'finance', icon: Wallet, roles: ['admin'] },
  { id: 'security', labelKey: 'security', icon: Shield, roles: ['admin'] },
  { id: 'settings', labelKey: 'settings', icon: Settings, roles: ['admin'] },
];

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [initializing, setInitializing] = useState(true);
  const [bootstrap, setBootstrap] = useState({
    collegeName: 'DAR UL ILM College',
    collegeTagline: 'Knowledge Is Light · علم نور ہے',
    logoUrl: '/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg',
    sessionYear: '2026-2027',
    needsAdminPasswordClaim: false,
    hasEnvPasscode: false,
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [settings, setSettings] = useState<CollegeSettings | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const loadBootstrap = async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      if (res.ok) {
        const json = await res.json();
        setBootstrap(json);
      }
    } catch {
      // ignore transient error
    }
  };

  const fetchSessionMe = async () => {
    try {
      const res = await authFetch('/api/auth/me');
      if (!res.ok) {
        setUser(null);
        return;
      }
      const json = await res.json();
      setUser(json.user);
      setProfile(json.profile ?? null);
      setSettings(json.settings ?? null);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    loadBootstrap();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser || getInMemorySessionToken()) {
        await fetchSessionMe();
      } else {
        setUser(null);
      }
      setInitializing(false);
    });
    return () => unsub();
  }, []);

  const handleSignOut = async () => {
    await logOutAll();
    setUser(null);
    setProfile(null);
    setActiveTab('dashboard');
    await loadBootstrap();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    setPwdMsg('');
    const res = await authFetch('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(pwdForm),
    });
    const json = await res.json();
    if (!res.ok) {
      setPwdErr(json.error || 'Failed to update password.');
      return;
    }
    setPwdMsg(json.message);
    setPwdForm({ currentPassword: '', newPassword: '' });
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <img
            src="/src/assets/images/dar_ul_ilm_crest_1796972453267.jpg"
            alt="DAR UL ILM Crest"
            className="mx-auto h-16 w-16 rounded-xl object-contain"
          />
          <p className="font-display text-sm font-semibold text-slate-700">Loading DAR UL ILM College Portal...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        bootstrap={bootstrap}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'ur' : 'en'))}
        onAuthSuccess={async () => {
          await fetchSessionMe();
        }}
      />
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const activeNavItem = NAV_ITEMS.find((i) => i.id === activeTab) ?? NAV_ITEMS[0];
  const studentClassId =
    user.role === 'student' && profile && typeof profile['classId'] === 'number'
      ? (profile['classId'] as number)
      : null;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
        <img
          src={settings?.logoUrl || bootstrap.logoUrl}
          alt="DAR UL ILM Crest"
          referrerPolicy="no-referrer"
          className="h-10 w-10 rounded-lg bg-white p-0.5 object-contain shrink-0"
        />
        <div className="min-w-0">
          <p className="font-display text-sm font-bold text-white truncate">
            {settings?.collegeName || bootstrap.collegeName}
          </p>
          <p className="text-[11px] text-emerald-300 font-mono-num">
            {t(lang, 'session')}: {settings?.sessionYear || bootstrap.sessionYear}
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className={lang === 'ur' ? 'font-urdu text-sm' : ''}>{t(lang, item.labelKey)}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4 space-y-2">
        <div className="px-1">
          <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
          <p className="text-[11px] text-slate-400 capitalize">
            {user.role === 'student' ? 'Student / Parent' : user.role} · {user.username}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowChangePassword(true)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Password
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t(lang, 'signOut')}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute top-4 right-4 rounded-lg bg-white p-2 text-slate-900 shadow"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-semibold text-slate-500 hidden sm:inline">
                {settings?.collegeName || 'DAR UL ILM College'}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-display font-bold text-slate-900 truncate">
                {t(lang, activeNavItem.labelKey)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'ur' : 'en'))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {lang === 'en' ? 'اردو' : 'English'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView user={user} lang={lang} onNavigate={setActiveTab} />
          )}
          {activeTab === 'students' && <StudentsModule user={user} settings={settings} />}
          {activeTab === 'teachers' && <TeachersModule user={user} settings={settings} />}
          {activeTab === 'classes' && <ClassesModule user={user} />}
          {activeTab === 'fees' && <FeeModule user={user} settings={settings} />}
          {activeTab === 'attendance' && <AttendanceModule user={user} />}
          {activeTab === 'timetable' && (
            <TimetableModule user={user} settings={settings} studentClassId={studentClassId} />
          )}
          {activeTab === 'exams' && (
            <ExamsResultsModule user={user} settings={settings} initialView="exams" />
          )}
          {activeTab === 'results' && (
            <ExamsResultsModule user={user} settings={settings} initialView="results" />
          )}
          {activeTab === 'notices' && <NoticesModule user={user} />}
          {activeTab === 'finance' && user.role === 'admin' && <FinanceModule settings={settings} />}
          {activeTab === 'security' && user.role === 'admin' && <SecurityModule />}
          {activeTab === 'settings' && user.role === 'admin' && (
            <SettingsModule settings={settings} onSettingsUpdated={fetchSessionMe} />
          )}
        </main>
      </div>

      {/* Change Password Modal */}
      {showChangePassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleChangePassword}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">Update Account Password</h3>
            {pwdMsg && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                {pwdMsg}
              </div>
            )}
            {pwdErr && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {pwdErr}
              </div>
            )}
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Current Password (leave blank if signing in via Google for the first time)
              </label>
              <input
                type="password"
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">New Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowChangePassword(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

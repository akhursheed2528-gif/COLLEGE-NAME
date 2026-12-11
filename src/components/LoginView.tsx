import { useState } from 'react';
import { KeyRound, Lock, LogIn, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { setInMemorySessionToken, signInWithGoogle } from '../lib/firebase.ts';
import type { AuthUser, Lang, UserRole } from '../types/college.ts';

interface BootstrapInfo {
  collegeName: string;
  collegeTagline: string;
  logoUrl: string;
  sessionYear: string;
  needsAdminPasswordClaim: boolean;
  hasEnvPasscode: boolean;
}

interface LoginViewProps {
  bootstrap: BootstrapInfo;
  lang: Lang;
  onToggleLang: () => void;
  onAuthSuccess: (user?: AuthUser) => Promise<void>;
}

export function LoginView({ bootstrap, lang, onToggleLang, onAuthSuccess }: LoginViewProps) {
  const [portalRole, setPortalRole] = useState<UserRole>('admin');
  const [mode, setMode] = useState<'login' | 'claim' | 'reset'>(
    bootstrap.needsAdminPasswordClaim ? 'claim' : 'login',
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('Principal DAR UL ILM');
  const [cnicOrBform, setCnicOrBform] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      setInMemorySessionToken(null);
      await signInWithGoogle();
      await onAuthSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalRole, identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sign-in failed.');
        return;
      }
      setInMemorySessionToken(data.token);
      await onAuthSuccess(data.user);
    } catch {
      setError('Network error during sign-in.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email: identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to claim admin account.');
        return;
      }
      setInMemorySessionToken(data.token);
      await onAuthSuccess(data.user);
    } catch {
      setError('Network error while claiming admin access.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelfReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalRole: portalRole === 'admin' ? 'teacher' : portalRole,
          identifier,
          cnicOrBform,
          newPassword: password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Verification failed.');
        return;
      }
      setSuccessMsg(data.message);
      setMode('login');
      setPassword('');
    } catch {
      setError('Network error during password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Institutional Showcase */}
      <div className="relative lg:w-1/2 min-h-[340px] lg:min-h-screen flex flex-col justify-between overflow-hidden bg-emerald-950 text-white p-8 sm:p-12">
        <img
          src="/src/assets/images/dar_ul_ilm_campus_1796972453746.jpg"
          alt="DAR UL ILM College Campus"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/75 to-emerald-950/50" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={bootstrap.logoUrl}
              alt="DAR UL ILM Crest"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-lg bg-white p-1 object-contain"
            />
            <div>
              <p className="font-display text-lg font-bold tracking-tight">{bootstrap.collegeName}</p>
              <p className="text-xs text-emerald-200">{bootstrap.collegeTagline}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            {lang === 'en' ? 'اردو' : 'English'}
          </button>
        </div>

        <div className="relative z-10 my-10 max-w-xl">
          <p className="text-xs font-medium tracking-wide text-amber-300 mb-3">
            Academic Session {bootstrap.sessionYear} · Pre-9th to 12th Grade
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            {lang === 'ur'
              ? 'دارالعلم کالج مینجمنٹ سسٹم میں خوش آمدید'
              : 'Unified Academic, Financial & Examination Portal'}
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed">
            Complete administration for Pre-9th, 9th, 10th, 11th (1st Year), and 12th (2nd Year) across Science, Arts, Pre-Medical, Pre-Engineering, ICS, and Commerce streams.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 text-xs text-emerald-100">
          <div>
            <p className="font-semibold text-white">Admin Control</p>
            <p className="text-emerald-200/80 mt-0.5">Admissions, PKR Fees, Payroll & Audits</p>
          </div>
          <div>
            <p className="font-semibold text-white">Faculty Portal</p>
            <p className="text-emerald-200/80 mt-0.5">Attendance, Marks & Timetable</p>
          </div>
          <div>
            <p className="font-semibold text-white">Student & Parent</p>
            <p className="text-emerald-200/80 mt-0.5">Challans, Result Cards & Notices</p>
          </div>
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {mode === 'claim'
                ? 'Set Initial Admin Account'
                : mode === 'reset'
                ? 'Activate / Reset Password'
                : lang === 'ur'
                ? 'پورٹل لاگ ان'
                : 'Portal Sign In'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'claim'
                ? 'Create the administrator password for first-time setup.'
                : mode === 'reset'
                ? 'Verify using your college Employee Code or Roll Number and CNIC / B-Form.'
                : 'Select your role portal or sign in with Google.'}
            </p>
          </div>

          {mode !== 'claim' && (
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 mb-6">
              {(
                [
                  { id: 'admin', label: 'Admin', icon: ShieldCheck },
                  { id: 'teacher', label: 'Teacher', icon: UserCheck },
                  { id: 'student', label: 'Student', icon: Users },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = portalRole === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPortalRole(tab.id);
                      setError('');
                      setSuccessMsg('');
                      if (mode === 'reset' && tab.id === 'admin') {
                        setMode('login');
                      }
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-emerald-800 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {successMsg}
            </div>
          )}

          {mode === 'claim' ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Administrator Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin Email</label>
                <input
                  type="email"
                  required
                  placeholder="principal@darulilm.edu.pk"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Choose Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {loading ? 'Setting Up...' : 'Claim Admin Access & Enter'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Already configured? Switch to Sign In
              </button>
            </form>
          ) : mode === 'reset' ? (
            <form onSubmit={handleSelfReset} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {portalRole === 'teacher' ? 'Employee Code or Email' : 'Roll Number or Email'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={portalRole === 'teacher' ? 'DUI-FAC-101' : 'DUI-09A-001'}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {portalRole === 'teacher' ? 'CNIC Number' : 'Student B-Form / Guardian CNIC'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="35202-4490123-2"
                  value={cnicOrBform}
                  onChange={(e) => setCnicOrBform(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono-num focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {loading ? 'Verifying...' : 'Verify & Set Password'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleCredentialLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {portalRole === 'admin'
                    ? 'Admin Email or Username'
                    : portalRole === 'teacher'
                    ? 'Employee Code or Email (e.g. DUI-FAC-101)'
                    : 'Roll Number or Email (e.g. DUI-09A-001)'}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    portalRole === 'admin'
                      ? 'principal@darulilm.edu.pk'
                      : portalRole === 'teacher'
                      ? 'DUI-FAC-101'
                      : 'DUI-09A-001'
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                {loading ? 'Signing In...' : `Sign In as ${portalRole === 'student' ? 'Student / Parent' : portalRole.charAt(0).toUpperCase() + portalRole.slice(1)}`}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                {portalRole !== 'admin' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                    }}
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-900"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Activate / Reset Password
                  </button>
                ) : bootstrap.needsAdminPasswordClaim ? (
                  <button
                    type="button"
                    onClick={() => setMode('claim')}
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-900"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Claim Initial Admin Password
                  </button>
                ) : (
                  <span className="text-slate-400">Encrypted scrypt authentication</span>
                )}
              </div>
            </form>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">OR</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Continue with Google Account
          </button>
        </div>
      </div>
    </div>
  );
}

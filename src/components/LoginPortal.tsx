import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PortalWindow, UserSession } from '../types';
import { authenticatePortalSession } from '../services/schoolFirestore';
import {
  DEFAULT_PRINCIPAL_PASSCODE,
  LOGO_PATH,
  PRINCIPAL_USERNAME,
  SCHOOL_NAME,
  SCHOOL_SUBTITLE,
} from '../utils/schoolHelpers';

interface LoginPortalProps {
  onAuthenticated: (session: UserSession) => void;
}

export const LoginPortal: React.FC<LoginPortalProps> = ({ onAuthenticated }) => {
  const [portalWindow, setPortalWindow] = useState<PortalWindow>('leadership');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchWindow = (next: PortalWindow) => {
    setPortalWindow(next);
    setUsername('');
    setPassword('');
    setErrorMsg('');
    setShowPass(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const session = await authenticatePortalSession({
        portalWindow,
        usernameInput: username,
        passwordInput: password,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const portalMeta: Record<
    PortalWindow,
    {
      title: string;
      subtitle: string;
      badge: string;
      accentBg: string;
      accentRing: string;
      userLabel: string;
      userPlaceholder: string;
      helperText: string;
    }
  > = {
    leadership: {
      title: 'Principal & Supervisor Login',
      subtitle: 'Administrative & academic oversight window',
      badge: 'Leadership Window',
      accentBg: 'bg-blue-900 hover:bg-blue-950 text-white',
      accentRing: 'focus:border-blue-800 focus:ring-blue-800/15',
      userLabel: 'Principal / Supervisor Username',
      userPlaceholder: `${PRINCIPAL_USERNAME} or supervisor username`,
      helperText: `Default Principal login is username "${PRINCIPAL_USERNAME}" and password "${DEFAULT_PRINCIPAL_PASSCODE}". You can change both inside the Principal Dashboard.`,
    },
    teacher: {
      title: 'Separate Teacher Login Window',
      subtitle: 'Dedicated classroom, attendance & marks portal',
      badge: 'Teacher Portal',
      accentBg: 'bg-amber-600 hover:bg-amber-700 text-white',
      accentRing: 'focus:border-amber-600 focus:ring-amber-600/15',
      userLabel: 'Teacher Username',
      userPlaceholder: 'Enter teacher username',
      helperText:
        'Independent Teacher authentication window. Principal and Supervisor credentials are not used here.',
    },
    student: {
      title: 'Student & Parent Portal',
      subtitle: 'Live attendance, exam results & fee records',
      badge: 'Student & Parent Window',
      accentBg: 'bg-slate-900 hover:bg-slate-800 text-white',
      accentRing: 'focus:border-slate-800 focus:ring-slate-800/15',
      userLabel: 'Student Username (Generated from GR No.)',
      userPlaceholder: 'e.g. GR1042 or enter GR No.',
      helperText:
        'Enter the GR-generated Student Username (e.g. GR1042) to view real-time attendance & school records.',
    },
  };

  const meta = portalMeta[portalWindow];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      <div className="lg:w-[44%] bg-blue-950 text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-10">
            <img
              src={LOGO_PATH}
              alt="SDA School Logo"
              className="w-16 h-16 rounded-2xl bg-white p-1.5 object-contain border border-amber-400/50 shadow-lg"
            />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-amber-300">{SCHOOL_NAME}</h1>
              <p className="text-xs text-blue-200/80">{SCHOOL_SUBTITLE}</p>
            </div>
          </div>

          <h2 className="text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight mb-4">
            Real-time campus sync for staff, students & parents.
          </h2>
          <p className="text-blue-100/80 text-sm leading-relaxed max-w-md">
            Live attendance updates appear across Principal, Supervisor, Teacher, and Parent portals
            in milliseconds with role-separated access and instant analytics.
          </p>
        </div>

        <div className="relative z-10 mt-10 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center gap-2.5 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-1">
              <ShieldCheck className="w-4 h-4" />
              Principal & Supervisor Window
            </div>
            <p className="text-xs text-blue-100/75">
              Principal manages classes, books, fees & supervisors. Supervisors oversee teachers & students.
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center gap-2.5 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-1">
              <BookOpen className="w-4 h-4" />
              Separate Teacher Window
            </div>
            <p className="text-xs text-blue-100/75">
              Dedicated login window for teachers to manage class students, marks & live attendance.
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center gap-2.5 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-1">
              <GraduationCap className="w-4 h-4" />
              Student & Parent Access
            </div>
            <p className="text-xs text-blue-100/75">
              GR No.-generated student usernames give parents instant live attendance & report cards.
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Select Login Window
            </div>
            <div className="grid grid-cols-3 gap-2 bg-slate-200/80 p-1.5 rounded-xl">
              <button
                type="button"
                onClick={() => switchWindow('leadership')}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  portalWindow === 'leadership'
                    ? 'bg-blue-900 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Principal / Sup</span>
              </button>
              <button
                type="button"
                onClick={() => switchWindow('teacher')}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  portalWindow === 'teacher'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Teacher Window</span>
              </button>
              <button
                type="button"
                onClick={() => switchWindow('student')}
                className={`px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  portalWindow === 'student'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Student / Parent</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-blue-800 mb-1">
                  {meta.badge}
                </div>
                <h3 className="text-xl font-bold text-slate-900">{meta.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{meta.subtitle}</p>
              </div>
              <img
                src={LOGO_PATH}
                alt="Logo"
                className="w-11 h-11 rounded-xl border border-slate-200 bg-white p-1 object-contain shrink-0"
              />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {meta.userLabel}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={meta.userPlaceholder}
                  className={`w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:ring-2 transition-all ${meta.accentRing}`}
                />
              </div>

              {portalWindow !== 'student' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {portalWindow === 'leadership' ? 'Password' : 'Teacher Password'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className={`w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:bg-white focus:ring-2 transition-all ${meta.accentRing}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-3.5 py-2.5 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${meta.accentBg}`}
              >
                <span>{loading ? 'Signing in...' : 'Sign In to Portal'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <p className="mt-4 text-[11px] leading-relaxed text-slate-500">{meta.helperText}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

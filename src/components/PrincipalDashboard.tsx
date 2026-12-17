import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cake,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  School,
  Shield,
  UserCheck,
  UserCog,
} from 'lucide-react';
import {
  AppPage,
  AttendanceRecord,
  FeeEntry,
  PrincipalConfig,
  SchoolClass,
  Student,
  Supervisor,
  Teacher,
  UserSession,
} from '../types';
import { updatePrincipalCredentials } from '../services/schoolFirestore';
import { PRINCIPAL_USERNAME, calcPct, isBirthdayToday, todayIso } from '../utils/schoolHelpers';
import { Modal } from './UiPrimitives';

export const PrincipalDashboard: React.FC<{
  session: UserSession;
  principalConfig: PrincipalConfig | null;
  classes: SchoolClass[];
  supervisors: Supervisor[];
  teachers: Teacher[];
  students: Student[];
  attendance: AttendanceRecord[];
  fees: FeeEntry[];
  onNavigate: (page: AppPage) => void;
  onSessionUpdate: (next: UserSession) => void;
  onPrincipalConfigUpdate: (next: PrincipalConfig) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({
  session,
  principalConfig,
  classes,
  supervisors,
  teachers,
  students,
  attendance,
  fees,
  onNavigate,
  onSessionUpdate,
  onPrincipalConfigUpdate,
  onNotify,
}) => {
  const isPrincipal = session.role === 'principal';
  const isTeacher = session.role === 'teacher';
  const today = todayIso();

  const scopedStudents = isTeacher
    ? students.filter((s) =>
        session.assignedClass ? s.classDiv === session.assignedClass : s.addedBy === session.targetId,
      )
    : students;

  const scopedIds = new Set(scopedStudents.map((s) => s.id));
  const todayAtt = attendance.filter((a) => a.date === today && scopedIds.has(a.sid));
  const presentToday = todayAtt.filter((a) => a.ok).length;
  const absentToday = todayAtt.filter((a) => !a.ok).length;
  const rateToday = calcPct(presentToday, todayAtt.length);
  const birthdays = scopedStudents.filter((s) => isBirthdayToday(s.dob));

  const totalDivs = classes.reduce((sum, c) => sum + c.divs.length, 0);
  const totalBilled = fees.reduce((sum, f) => sum + Number(f.amount || 0), 0);
  const totalCollected = fees
    .filter((f) => f.paid)
    .reduce((sum, f) => sum + Number(f.amount || 0), 0);

  const [credModalOpen, setCredModalOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [newPass, setNewPass] = useState('');
  const [savingCred, setSavingCred] = useState(false);

  const openCredModal = () => {
    setEditUsername(principalConfig?.username || PRINCIPAL_USERNAME);
    setEditDisplayName(principalConfig?.displayName || session.displayName || 'Principal');
    setNewPass('');
    setCredModalOpen(true);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!principalConfig) {
      onNotify('Principal configuration is still loading.', 'error');
      return;
    }
    if (editUsername.trim().length < 2) {
      onNotify('Username must be at least 2 characters.', 'error');
      return;
    }
    if (!editDisplayName.trim()) {
      onNotify('Display name is required.', 'error');
      return;
    }
    if (newPass.trim() && newPass.trim().length < 3) {
      onNotify('New password must be at least 3 characters.', 'error');
      return;
    }
    setSavingCred(true);
    try {
      const result = await updatePrincipalCredentials({
        username: editUsername,
        displayName: editDisplayName,
        newPassword: newPass,
        currentConfig: principalConfig,
        currentSession: session,
      });
      onPrincipalConfigUpdate(result.config);
      onSessionUpdate(result.session);
      setNewPass('');
      setCredModalOpen(false);
      onNotify('Principal username & password updated in Firebase.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update credentials.', 'error');
    } finally {
      setSavingCred(false);
    }
  };

  const quickActions: {
    label: string;
    sub: string;
    page: AppPage;
    icon: React.ReactNode;
  }[] = isTeacher
    ? [
        {
          label: 'Mark Attendance',
          sub: 'Live P / A updates',
          page: 'tattend',
          icon: <CalendarCheck className="w-5 h-5 text-blue-800" />,
        },
        {
          label: 'Attendance Analytics',
          sub: 'Live rates & reports',
          page: 'tattview',
          icon: <BarChart3 className="w-5 h-5 text-amber-700" />,
        },
        {
          label: 'My Students',
          sub: 'GR, UID & PEN records',
          page: 'tstu',
          icon: <GraduationCap className="w-5 h-5 text-blue-800" />,
        },
        {
          label: 'Exam Marks',
          sub: 'Enter & review marks',
          page: 'tmarks',
          icon: <BookOpen className="w-5 h-5 text-slate-700" />,
        },
        {
          label: 'Class Fees',
          sub: 'Billing & collection',
          page: 'tfees',
          icon: <CreditCard className="w-5 h-5 text-amber-700" />,
        },
      ]
    : [
        {
          label: 'Live Attendance',
          sub: 'Mark & sync instantly',
          page: 'attMark',
          icon: <CalendarCheck className="w-5 h-5 text-blue-800" />,
        },
        {
          label: 'Attendance Analytics',
          sub: 'Real-time charts & reports',
          page: 'attAnalytics',
          icon: <BarChart3 className="w-5 h-5 text-amber-700" />,
        },
        {
          label: 'All Students',
          sub: `${students.length} enrolled`,
          page: 'allstu',
          icon: <GraduationCap className="w-5 h-5 text-blue-800" />,
        },
        {
          label: 'Teachers',
          sub: `${teachers.length} accounts`,
          page: 'teachers',
          icon: <UserCheck className="w-5 h-5 text-slate-700" />,
        },
        {
          label: 'Classes & Divisions',
          sub: `${totalDivs} divisions`,
          page: 'classes',
          icon: <School className="w-5 h-5 text-amber-700" />,
        },
        {
          label: 'Subjects & Books',
          sub: 'Class books & curriculum',
          page: 'subjects',
          icon: <BookOpen className="w-5 h-5 text-slate-700" />,
        },
        {
          label: 'Marks Report',
          sub: 'School-wide grades',
          page: 'marksReport',
          icon: <FileSpreadsheet className="w-5 h-5 text-blue-800" />,
        },
        ...(isPrincipal
          ? [
              {
                label: 'Supervisors',
                sub: `${supervisors.length} created`,
                page: 'supervisors' as AppPage,
                icon: <Shield className="w-5 h-5 text-blue-800" />,
              },
              {
                label: 'Fee Structure',
                sub: 'Principal fee setup',
                page: 'feeSetup' as AppPage,
                icon: <CreditCard className="w-5 h-5 text-amber-700" />,
              },
              {
                label: 'Fees & Billing',
                sub: 'Collect & manage fees',
                page: 'feesReport' as AppPage,
                icon: <FileSpreadsheet className="w-5 h-5 text-blue-800" />,
              },
              {
                label: 'Registered Users',
                sub: 'Add & remove access',
                page: 'users' as AppPage,
                icon: <UserCog className="w-5 h-5 text-slate-700" />,
              },
            ]
          : []),
      ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isPrincipal
              ? 'Principal Command Center'
              : session.role === 'supervisor'
                ? 'Supervisor Overview'
                : `Teacher Workspace${session.assignedClass ? ` — Class ${session.assignedClass}` : ''}`}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isPrincipal
              ? 'Full administrative access across academics, books, staff, supervisors, fees, and live attendance.'
              : session.role === 'supervisor'
                ? 'Academic oversight of teachers, students, subjects, marks, and live attendance.'
                : 'Real-time classroom synchronization for attendance, students, marks, and class fees.'}
          </p>
        </div>

        {isPrincipal && (
          <button
            type="button"
            onClick={openCredModal}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5 text-blue-800" />
            Change Username & Password
          </button>
        )}
      </div>

      {birthdays.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <Cake className="w-5 h-5 text-amber-700 shrink-0" />
          <div className="text-xs text-amber-950">
            <span className="font-bold">Birthdays Today: </span>
            <span>{birthdays.map((b) => `${b.name} (${b.classDiv})`).join(' · ')}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {isTeacher ? 'My Students' : 'Registered Students'}
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {scopedStudents.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {isTeacher ? `Class ${session.assignedClass || 'Assigned'}` : `${totalDivs} divisions`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Present Today</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {presentToday}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {absentToday} absent · {rateToday}% rate
          </div>
        </div>

        {!isTeacher ? (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Teachers</div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
              {teachers.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {isPrincipal ? `${supervisors.length} supervisors` : 'Active teaching staff'}
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Unmarked Today</div>
            <div className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
              {Math.max(0, scopedStudents.length - todayAtt.length)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Pending attendance</div>
          </div>
        )}

        {isPrincipal ? (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Fee Collection</div>
            <div className="text-2xl font-extrabold text-blue-900 tabular-nums mt-1">
              ₹{totalCollected.toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              ₹{Math.max(0, totalBilled - totalCollected).toLocaleString('en-IN')} pending
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-slate-500">Today Date</div>
            <div className="text-lg font-bold text-slate-900 font-mono mt-1.5">{today}</div>
            <div className="text-[11px] text-blue-800 mt-1 font-medium">Real-time sync active</div>
          </div>
        )}
      </div>

      <div>
        <h2 className="text-sm font-bold text-slate-900 mb-3">Quick Navigation</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {quickActions.map((qa) => (
            <button
              key={qa.page}
              type="button"
              onClick={() => onNavigate(qa.page)}
              className="text-left bg-white border border-slate-200 hover:border-blue-800/40 hover:bg-blue-50/30 rounded-xl p-4 transition-all cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-100 group-hover:bg-white flex items-center justify-center mb-3 border border-slate-200/70">
                {qa.icon}
              </div>
              <div className="text-sm font-bold text-slate-900">{qa.label}</div>
              <div className="text-xs text-slate-500 mt-0.5">{qa.sub}</div>
            </button>
          ))}
        </div>
      </div>

      <Modal
        open={credModalOpen}
        title="Principal Login Credentials"
        onClose={() => setCredModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCredModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="principalCredForm"
              disabled={savingCred}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {savingCred ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="principalCredForm" onSubmit={handleSaveCredentials} className="space-y-3.5">
          <p className="text-xs text-slate-600">
            Update your Principal login username, display name, and password stored in Firebase.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Principal Username *
            </label>
            <input
              type="text"
              value={editUsername}
              onChange={(e) => setEditUsername(e.target.value)}
              placeholder="e.g. principal"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Display Name *
            </label>
            <input
              type="text"
              value={editDisplayName}
              onChange={(e) => setEditDisplayName(e.target.value)}
              placeholder="Principal"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password (leave blank to keep current)
            </label>
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Minimum 3 characters"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:border-blue-800"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

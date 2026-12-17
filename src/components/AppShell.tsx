import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Shield,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { AppPage, Role, UserSession } from '../types';
import { LOGO_PATH, SCHOOL_NAME } from '../utils/schoolHelpers';

interface NavEntry {
  section?: string;
  id?: AppPage;
  label?: string;
  icon?: React.ReactNode;
}

function getNavItems(role: Role): NavEntry[] {
  if (role === 'principal') {
    return [
      { section: 'Overview' },
      { id: 'dash', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'attAnalytics', label: 'Attendance Analytics', icon: <BarChart3 className="w-4 h-4" /> },
      { section: 'Management' },
      { id: 'classes', label: 'Classes & Divisions', icon: <School className="w-4 h-4" /> },
      { id: 'supervisors', label: 'Supervisors', icon: <Shield className="w-4 h-4" /> },
      { id: 'teachers', label: 'Teachers', icon: <UserCheck className="w-4 h-4" /> },
      { id: 'allstu', label: 'All Students', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'subjects', label: 'Subjects & Books', icon: <BookOpen className="w-4 h-4" /> },
      { id: 'users', label: 'Registered Users', icon: <UserCog className="w-4 h-4" /> },
      { section: 'Finance (Principal)' },
      { id: 'feeSetup', label: 'Fee Structure', icon: <CreditCard className="w-4 h-4" /> },
      { id: 'feesReport', label: 'Fees & Billing', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { section: 'Academics & Attendance' },
      { id: 'marksReport', label: 'Marks Report', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { id: 'attMark', label: 'Live Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
    ];
  }
  if (role === 'supervisor') {
    return [
      { section: 'Overview' },
      { id: 'dash', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'attAnalytics', label: 'Attendance Analytics', icon: <BarChart3 className="w-4 h-4" /> },
      { section: 'Teachers & Students' },
      { id: 'classes', label: 'Classes & Divisions', icon: <School className="w-4 h-4" /> },
      { id: 'teachers', label: 'Teachers', icon: <UserCheck className="w-4 h-4" /> },
      { id: 'allstu', label: 'All Students', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'subjects', label: 'Subjects & Books', icon: <BookOpen className="w-4 h-4" /> },
      { section: 'Academics & Attendance' },
      { id: 'marksReport', label: 'Marks Report', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { id: 'attMark', label: 'Live Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
    ];
  }
  if (role === 'teacher') {
    return [
      { section: 'Overview' },
      { id: 'tdash', label: 'Teacher Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'tattview', label: 'Attendance Analytics', icon: <BarChart3 className="w-4 h-4" /> },
      { section: 'Class Management' },
      { id: 'tstu', label: 'My Students', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'tattend', label: 'Mark Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
      { id: 'tmarks', label: 'Exam Marks', icon: <BookOpen className="w-4 h-4" /> },
      { id: 'tfees', label: 'Class Fees', icon: <CreditCard className="w-4 h-4" /> },
    ];
  }
  return [
    { section: 'Student & Parent Portal' },
    { id: 'sprof', label: 'My Profile', icon: <Users className="w-4 h-4" /> },
    { id: 'satt', label: 'Live Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'smarks', label: 'My Marks', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'sfees', label: 'My Fees', icon: <CreditCard className="w-4 h-4" /> },
  ];
}

const ROLE_TITLES: Record<Role, string> = {
  principal: 'Principal',
  supervisor: 'Supervisor',
  teacher: 'Teacher',
  student: 'Student / Parent',
};

export const AppShell: React.FC<{
  session: UserSession;
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  pageTitle: string;
  children: React.ReactNode;
}> = ({ session, currentPage, onNavigate, onLogout, pageTitle, children }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navItems = getNavItems(session.role);

  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {drawerOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-30 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-blue-950 text-white flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={LOGO_PATH}
              alt="SDA Logo"
              className="w-10 h-10 rounded-xl bg-white p-1 object-contain border border-amber-400/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-amber-300 truncate">{SCHOOL_NAME}</div>
              <div className="text-[11px] text-blue-200/75 truncate">Live Cloud Campus</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden text-white/75 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mx-3 mt-3 px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/10">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
            {ROLE_TITLES[session.role]}
            {session.assignedClass ? ` · Class ${session.assignedClass}` : ''}
          </div>
          <div className="text-sm font-bold text-white truncate mt-0.5">{session.displayName}</div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {navItems.map((item, idx) =>
            item.section ? (
              <div
                key={`sec_${idx}`}
                className="px-3 pt-3.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-blue-200/50"
              >
                {item.section}
              </div>
            ) : (
              item.id && (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id!)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    currentPage === item.id
                      ? 'bg-amber-400/20 text-amber-200 font-semibold'
                      : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              )
            ),
          )}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Switch Portal / Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span className="font-medium text-slate-700">{SCHOOL_NAME}</span>
              <span className="mx-1.5 text-slate-300">/</span>
              <span className="font-semibold text-blue-900">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-slate-800">{session.displayName}</div>
              <div className="text-[11px] text-slate-500">{ROLE_TITLES[session.role]}</div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};

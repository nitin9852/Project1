import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Unsubscribe, collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './firebase';
import {
  AppPage,
  AttendanceRecord,
  FeeEntry,
  FeeStructure,
  MarkRecord,
  PrincipalConfig,
  Role,
  SchoolClass,
  Student,
  Subject,
  Supervisor,
  Teacher,
  ToastItem,
  UserSession,
} from './types';
import { OperationType, handleFirestoreError } from './utils/firestoreErrors';
import {
  ensurePrincipalConfig,
  readLocalSession,
  verifyStoredSession,
  writeLocalSession,
} from './services/schoolFirestore';
import { PRINCIPAL_USERNAME, makeId } from './utils/schoolHelpers';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPortal } from './components/LoginPortal';
import { AppShell } from './components/AppShell';
import { ToastStack } from './components/UiPrimitives';
import { PrincipalDashboard } from './components/PrincipalDashboard';
import { ClassesView, SubjectsView } from './components/ClassesAndSubjectsViews';
import { RegisteredUsersView, SupervisorsView, TeachersView } from './components/StaffViews';
import { StudentsView } from './components/StudentsView';
import { FeeSetupView, FeesManagementView } from './components/FeesViews';
import { MarksView } from './components/MarksViews';
import { AttendanceLiveView } from './components/AttendanceLiveView';
import { AttendanceAnalyticsView } from './components/AttendanceAnalyticsView';
import { StudentPortalView } from './components/StudentPortalView';

const DEFAULT_PAGE: Record<Role, AppPage> = {
  principal: 'dash',
  supervisor: 'dash',
  teacher: 'tdash',
  student: 'sprof',
};

const PAGE_TITLES: Record<AppPage, string> = {
  dash: 'Dashboard',
  classes: 'Classes & Divisions',
  supervisors: 'Supervisors',
  teachers: 'Teachers',
  allstu: 'All Students',
  subjects: 'Subjects & Books',
  feeSetup: 'Fee Structure',
  feesReport: 'Fees & Billing',
  marksReport: 'Marks Report',
  attMark: 'Live Attendance',
  attAnalytics: 'Attendance Analytics',
  users: 'Registered Users',
  tdash: 'Teacher Dashboard',
  tstu: 'My Students',
  tfees: 'Class Fees',
  tmarks: 'Exam Marks',
  tattend: 'Mark Attendance',
  tattview: 'Attendance Analytics',
  sprof: 'My Profile',
  sfees: 'My Fees',
  smarks: 'My Marks',
  satt: 'Live Attendance',
};

function SchoolApp() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<UserSession | null>(null);
  const [principalConfig, setPrincipalConfig] = useState<PrincipalConfig | null>(null);
  const [page, setPage] = useState<AppPage>('dash');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [fees, setFees] = useState<FeeEntry[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserSession[]>([]);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = makeId('tst');
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await ensurePrincipalConfig().catch(() => null);
        const cached = readLocalSession();
        if (!cached) {
          if (active) {
            setSession(null);
            setAuthReady(true);
          }
          return;
        }
        const verified = await verifyStoredSession(cached);
        if (!active) return;
        if (verified) {
          setSession(verified);
          setPage(DEFAULT_PAGE[verified.role]);
        } else {
          writeLocalSession(null);
          setSession(null);
        }
      } catch {
        if (active) setSession(null);
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady || !session) {
      setClasses([]);
      setSupervisors([]);
      setTeachers([]);
      setStudents([]);
      setSubjects([]);
      setAttendance([]);
      setMarks([]);
      setFeeStructures([]);
      setFees([]);
      setRegisteredUsers([]);
      setPrincipalConfig(null);
      return;
    }

    const unsubs: Unsubscribe[] = [];
    const role = session.role;
    const targetId = session.targetId;
    const assignedClass = session.assignedClass;

    const subscribe = <T,>(
      path: string,
      qRef: ReturnType<typeof query>,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
    ) => {
      const u = onSnapshot(
        qRef,
        (snap) => {
          setter(snap.docs.map((d) => d.data() as T));
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        },
      );
      unsubs.push(u);
    };

    if (role === 'principal' || role === 'supervisor') {
      subscribe('classes', query(collection(db, 'classes'), limit(200)), setClasses);
      subscribe('teachers', query(collection(db, 'teachers'), limit(300)), setTeachers);
      subscribe('students', query(collection(db, 'students'), limit(500)), setStudents);
      subscribe('subjects', query(collection(db, 'subjects'), limit(400)), setSubjects);
      subscribe('attendance', query(collection(db, 'attendance'), limit(1500)), setAttendance);
      subscribe('marks', query(collection(db, 'marks'), limit(1000)), setMarks);

      if (role === 'principal') {
        const unsubCfg = onSnapshot(
          doc(db, 'portalConfig', 'principal'),
          (snap) => {
            if (snap.exists()) {
              setPrincipalConfig(snap.data() as PrincipalConfig);
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, 'portalConfig/principal');
          },
        );
        unsubs.push(unsubCfg);

        subscribe('supervisors', query(collection(db, 'supervisors'), limit(100)), setSupervisors);
        subscribe(
          'feeStructures',
          query(collection(db, 'feeStructures'), limit(300)),
          setFeeStructures,
        );
        subscribe('fees', query(collection(db, 'fees'), limit(1000)), setFees);
        subscribe('users', query(collection(db, 'users'), limit(400)), setRegisteredUsers);
      }
    } else if (role === 'teacher') {
      subscribe('classes', query(collection(db, 'classes'), limit(200)), setClasses);
      subscribe('subjects', query(collection(db, 'subjects'), limit(400)), setSubjects);
      subscribe(
        'teachers',
        query(collection(db, 'teachers'), where('id', '==', targetId), limit(5)),
        setTeachers,
      );

      if (assignedClass) {
        subscribe(
          'students',
          query(collection(db, 'students'), where('classDiv', '==', assignedClass), limit(300)),
          setStudents,
        );
        subscribe(
          'attendance',
          query(collection(db, 'attendance'), where('classDiv', '==', assignedClass), limit(1000)),
          setAttendance,
        );
        subscribe(
          'marks',
          query(collection(db, 'marks'), where('classDiv', '==', assignedClass), limit(600)),
          setMarks,
        );
        subscribe(
          'feeStructures',
          query(collection(db, 'feeStructures'), where('cls', '==', assignedClass), limit(100)),
          setFeeStructures,
        );
        subscribe(
          'fees',
          query(collection(db, 'fees'), where('classDiv', '==', assignedClass), limit(600)),
          setFees,
        );
      } else {
        subscribe(
          'students',
          query(collection(db, 'students'), where('addedBy', '==', targetId), limit(300)),
          setStudents,
        );
        subscribe(
          'attendance',
          query(collection(db, 'attendance'), where('markedBy', '==', targetId), limit(1000)),
          setAttendance,
        );
        subscribe(
          'marks',
          query(collection(db, 'marks'), where('addedBy', '==', targetId), limit(600)),
          setMarks,
        );
        subscribe(
          'fees',
          query(collection(db, 'fees'), where('addedBy', '==', targetId), limit(600)),
          setFees,
        );
      }
    } else if (role === 'student') {
      subscribe(
        'students',
        query(collection(db, 'students'), where('id', '==', targetId), limit(1)),
        setStudents,
      );
      if (assignedClass) {
        subscribe(
          'subjects',
          query(collection(db, 'subjects'), where('cls', '==', assignedClass), limit(100)),
          setSubjects,
        );
      }
      subscribe(
        'attendance',
        query(collection(db, 'attendance'), where('sid', '==', targetId), limit(500)),
        setAttendance,
      );
      subscribe(
        'marks',
        query(collection(db, 'marks'), where('sid', '==', targetId), limit(300)),
        setMarks,
      );
      subscribe(
        'fees',
        query(collection(db, 'fees'), where('sid', '==', targetId), limit(300)),
        setFees,
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, session]);

  const divisions = useMemo(() => {
    const list: string[] = [];
    classes.forEach((c) => {
      c.divs.forEach((d) => {
        list.push(`${c.name}${d}`);
      });
    });
    return list.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [classes]);

  const handleAuthenticated = (newSession: UserSession) => {
    setSession(newSession);
    setPage(DEFAULT_PAGE[newSession.role]);
    notify(`Signed in as ${newSession.displayName}.`, 'success');
  };

  const handleLogout = () => {
    writeLocalSession(null);
    setSession(null);
    notify('Signed out.', 'info');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-blue-900 border-t-transparent rounded-full animate-spin mx-auto" />
          <div className="text-xs font-semibold text-slate-600">Connecting to SDA Cloud Portal...</div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <LoginPortal onAuthenticated={handleAuthenticated} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const activeStudent =
    session.role === 'student'
      ? students.find((s) => s.id === session.targetId) || students[0] || null
      : null;

  const renderPage = () => {
    if (session.role === 'student') {
      return (
        <StudentPortalView
          page={page}
          student={activeStudent}
          attendance={attendance}
          marks={marks}
          fees={fees}
        />
      );
    }

    switch (page) {
      case 'dash':
      case 'tdash':
        return (
          <PrincipalDashboard
            session={session}
            principalConfig={principalConfig}
            classes={classes}
            supervisors={supervisors}
            teachers={teachers}
            students={students}
            attendance={attendance}
            fees={fees}
            onNavigate={setPage}
            onSessionUpdate={setSession}
            onPrincipalConfigUpdate={setPrincipalConfig}
            onNotify={notify}
          />
        );
      case 'classes':
        return <ClassesView classes={classes} onNotify={notify} />;
      case 'subjects':
        return <SubjectsView divisions={divisions} subjects={subjects} onNotify={notify} />;
      case 'supervisors':
        return session.role === 'principal' ? (
          <SupervisorsView
            supervisors={supervisors}
            principalUsername={principalConfig?.username || PRINCIPAL_USERNAME}
            actorUid={session.uid}
            onNotify={notify}
          />
        ) : null;
      case 'teachers':
        return (
          <TeachersView
            teachers={teachers}
            divisions={divisions}
            onNotify={notify}
          />
        );
      case 'users':
        return session.role === 'principal' ? (
          <RegisteredUsersView
            users={registeredUsers}
            currentUid={session.uid}
            onNavigate={(target) => setPage(target)}
            onNotify={notify}
          />
        ) : null;
      case 'allstu':
      case 'tstu':
        return (
          <StudentsView
            session={session}
            classes={classes}
            students={students}
            divisions={divisions}
            attendance={attendance}
            marks={marks}
            fees={fees}
            onNotify={notify}
          />
        );
      case 'feeSetup':
        return session.role === 'principal' ? (
          <FeeSetupView
            divisions={divisions}
            feeStructures={feeStructures}
            onNotify={notify}
          />
        ) : null;
      case 'feesReport':
      case 'tfees':
        return session.role === 'supervisor' ? null : (
          <FeesManagementView
            session={session}
            students={students}
            feeStructures={feeStructures}
            fees={fees}
            onNotify={notify}
          />
        );
      case 'marksReport':
      case 'tmarks':
        return (
          <MarksView
            session={session}
            students={students}
            subjects={subjects}
            marks={marks}
            onNotify={notify}
          />
        );
      case 'attMark':
      case 'tattend':
        return (
          <AttendanceLiveView
            session={session}
            students={students}
            divisions={divisions}
            attendance={attendance}
            onNotify={notify}
          />
        );
      case 'attAnalytics':
      case 'tattview':
        return (
          <AttendanceAnalyticsView
            session={session}
            students={students}
            divisions={divisions}
            attendance={attendance}
          />
        );
      default:
        return (
          <PrincipalDashboard
            session={session}
            principalConfig={principalConfig}
            classes={classes}
            supervisors={supervisors}
            teachers={teachers}
            students={students}
            attendance={attendance}
            fees={fees}
            onNavigate={setPage}
            onSessionUpdate={setSession}
            onPrincipalConfigUpdate={setPrincipalConfig}
            onNotify={notify}
          />
        );
    }
  };

  return (
    <>
      <AppShell
        session={session}
        currentPage={page}
        onNavigate={setPage}
        onLogout={handleLogout}
        pageTitle={PAGE_TITLES[page] || 'Portal'}
      >
        {renderPage()}
      </AppShell>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SchoolApp />
    </ErrorBoundary>
  );
}

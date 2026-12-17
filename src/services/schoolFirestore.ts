import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  AttendanceRecord,
  ExamType,
  FeeEntry,
  FeeStructure,
  PortalAccount,
  PortalWindow,
  PrincipalConfig,
  Role,
  SchoolClass,
  Student,
  Subject,
  Supervisor,
  Teacher,
  UserSession,
} from '../types';
import { OperationType, handleFirestoreError } from '../utils/firestoreErrors';
import {
  DEFAULT_PRINCIPAL_PASSCODE,
  PRINCIPAL_ACCOUNT_KEY,
  PRINCIPAL_USERNAME,
  SESSION_STORAGE_KEY,
  genStudentUsername,
  getOrCreateDeviceId,
  makeId,
  normalizeStaffUsername,
  sha256Hex,
  studentAccountKey,
  supervisorAccountKey,
  teacherAccountKey,
} from '../utils/schoolHelpers';

export function readLocalSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserSession;
    if (!parsed || !parsed.uid || !parsed.role || !parsed.targetId || !parsed.accountKey) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLocalSession(session: UserSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export async function ensurePrincipalConfig(): Promise<PrincipalConfig> {
  const ref = doc(db, 'portalConfig', 'principal');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as PrincipalConfig;
    }
    const defaultHash = await sha256Hex(DEFAULT_PRINCIPAL_PASSCODE);
    const initial: PrincipalConfig = {
      id: 'principal',
      username: PRINCIPAL_USERNAME,
      displayName: 'Principal',
      passwordHash: defaultHash,
    };
    await setDoc(ref, {
      ...initial,
      updatedAt: serverTimestamp(),
    });
    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portalConfig/principal');
  }
}

export async function verifyStoredSession(session: UserSession): Promise<UserSession | null> {
  try {
    const userSnap = await getDoc(doc(db, 'users', session.uid));
    if (userSnap.exists()) {
      const userDoc = userSnap.data() as UserSession;
      if (!userDoc.active) {
        return null;
      }
    }

    if (session.role === 'principal') {
      const cfg = await ensurePrincipalConfig();
      if (cfg.passwordHash !== session.sessionProof) {
        return null;
      }
      const synced: UserSession = {
        ...session,
        displayName: cfg.displayName,
        active: true,
      };
      writeLocalSession(synced);
      return synced;
    }

    const acctSnap = await getDoc(doc(db, 'portalAccounts', session.accountKey));
    if (!acctSnap.exists()) return null;
    const acct = acctSnap.data() as PortalAccount;
    if (!acct.active || acct.role !== session.role || acct.secretHash !== session.sessionProof) {
      return null;
    }
    const synced: UserSession = {
      ...session,
      displayName: acct.displayName,
      assignedClass: acct.assignedClass || '',
      active: true,
    };
    writeLocalSession(synced);
    return synced;
  } catch {
    return null;
  }
}

export async function authenticatePortalSession(params: {
  portalWindow: PortalWindow;
  usernameInput: string;
  passwordInput: string;
}): Promise<UserSession> {
  const { portalWindow, usernameInput, passwordInput } = params;
  const rawUser = usernameInput.trim();

  if (!rawUser) {
    throw new Error(
      portalWindow === 'student'
        ? 'Enter your Student Username or GR No.'
        : 'Enter your username.',
    );
  }

  const principalCfg = await ensurePrincipalConfig();
  const deviceId = getOrCreateDeviceId();

  let role: Role;
  let accountKey: string;
  let targetId: string;
  let assignedClass = '';
  let displayName = '';
  let sessionProof = '';
  let loginIdentifier = rawUser;

  if (portalWindow === 'leadership') {
    if (rawUser.toLowerCase() === principalCfg.username.trim().toLowerCase()) {
      if (!passwordInput) {
        throw new Error('Enter the Principal password.');
      }
      const passHash = await sha256Hex(passwordInput);
      if (passHash !== principalCfg.passwordHash) {
        throw new Error('Incorrect Principal password.');
      }
      role = 'principal';
      accountKey = PRINCIPAL_ACCOUNT_KEY;
      targetId = 'principal_sda';
      assignedClass = '';
      displayName = principalCfg.displayName || 'Principal';
      sessionProof = passHash;
      loginIdentifier = principalCfg.username;
    } else {
      if (!passwordInput) {
        throw new Error('Enter your Supervisor password.');
      }
      const norm = normalizeStaffUsername(rawUser);
      if (norm.length < 2) {
        throw new Error('Enter a valid Supervisor username.');
      }
      accountKey = supervisorAccountKey(norm);
      const acctSnap = await getDoc(doc(db, 'portalAccounts', accountKey));
      if (!acctSnap.exists()) {
        throw new Error('Username not found. Ask Principal to create your Supervisor account.');
      }
      const acct = acctSnap.data() as PortalAccount;
      if (!acct.active || acct.role !== 'supervisor') {
        throw new Error('Supervisor account is inactive or disabled.');
      }
      const passHash = await sha256Hex(passwordInput);
      if (passHash !== acct.secretHash) {
        throw new Error('Incorrect Supervisor password.');
      }
      role = 'supervisor';
      targetId = acct.targetId;
      assignedClass = acct.assignedClass || '';
      displayName = acct.displayName;
      sessionProof = passHash;
      loginIdentifier = norm;
    }
  } else if (portalWindow === 'teacher') {
    if (rawUser.toLowerCase() === principalCfg.username.trim().toLowerCase()) {
      throw new Error(
        'Principal & Supervisor accounts sign in from the Principal / Supervisor window.',
      );
    }
    if (!passwordInput) {
      throw new Error('Enter your Teacher password.');
    }
    const norm = normalizeStaffUsername(rawUser);
    if (norm.length < 2) {
      throw new Error('Enter a valid Teacher username.');
    }
    accountKey = teacherAccountKey(norm);
    const acctSnap = await getDoc(doc(db, 'portalAccounts', accountKey));
    if (!acctSnap.exists()) {
      throw new Error('Teacher username not found in the Teacher window.');
    }
    const acct = acctSnap.data() as PortalAccount;
    if (!acct.active || acct.role !== 'teacher') {
      throw new Error('Teacher account is inactive or disabled.');
    }
    const passHash = await sha256Hex(passwordInput);
    if (passHash !== acct.secretHash) {
      throw new Error('Incorrect Teacher password.');
    }
    role = 'teacher';
    targetId = acct.targetId;
    assignedClass = acct.assignedClass || '';
    displayName = acct.displayName;
    sessionProof = passHash;
    loginIdentifier = norm;
  } else {
    const stuUsername = genStudentUsername(rawUser);
    if (!stuUsername || stuUsername.length < 2) {
      throw new Error('Enter a valid Student Username or GR No.');
    }
    accountKey = studentAccountKey(stuUsername);
    const acctSnap = await getDoc(doc(db, 'portalAccounts', accountKey));
    if (!acctSnap.exists()) {
      throw new Error(`No student found for username "${stuUsername}".`);
    }
    const acct = acctSnap.data() as PortalAccount;
    if (!acct.active || acct.role !== 'student') {
      throw new Error('Student portal access is currently inactive.');
    }
    role = 'student';
    targetId = acct.targetId;
    assignedClass = acct.assignedClass || '';
    displayName = acct.displayName;
    sessionProof = acct.secretHash;
    loginIdentifier = stuUsername;
  }

  const userRef = doc(db, 'users', deviceId);
  const existingUserSnap = await getDoc(userRef);
  const payload: UserSession = {
    uid: deviceId,
    email: loginIdentifier.slice(0, 160),
    displayName: displayName.slice(0, 100),
    role,
    targetId,
    assignedClass,
    accountKey,
    sessionProof,
    active: true,
  };

  try {
    if (existingUserSnap.exists()) {
      await updateDoc(userRef, {
        email: payload.email,
        displayName: payload.displayName,
        role: payload.role,
        targetId: payload.targetId,
        assignedClass: payload.assignedClass,
        accountKey: payload.accountKey,
        sessionProof: payload.sessionProof,
        active: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${deviceId}`);
  }

  writeLocalSession(payload);
  return payload;
}

export async function updatePrincipalCredentials(params: {
  username: string;
  displayName: string;
  newPassword: string;
  currentConfig: PrincipalConfig;
  currentSession: UserSession;
}): Promise<{ config: PrincipalConfig; session: UserSession }> {
  const cleanUser = params.username.trim().slice(0, 60);
  const cleanDisplay = params.displayName.trim().slice(0, 100);
  if (cleanUser.length < 2) {
    throw new Error('Principal username must be at least 2 characters.');
  }
  if (!cleanDisplay) {
    throw new Error('Display name is required.');
  }
  let nextHash = params.currentConfig.passwordHash;
  if (params.newPassword.trim()) {
    if (params.newPassword.trim().length < 3) {
      throw new Error('New password must be at least 3 characters.');
    }
    nextHash = await sha256Hex(params.newPassword.trim());
  }

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'portalConfig', 'principal'),
      {
        id: 'principal',
        username: cleanUser,
        displayName: cleanDisplay,
        passwordHash: nextHash,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    const userRef = doc(db, 'users', params.currentSession.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      batch.update(userRef, {
        displayName: cleanDisplay,
        sessionProof: nextHash,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const nextConfig: PrincipalConfig = {
      id: 'principal',
      username: cleanUser,
      displayName: cleanDisplay,
      passwordHash: nextHash,
    };
    const nextSession: UserSession = {
      ...params.currentSession,
      email: cleanUser,
      displayName: cleanDisplay,
      sessionProof: nextHash,
    };
    writeLocalSession(nextSession);
    return { config: nextConfig, session: nextSession };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'portalConfig/principal');
  }
}

export async function addSchoolClass(name: string): Promise<void> {
  const id = makeId('cls');
  try {
    await setDoc(doc(db, 'classes', id), {
      id,
      name: name.trim().slice(0, 20),
      divs: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classes/${id}`);
  }
}

export async function deleteSchoolClass(classId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classes', classId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${classId}`);
  }
}

export async function updateClassDivisions(classId: string, divs: string[]): Promise<void> {
  try {
    await updateDoc(doc(db, 'classes', classId), {
      divs: divs.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `classes/${classId}`);
  }
}

export async function saveSupervisorAccount(params: {
  existing: Supervisor | null;
  name: string;
  username: string;
  password: string;
  active: boolean;
  actorUid: string;
}): Promise<void> {
  const normUser = normalizeStaffUsername(params.username);
  const id = params.existing ? params.existing.id : makeId('sup');
  const newKey = supervisorAccountKey(normUser);
  const oldKey = params.existing ? supervisorAccountKey(params.existing.username) : null;
  const batch = writeBatch(db);

  try {
    if (params.existing) {
      batch.update(doc(db, 'supervisors', id), {
        name: params.name.trim().slice(0, 100),
        username: normUser,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
      if (oldKey && oldKey !== newKey) {
        batch.delete(doc(db, 'portalAccounts', oldKey));
      }
      if (!oldKey || oldKey !== newKey) {
        if (!params.password) {
          throw new Error('Password is required when changing supervisor username.');
        }
        const secretHash = await sha256Hex(params.password);
        batch.set(doc(db, 'portalAccounts', newKey), {
          accountKey: newKey,
          role: 'supervisor',
          targetId: id,
          assignedClass: '',
          displayName: params.name.trim().slice(0, 100),
          secretHash,
          active: params.active,
          updatedAt: serverTimestamp(),
        });
      } else {
        const acctUpdates: Record<string, unknown> = {
          displayName: params.name.trim().slice(0, 100),
          active: params.active,
          updatedAt: serverTimestamp(),
        };
        if (params.password) {
          acctUpdates.secretHash = await sha256Hex(params.password);
        }
        batch.update(doc(db, 'portalAccounts', newKey), acctUpdates);
      }
    } else {
      const secretHash = await sha256Hex(params.password);
      batch.set(doc(db, 'supervisors', id), {
        id,
        name: params.name.trim().slice(0, 100),
        username: normUser,
        active: params.active,
        createdBy: params.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'portalAccounts', newKey), {
        accountKey: newKey,
        role: 'supervisor',
        targetId: id,
        assignedClass: '',
        displayName: params.name.trim().slice(0, 100),
        secretHash,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `supervisors/${id}`);
  }
}

export async function deleteSupervisorAccount(supervisor: Supervisor): Promise<void> {
  const key = supervisorAccountKey(supervisor.username);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'supervisors', supervisor.id));
  batch.delete(doc(db, 'portalAccounts', key));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `supervisors/${supervisor.id}`);
  }
}

export async function saveTeacherAccount(params: {
  existing: Teacher | null;
  name: string;
  username: string;
  password: string;
  assignedClass: string;
  active: boolean;
}): Promise<void> {
  const normUser = normalizeStaffUsername(params.username);
  const id = params.existing ? params.existing.id : makeId('tea');
  const newKey = teacherAccountKey(normUser);
  const oldKey = params.existing ? teacherAccountKey(params.existing.username) : null;
  const batch = writeBatch(db);

  try {
    if (params.existing) {
      batch.update(doc(db, 'teachers', id), {
        name: params.name.trim().slice(0, 100),
        username: normUser,
        assignedClass: params.assignedClass,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
      if (oldKey && oldKey !== newKey) {
        batch.delete(doc(db, 'portalAccounts', oldKey));
      }
      if (!oldKey || oldKey !== newKey) {
        if (!params.password) {
          throw new Error('Password is required when changing teacher username.');
        }
        const secretHash = await sha256Hex(params.password);
        batch.set(doc(db, 'portalAccounts', newKey), {
          accountKey: newKey,
          role: 'teacher',
          targetId: id,
          assignedClass: params.assignedClass,
          displayName: params.name.trim().slice(0, 100),
          secretHash,
          active: params.active,
          updatedAt: serverTimestamp(),
        });
      } else {
        const acctUpdates: Record<string, unknown> = {
          assignedClass: params.assignedClass,
          displayName: params.name.trim().slice(0, 100),
          active: params.active,
          updatedAt: serverTimestamp(),
        };
        if (params.password) {
          acctUpdates.secretHash = await sha256Hex(params.password);
        }
        batch.update(doc(db, 'portalAccounts', newKey), acctUpdates);
      }
    } else {
      const secretHash = await sha256Hex(params.password);
      batch.set(doc(db, 'teachers', id), {
        id,
        name: params.name.trim().slice(0, 100),
        username: normUser,
        assignedClass: params.assignedClass,
        active: params.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'portalAccounts', newKey), {
        accountKey: newKey,
        role: 'teacher',
        targetId: id,
        assignedClass: params.assignedClass,
        displayName: params.name.trim().slice(0, 100),
        secretHash,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teachers/${id}`);
  }
}

export async function deleteTeacherAccount(teacher: Teacher): Promise<void> {
  const key = teacherAccountKey(teacher.username);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'teachers', teacher.id));
  batch.delete(doc(db, 'portalAccounts', key));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teachers/${teacher.id}`);
  }
}

export async function saveStudentRecord(params: {
  existing: Student | null;
  grNo: string;
  uidNo: string;
  penNo: string;
  name: string;
  cls: string;
  div: string;
  dob: string;
  admNo: string;
  fatherName: string;
  motherName: string;
  mobile: string;
  mobile2: string;
  address: string;
  photo: string;
  addedById: string;
}): Promise<string> {
  const generatedUsername = genStudentUsername(params.grNo);
  const id = params.existing ? params.existing.id : makeId('stu');
  const classDiv = `${params.cls}${params.div}`;
  const newKey = studentAccountKey(generatedUsername);
  const oldKey = params.existing ? studentAccountKey(params.existing.username) : null;
  const secretHash = await sha256Hex(generatedUsername);
  const batch = writeBatch(db);

  const studentPayload = {
    grNo: params.grNo.trim().slice(0, 40),
    username: generatedUsername.slice(0, 60),
    uidNo: params.uidNo.trim().slice(0, 40),
    penNo: params.penNo.trim().slice(0, 40),
    name: params.name.trim().slice(0, 100),
    cls: params.cls.trim().slice(0, 16),
    div: params.div.trim().toUpperCase().slice(0, 6),
    classDiv: classDiv.slice(0, 20),
    dob: params.dob.trim().slice(0, 20),
    admNo: params.admNo.trim().slice(0, 40),
    fatherName: params.fatherName.trim().slice(0, 100),
    motherName: params.motherName.trim().slice(0, 100),
    mobile: params.mobile.trim().slice(0, 20),
    mobile2: params.mobile2.trim().slice(0, 20),
    address: params.address.trim().slice(0, 240),
    photo: params.photo.slice(0, 45000),
  };

  try {
    if (params.existing) {
      batch.update(doc(db, 'students', id), {
        ...studentPayload,
        updatedAt: serverTimestamp(),
      });
      if (oldKey && oldKey !== newKey) {
        batch.delete(doc(db, 'portalAccounts', oldKey));
        batch.set(doc(db, 'portalAccounts', newKey), {
          accountKey: newKey,
          role: 'student',
          targetId: id,
          assignedClass: classDiv,
          displayName: studentPayload.name,
          secretHash,
          active: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(
          doc(db, 'portalAccounts', newKey),
          {
            accountKey: newKey,
            role: 'student',
            targetId: id,
            assignedClass: classDiv,
            displayName: studentPayload.name,
            secretHash,
            active: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
    } else {
      batch.set(doc(db, 'students', id), {
        id,
        ...studentPayload,
        addedBy: params.addedById,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'portalAccounts', newKey), {
        accountKey: newKey,
        role: 'student',
        targetId: id,
        assignedClass: classDiv,
        displayName: studentPayload.name,
        secretHash,
        active: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return generatedUsername;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${id}`);
  }
}

export async function deleteStudentCascade(params: {
  student: Student;
  attendanceIds: string[];
  markIds: string[];
  feeIds: string[];
  includeFees: boolean;
}): Promise<void> {
  const { student, attendanceIds, markIds, feeIds, includeFees } = params;
  const key = studentAccountKey(student.username);
  const refs = [
    doc(db, 'students', student.id),
    doc(db, 'portalAccounts', key),
    ...attendanceIds.map((aid) => doc(db, 'attendance', aid)),
    ...markIds.map((mid) => doc(db, 'marks', mid)),
    ...(includeFees ? feeIds.map((fid) => doc(db, 'fees', fid)) : []),
  ];

  try {
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${student.id}`);
  }
}

export async function addSubjectItem(cls: string, name: string): Promise<void> {
  const id = makeId('sub');
  try {
    await setDoc(doc(db, 'subjects', id), {
      id,
      cls: cls.slice(0, 20),
      name: name.trim().slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `subjects/${id}`);
  }
}

export async function deleteSubjectItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'subjects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `subjects/${id}`);
  }
}

export async function setLiveAttendance(params: {
  student: Student;
  date: string;
  ok: boolean;
  existingRecord: AttendanceRecord | undefined;
  markedBy: string;
  markedByName: string;
}): Promise<void> {
  const { student, date, ok, existingRecord, markedBy, markedByName } = params;
  const attId = `${student.id}_${date}`;
  try {
    if (existingRecord) {
      await updateDoc(doc(db, 'attendance', attId), {
        studentName: student.name.slice(0, 100),
        classDiv: student.classDiv.slice(0, 20),
        ok,
        markedBy: markedBy.slice(0, 128),
        markedByName: markedByName.slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'attendance', attId), {
        id: attId,
        sid: student.id,
        studentName: student.name.slice(0, 100),
        classDiv: student.classDiv.slice(0, 20),
        date,
        ok,
        markedBy: markedBy.slice(0, 128),
        markedByName: markedByName.slice(0, 100),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `attendance/${attId}`);
  }
}

export async function clearLiveAttendance(attId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'attendance', attId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `attendance/${attId}`);
  }
}

export async function batchMarkClassAttendance(params: {
  students: Student[];
  date: string;
  ok: boolean;
  existingByStudentId: Record<string, AttendanceRecord>;
  markedBy: string;
  markedByName: string;
}): Promise<void> {
  const { students, date, ok, existingByStudentId, markedBy, markedByName } = params;
  if (!students.length) return;
  try {
    for (let i = 0; i < students.length; i += 400) {
      const batch = writeBatch(db);
      students.slice(i, i + 400).forEach((s) => {
        const attId = `${s.id}_${date}`;
        const existing = existingByStudentId[s.id];
        if (existing) {
          batch.update(doc(db, 'attendance', attId), {
            studentName: s.name.slice(0, 100),
            classDiv: s.classDiv.slice(0, 20),
            ok,
            markedBy: markedBy.slice(0, 128),
            markedByName: markedByName.slice(0, 100),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(doc(db, 'attendance', attId), {
            id: attId,
            sid: s.id,
            studentName: s.name.slice(0, 100),
            classDiv: s.classDiv.slice(0, 20),
            date,
            ok,
            markedBy: markedBy.slice(0, 128),
            markedByName: markedByName.slice(0, 100),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance');
  }
}

export async function addMarkEntry(params: {
  student: Student;
  type: ExamType;
  subject: string;
  obtained: number;
  total: number;
  remarks: string;
  date: string;
  addedBy: string;
}): Promise<void> {
  const id = makeId('mrk');
  try {
    await setDoc(doc(db, 'marks', id), {
      id,
      sid: params.student.id,
      classDiv: params.student.classDiv,
      type: params.type,
      subject: params.subject.trim().slice(0, 80),
      obtained: params.obtained,
      total: params.total,
      remarks: params.remarks.trim().slice(0, 200),
      date: params.date,
      addedBy: params.addedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `marks/${id}`);
  }
}

export async function deleteMarkEntry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'marks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `marks/${id}`);
  }
}

export async function saveFeeStructureItem(params: {
  existing: FeeStructure | null;
  cls: string;
  label: string;
  amount: number;
}): Promise<void> {
  const id = params.existing ? params.existing.id : makeId('fs');
  try {
    if (params.existing) {
      await updateDoc(doc(db, 'feeStructures', id), {
        cls: params.cls.slice(0, 20),
        label: params.label.trim().slice(0, 100),
        amount: params.amount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'feeStructures', id), {
        id,
        cls: params.cls.slice(0, 20),
        label: params.label.trim().slice(0, 100),
        amount: params.amount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `feeStructures/${id}`);
  }
}

export async function deleteFeeStructureItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'feeStructures', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `feeStructures/${id}`);
  }
}

export async function addFeeEntryItem(params: {
  student: Student;
  label: string;
  amount: number;
  period: string;
  paid: boolean;
  note: string;
  date: string;
  addedBy: string;
}): Promise<void> {
  const id = makeId('fee');
  try {
    await setDoc(doc(db, 'fees', id), {
      id,
      sid: params.student.id,
      classDiv: params.student.classDiv,
      label: params.label.trim().slice(0, 100),
      amount: params.amount,
      period: params.period.trim().slice(0, 60),
      paid: params.paid,
      note: params.note.trim().slice(0, 200),
      date: params.date,
      addedBy: params.addedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `fees/${id}`);
  }
}

export async function markFeePaidStatus(id: string, paid: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'fees', id), {
      paid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `fees/${id}`);
  }
}

export async function markAllStudentFeesPaid(feeIds: string[]): Promise<void> {
  if (!feeIds.length) return;
  try {
    const batch = writeBatch(db);
    feeIds.forEach((fid) => {
      batch.update(doc(db, 'fees', fid), {
        paid: true,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'fees');
  }
}

export async function deleteFeeEntryItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'fees', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `fees/${id}`);
  }
}

export async function toggleRegisteredUserActive(user: UserSession): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      active: !user.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function removeRegisteredUser(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export function getUsersCollectionRef() {
  return collection(db, 'users');
}

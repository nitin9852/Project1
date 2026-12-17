export type Role = 'principal' | 'supervisor' | 'teacher' | 'student';
export type PortalWindow = 'leadership' | 'teacher' | 'student';
export type ExamType = 'CT' | 'UT' | 'HY' | 'FY' | 'PT';

export interface UserSession {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  targetId: string;
  assignedClass: string;
  accountKey: string;
  sessionProof: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrincipalConfig {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  updatedAt?: unknown;
}

export interface PortalAccount {
  accountKey: string;
  role: Role;
  targetId: string;
  assignedClass: string;
  displayName: string;
  secretHash: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface SchoolClass {
  id: string;
  name: string;
  divs: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Supervisor {
  id: string;
  name: string;
  username: string;
  active: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Teacher {
  id: string;
  name: string;
  username: string;
  assignedClass: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  grNo: string;
  username: string;
  uidNo: string;
  penNo: string;
  name: string;
  cls: string;
  div: string;
  classDiv: string;
  dob: string;
  admNo: string;
  fatherName: string;
  motherName: string;
  mobile: string;
  mobile2: string;
  address: string;
  photo: string;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subject {
  id: string;
  cls: string;
  name: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  sid: string;
  studentName: string;
  classDiv: string;
  date: string;
  ok: boolean;
  markedBy: string;
  markedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarkRecord {
  id: string;
  sid: string;
  classDiv: string;
  type: ExamType;
  subject: string;
  obtained: number;
  total: number;
  remarks: string;
  date: string;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeeStructure {
  id: string;
  cls: string;
  label: string;
  amount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeeEntry {
  id: string;
  sid: string;
  classDiv: string;
  label: string;
  amount: number;
  period: string;
  paid: boolean;
  note: string;
  date: string;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type AppPage =
  | 'dash'
  | 'classes'
  | 'supervisors'
  | 'teachers'
  | 'allstu'
  | 'subjects'
  | 'feeSetup'
  | 'feesReport'
  | 'marksReport'
  | 'attMark'
  | 'attAnalytics'
  | 'users'
  | 'tdash'
  | 'tstu'
  | 'tfees'
  | 'tmarks'
  | 'tattend'
  | 'tattview'
  | 'sprof'
  | 'sfees'
  | 'smarks'
  | 'satt';

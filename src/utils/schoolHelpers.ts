import { ExamType } from '../types';

export const LOGO_PATH = '/assets/aistudio/logo_dbe6d4bf.png';
export const SCHOOL_NAME = 'SDA School Portal';
export const SCHOOL_SUBTITLE = 'Seventh-day Adventist School Management';
export const PRINCIPAL_USERNAME = 'principal';
export const PRINCIPAL_ACCOUNT_KEY = 'principal_account';
export const DEFAULT_PRINCIPAL_PASSCODE = '123';
export const SESSION_STORAGE_KEY = 'sda_portal_session_v1';
export const DEVICE_ID_STORAGE_KEY = 'sda_portal_device_id';

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const created = makeId('dev');
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return makeId('dev');
  }
}

export function makeId(prefix = ''): string {
  const raw = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return prefix ? `${prefix}_${raw}` : raw;
}

export function sanitizeIdSegment(val: string): string {
  return val.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function normalizeStaffUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_.-]/g, '');
}

export function genStudentUsername(grNo: string): string {
  const cleaned = grNo.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('GR') ? cleaned : `GR${cleaned}`;
}

export function studentAccountKey(studentUsername: string): string {
  return `student_${sanitizeIdSegment(studentUsername.toUpperCase())}`;
}

export function teacherAccountKey(username: string): string {
  return `teacher_${sanitizeIdSegment(normalizeStaffUsername(username))}`;
}

export function supervisorAccountKey(username: string): string {
  return `supervisor_${sanitizeIdSegment(normalizeStaffUsername(username))}`;
}

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fmtDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtDob(dob: string): string {
  if (!dob) return '—';
  return new Date(`${dob}T12:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function calcAge(dob: string): string {
  if (!dob) return '';
  const t = new Date();
  const d = new Date(`${dob}T12:00:00`);
  let age = t.getFullYear() - d.getFullYear();
  if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) {
    age -= 1;
  }
  return `${age} yrs`;
}

export function isBirthdayToday(dob: string): boolean {
  if (!dob) return false;
  const t = new Date();
  const d = new Date(`${dob}T12:00:00`);
  return d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
}

export function calcPct(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function calcGrade(p: number): string {
  if (p >= 90) return 'A+';
  if (p >= 80) return 'A';
  if (p >= 70) return 'B+';
  if (p >= 60) return 'B';
  if (p >= 50) return 'C';
  if (p >= 40) return 'D';
  return 'F';
}

export function examLabel(type: ExamType | string): string {
  const map: Record<string, string> = {
    CT: 'Class Test',
    UT: 'Unit Test',
    HY: 'Half Yearly',
    FY: 'Final Year',
    PT: 'Practical',
  };
  return map[type] || type;
}

export function monthFullName(m: number): string {
  return [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ][m - 1] || '';
}

export function splitClassDiv(cd: string): { cls: string; div: string } | null {
  const trimmed = cd.trim();
  if (!trimmed) return null;
  const numericMatch = trimmed.match(/^([0-9]+)-?([A-Za-z0-9]+)$/);
  if (numericMatch) {
    return { cls: numericMatch[1], div: numericMatch[2].toUpperCase() };
  }
  const match = trimmed.match(/^(.+?)-?([A-Za-z]{1,4})$/);
  if (match && match[1].trim()) {
    return { cls: match[1].trim(), div: match[2].toUpperCase() };
  }
  return { cls: trimmed, div: 'A' };
}

export function compressStudentPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 140;
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxSize) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          }
        } else if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  });
}

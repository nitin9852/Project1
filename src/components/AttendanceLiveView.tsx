import React, { useMemo, useState } from 'react';
import { Calendar, Check, CheckCheck, Search, X, XCircle } from 'lucide-react';
import { AttendanceRecord, Student, UserSession } from '../types';
import {
  batchMarkClassAttendance,
  clearLiveAttendance,
  setLiveAttendance,
} from '../services/schoolFirestore';
import { isBirthdayToday, todayIso } from '../utils/schoolHelpers';
import { Avatar, EmptyState } from './UiPrimitives';

export const AttendanceLiveView: React.FC<{
  session: UserSession;
  students: Student[];
  divisions: string[];
  attendance: AttendanceRecord[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ session, students, divisions, attendance, onNotify }) => {
  const isTeacher = session.role === 'teacher';
  const today = todayIso();

  const availableDivisions = useMemo(() => {
    if (isTeacher) {
      if (session.assignedClass) return [session.assignedClass];
      return Array.from(new Set(students.map((s) => s.classDiv))).sort();
    }
    return divisions.length
      ? divisions
      : Array.from(new Set(students.map((s) => s.classDiv))).sort();
  }, [isTeacher, session.assignedClass, divisions, students]);

  const [selectedDiv, setSelectedDiv] = useState(availableDivisions[0] || '');
  const [date, setDate] = useState(today);
  const [searchQ, setSearchQ] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);

  const activeDiv =
    selectedDiv && availableDivisions.includes(selectedDiv)
      ? selectedDiv
      : availableDivisions[0] || '';

  const classStudents = useMemo(() => {
    const base = isTeacher
      ? students.filter((s) =>
          session.assignedClass
            ? s.classDiv === session.assignedClass
            : s.addedBy === session.targetId,
        )
      : students.filter((s) => !activeDiv || s.classDiv === activeDiv);

    const q = searchQ.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.grNo.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q),
    );
  }, [students, isTeacher, session.assignedClass, session.targetId, activeDiv, searchQ]);

  const recordMap = useMemo(() => {
    const map: Record<string, AttendanceRecord> = {};
    attendance.forEach((a) => {
      if (a.date === date) {
        map[a.sid] = a;
      }
    });
    return map;
  }, [attendance, date]);

  const presentCount = classStudents.filter((s) => recordMap[s.id]?.ok === true).length;
  const absentCount = classStudents.filter((s) => recordMap[s.id]?.ok === false).length;
  const unmarkedCount = Math.max(0, classStudents.length - presentCount - absentCount);

  const handleToggle = async (student: Student, targetOk: boolean) => {
    const existing = recordMap[student.id];
    setBusyId(student.id);
    try {
      if (existing && existing.ok === targetOk) {
        await clearLiveAttendance(existing.id);
        onNotify(`Cleared attendance for ${student.name}.`, 'info');
      } else {
        await setLiveAttendance({
          student,
          date,
          ok: targetOk,
          existingRecord: existing,
          markedBy: session.targetId,
          markedByName: session.displayName,
        });
        onNotify(
          `${student.name} marked ${targetOk ? 'Present' : 'Absent'} — synced live.`,
          'success',
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update attendance.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleBatch = async (ok: boolean) => {
    if (!classStudents.length) return;
    setBatchBusy(true);
    try {
      await batchMarkClassAttendance({
        students: classStudents,
        date,
        ok,
        existingByStudentId: recordMap,
        markedBy: session.targetId,
        markedByName: session.displayName,
      });
      onNotify(
        `Marked ${classStudents.length} students ${ok ? 'Present' : 'Absent'} — synced live.`,
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed batch attendance.', 'error');
    } finally {
      setBatchBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Live Attendance Marking</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Every Present / Absent click updates Firestore immediately so Principal, Supervisor & Parent portals see changes in milliseconds.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 shrink-0">
          <Calendar className="w-4 h-4 text-blue-800" />
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className="text-xs font-bold text-slate-900 outline-none bg-transparent cursor-pointer"
          />
        </div>
      </div>

      {!isTeacher && availableDivisions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {availableDivisions.map((div) => (
            <button
              key={div}
              type="button"
              onClick={() => setSelectedDiv(div)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                activeDiv === div
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Class {div}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
          <span className="text-emerald-700">Present: {presentCount}</span>
          <span className="text-red-700">Absent: {absentCount}</span>
          <span className="text-slate-500">Unmarked: {unmarkedCount}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Filter student..."
              className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-800"
            />
          </div>
          <button
            type="button"
            disabled={batchBusy || !classStudents.length}
            onClick={() => void handleBatch(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            All Present
          </button>
          <button
            type="button"
            disabled={batchBusy || !classStudents.length}
            onClick={() => void handleBatch(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            All Absent
          </button>
        </div>
      </div>

      {!classStudents.length ? (
        <EmptyState
          title="No students in this class"
          description="Enroll students into this class division to start marking live attendance."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {classStudents.map((s) => {
            const rec = recordMap[s.id];
            const isPresent = rec?.ok === true;
            const isAbsent = rec?.ok === false;
            const isBusy = busyId === s.id;
            return (
              <div
                key={s.id}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={s.name} photo={s.photo} size={36} />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {s.name}
                      {isBirthdayToday(s.dob) ? ' 🎂' : ''}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      {s.username} · GR: {s.grNo} · Class {s.classDiv}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy || batchBusy}
                    onClick={() => void handleToggle(s, true)}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      isPresent
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-emerald-800 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Present
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || batchBusy}
                    onClick={() => void handleToggle(s, false)}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      isAbsent
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-white text-red-700 border-slate-200 hover:bg-red-50'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                    Absent
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

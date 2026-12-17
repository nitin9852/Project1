import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { AttendanceRecord, Student, UserSession } from '../types';
import { calcPct, monthFullName, todayIso } from '../utils/schoolHelpers';
import { Avatar, EmptyState } from './UiPrimitives';

export const AttendanceAnalyticsView: React.FC<{
  session: UserSession;
  students: Student[];
  divisions: string[];
  attendance: AttendanceRecord[];
}> = ({ session, students, divisions, attendance }) => {
  const isTeacher = session.role === 'teacher';
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [classFilter, setClassFilter] = useState('');
  const [searchQ, setSearchQ] = useState('');

  const scopedStudents = useMemo(() => {
    if (!isTeacher) return students;
    return students.filter((s) =>
      session.assignedClass ? s.classDiv === session.assignedClass : s.addedBy === session.targetId,
    );
  }, [students, isTeacher, session.assignedClass, session.targetId]);

  const scopedIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const scopedAttendance = useMemo(
    () => attendance.filter((a) => scopedIds.has(a.sid)),
    [attendance, scopedIds],
  );

  const today = todayIso();
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

  const todayRecs = useMemo(
    () => scopedAttendance.filter((a) => a.date === today),
    [scopedAttendance, today],
  );
  const todayPresent = todayRecs.filter((a) => a.ok).length;
  const todayAbsent = todayRecs.filter((a) => !a.ok).length;
  const todayRate = calcPct(todayPresent, todayRecs.length);

  const monthRecs = useMemo(
    () => scopedAttendance.filter((a) => a.date.startsWith(monthPrefix)),
    [scopedAttendance, monthPrefix],
  );
  const monthPresent = monthRecs.filter((a) => a.ok).length;
  const monthRate = calcPct(monthPresent, monthRecs.length);

  const trendDays = useMemo(() => {
    const days: { date: string; label: string; present: number; absent: number }[] = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      const recs = scopedAttendance.filter((a) => a.date === iso);
      const p = recs.filter((a) => a.ok).length;
      const ab = recs.length - p;
      days.push({
        date: iso,
        label: iso.slice(8),
        present: p,
        absent: ab,
      });
    }
    return days;
  }, [scopedAttendance]);

  const maxDayTotal = Math.max(1, ...trendDays.map((d) => d.present + d.absent));

  const classBreakdown = useMemo(() => {
    const clsSet = Array.from(
      new Set([...divisions, ...scopedStudents.map((s) => s.classDiv)]),
    ).sort();
    return clsSet.map((cls) => {
      const clsStudents = scopedStudents.filter((s) => s.classDiv === cls);
      const clsRecs = monthRecs.filter((r) => r.classDiv === cls);
      const present = clsRecs.filter((r) => r.ok).length;
      const rate = calcPct(present, clsRecs.length);
      return {
        cls,
        studentCount: clsStudents.length,
        present,
        total: clsRecs.length,
        rate,
      };
    });
  }, [divisions, scopedStudents, monthRecs]);

  const filteredStudents = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (classFilter && s.classDiv !== classFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.grNo.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.uidNo.toLowerCase().includes(q) ||
        s.penNo.toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, classFilter, searchQ]);

  const studentRows = useMemo(() => {
    return filteredStudents.map((s) => {
      const recs = monthRecs.filter((r) => r.sid === s.id);
      const present = recs.filter((r) => r.ok).length;
      const absent = recs.length - present;
      const rate = calcPct(present, recs.length);
      const todayRec = todayRecs.find((r) => r.sid === s.id);
      return {
        student: s,
        present,
        absent,
        total: recs.length,
        rate,
        todayStatus: todayRec ? (todayRec.ok ? 'Present' : 'Absent') : 'Unmarked',
      };
    });
  }, [filteredStudents, monthRecs, todayRecs]);

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Student Name',
      'Username',
      'GR No',
      'UID No',
      'PEN No',
      'Class',
      'Today',
      'Month Present',
      'Month Absent',
      'Total Marked',
      'Rate %',
    ];
    const rows = studentRows.map((r) => [
      r.student.name,
      r.student.username,
      r.student.grNo,
      r.student.uidNo,
      r.student.penNo,
      r.student.classDiv,
      r.todayStatus,
      String(r.present),
      String(r.absent),
      String(r.total),
      `${r.rate}%`,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_report_${monthPrefix}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Real-Time Attendance Analytics & Reports
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live school & class attendance metrics updated automatically as records change.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevMonth}
            className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-slate-800 min-w-[120px] text-center">
            {monthFullName(month)} {year}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!studentRows.length}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Registered Students</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {scopedStudents.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Active roster</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Present Today</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {todayPresent}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {todayRecs.length} marked today
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Absent Today</div>
          <div className="text-2xl font-extrabold text-red-700 tabular-nums mt-1">
            {todayAbsent}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Today rate: {todayRate}%
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Monthly Attendance Rate</div>
          <div className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            {monthRate}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {monthPresent} / {monthRecs.length} marks
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">14-Day Attendance Trend</h2>
              <p className="text-[11px] text-slate-500">Present vs Absent daily counts</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="text-emerald-700">Green: Present</span>
              <span className="text-red-700">Red: Absent</span>
            </div>
          </div>
          <div className="h-44 flex items-end gap-2 pt-4">
            {trendDays.map((day) => {
              const pH = Math.round((day.present / maxDayTotal) * 120);
              const aH = Math.round((day.absent / maxDayTotal) * 120);
              return (
                <div
                  key={day.date}
                  className="flex-1 flex flex-col items-center justify-end gap-1 h-full"
                  title={`${day.date}: ${day.present} Present, ${day.absent} Absent`}
                >
                  <div className="w-full max-w-[26px] flex flex-col justify-end rounded-t-md overflow-hidden bg-slate-100 h-[120px]">
                    {aH > 0 && (
                      <div className="w-full bg-red-600 transition-all" style={{ height: `${aH}px` }} />
                    )}
                    {pH > 0 && (
                      <div
                        className="w-full bg-emerald-700 transition-all"
                        style={{ height: `${pH}px` }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-1">Class Breakdown</h2>
          <p className="text-[11px] text-slate-500 mb-4">
            {monthFullName(month)} {year} attendance rate by class
          </p>
          {!classBreakdown.length ? (
            <p className="text-xs text-slate-400">No class data available.</p>
          ) : (
            <div className="space-y-3">
              {classBreakdown.map((item) => (
                <div key={item.cls} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      Class {item.cls} ({item.studentCount})
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-700">
                      {item.rate}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        item.rate >= 75 ? 'bg-emerald-700' : 'bg-amber-600'
                      }`}
                      style={{ width: `${item.rate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Filter report by student name, GR No., username, UID, or PEN..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-800"
            />
          </div>
          {!isTeacher && divisions.length > 0 && (
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:border-blue-800"
            >
              <option value="">All Classes</option>
              {divisions.map((d) => (
                <option key={d} value={d}>
                  Class {d}
                </option>
              ))}
            </select>
          )}
        </div>

        {!studentRows.length ? (
          <EmptyState
            title="No student attendance records match"
            description="Enroll students and mark attendance to view detailed monthly analytics."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">GR / Login ID</th>
                  <th className="py-3 px-4">UID / PEN</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Today</th>
                  <th className="py-3 px-4 text-right">Present</th>
                  <th className="py-3 px-4 text-right">Absent</th>
                  <th className="py-3 px-4 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {studentRows.map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={row.student.name} photo={row.student.photo} size={30} />
                        <span className="font-semibold text-slate-900">{row.student.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      <div>{row.student.username}</div>
                      <div className="text-[11px] text-slate-400">GR: {row.student.grNo}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      <div>UID: {row.student.uidNo || '—'}</div>
                      <div>PEN: {row.student.penNo || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-800">
                      {row.student.classDiv}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold">
                      <span
                        className={
                          row.todayStatus === 'Present'
                            ? 'text-emerald-700'
                            : row.todayStatus === 'Absent'
                              ? 'text-red-700'
                              : 'text-slate-400'
                        }
                      >
                        {row.todayStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums">
                      {row.present}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-bold text-red-700 tabular-nums">
                      {row.absent}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              row.rate >= 75 ? 'bg-emerald-700' : 'bg-red-600'
                            }`}
                            style={{ width: `${row.rate}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-bold tabular-nums text-slate-800 w-9 text-right">
                          {row.rate}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

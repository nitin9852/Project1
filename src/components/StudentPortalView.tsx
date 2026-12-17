import React, { useEffect, useMemo, useState } from 'react';
import { Cake, ChevronLeft, ChevronRight } from 'lucide-react';
import { AppPage, AttendanceRecord, ExamType, FeeEntry, MarkRecord, Student } from '../types';
import {
  calcAge,
  calcGrade,
  calcPct,
  examLabel,
  fmtDateShort,
  fmtDob,
  isBirthdayToday,
  monthFullName,
  todayIso,
} from '../utils/schoolHelpers';
import { Avatar, EmptyState, Modal } from './UiPrimitives';

export const StudentPortalView: React.FC<{
  page: AppPage;
  student: Student | null;
  attendance: AttendanceRecord[];
  marks: MarkRecord[];
  fees: FeeEntry[];
}> = ({ page, student, attendance, marks, fees }) => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [bdayModalOpen, setBdayModalOpen] = useState(false);

  useEffect(() => {
    if (student && isBirthdayToday(student.dob)) {
      setBdayModalOpen(true);
    }
  }, [student?.id]);

  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const today = todayIso();

  const myAtt = useMemo(
    () =>
      attendance
        .filter((a) => student && a.sid === student.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendance, student],
  );

  const monthAtt = useMemo(
    () => myAtt.filter((a) => a.date.startsWith(monthPrefix)),
    [myAtt, monthPrefix],
  );

  const todayAtt = myAtt.find((a) => a.date === today) || null;
  const presentCount = monthAtt.filter((a) => a.ok).length;
  const absentCount = monthAtt.length - presentCount;
  const attRate = calcPct(presentCount, monthAtt.length);

  const myFees = useMemo(
    () => (student ? fees.filter((f) => f.sid === student.id) : []),
    [fees, student],
  );
  const feeTotal = myFees.reduce((sum, f) => sum + Number(f.amount || 0), 0);
  const feePaid = myFees.filter((f) => f.paid).reduce((sum, f) => sum + Number(f.amount || 0), 0);
  const feePending = Math.max(0, feeTotal - feePaid);

  const myMarks = useMemo(
    () => (student ? marks.filter((m) => m.sid === student.id) : []),
    [marks, student],
  );

  if (!student) {
    return (
      <EmptyState
        title="Loading student profile..."
        description="Fetching real-time student records from Firestore."
      />
    );
  }

  const bday = isBirthdayToday(student.dob);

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

  if (page === 'satt') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Live Attendance</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {student.name} · Username <span className="font-mono">{student.username}</span> · Updates in real time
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
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">Today&apos;s Live Attendance ({today})</div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">
              {todayAtt
                ? todayAtt.ok
                  ? 'Marked Present'
                  : 'Marked Absent'
                : 'Not marked yet today'}
            </div>
          </div>
          <div
            className={`text-sm font-extrabold ${
              todayAtt
                ? todayAtt.ok
                  ? 'text-emerald-700'
                  : 'text-red-700'
                : 'text-slate-400'
            }`}
          >
            {todayAtt ? (todayAtt.ok ? 'PRESENT' : 'ABSENT') : 'PENDING'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
                {presentCount}
              </div>
              <div className="text-xs text-slate-600">Present</div>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3">
              <div className="text-2xl font-extrabold text-red-700 tabular-nums">{absentCount}</div>
              <div className="text-xs text-slate-600">Absent</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <div className="text-2xl font-extrabold text-amber-800 tabular-nums">{attRate}%</div>
              <div className="text-xs text-slate-600">Attendance Rate</div>
            </div>
          </div>

          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                attRate >= 75 ? 'bg-emerald-600' : 'bg-red-600'
              }`}
              style={{ width: `${attRate}%` }}
            />
          </div>
        </div>

        {!monthAtt.length ? (
          <EmptyState
            title="No attendance records for this month"
            description="Daily attendance marked by your teacher or Principal will appear here immediately."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {monthAtt.map((rec) => (
              <div key={rec.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {fmtDateShort(rec.date)}
                  </div>
                  <div className="text-[11px] text-slate-500">Marked by {rec.markedByName}</div>
                </div>
                <span
                  className={`text-xs font-bold ${rec.ok ? 'text-emerald-700' : 'text-red-700'}`}
                >
                  {rec.ok ? 'Present' : 'Absent'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (page === 'sfees') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">My Fees</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {student.name} · {student.username}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Total Billed</div>
            <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
              ₹{feeTotal.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Paid</div>
            <div className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-1">
              ₹{feePaid.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">Pending</div>
            <div
              className={`text-2xl font-extrabold font-mono tabular-nums mt-1 ${
                feePending > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              ₹{feePending.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {!myFees.length ? (
          <EmptyState
            title="No fee entries yet"
            description="Fee bills assigned by the Principal will appear here."
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {myFees.map((f) => (
              <div key={f.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{f.label}</div>
                  <div className="text-xs text-slate-500">
                    {f.period ? `${f.period} · ` : ''}
                    {f.date}
                    {f.note ? ` · ${f.note}` : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    ₹{Number(f.amount).toLocaleString('en-IN')}
                  </div>
                  <div
                    className={`text-xs font-semibold ${
                      f.paid ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {f.paid ? 'Paid' : 'Pending'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (page === 'smarks') {
    const tot = myMarks.reduce((s, m) => s + m.obtained, 0);
    const max = myMarks.reduce((s, m) => s + m.total, 0);
    const overallPct = calcPct(tot, max);
    const overallGrade = calcGrade(overallPct);
    const types: ExamType[] = ['CT', 'UT', 'HY', 'FY', 'PT'];

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">My Marks</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {student.name} · {student.username}
          </p>
        </div>

        {!myMarks.length ? (
          <EmptyState
            title="No marks published yet"
            description="Examination marks entered by your teachers will appear here."
          />
        ) : (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500">Overall Performance</div>
                <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
                  {tot} / {max} ({overallPct}%)
                </div>
              </div>
              <div className="text-3xl font-black text-blue-900">{overallGrade}</div>
            </div>

            {types.map((tp) => {
              const items = myMarks.filter((m) => m.type === tp);
              if (!items.length) return null;
              return (
                <div key={tp} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
                    {examLabel(tp)}
                  </div>
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] uppercase text-slate-500">
                        <th className="py-2.5 px-4">Subject</th>
                        <th className="py-2.5 px-4 text-right">Obtained</th>
                        <th className="py-2.5 px-4 text-right">Total</th>
                        <th className="py-2.5 px-4 text-right">%</th>
                        <th className="py-2.5 px-4">Grade</th>
                        <th className="py-2.5 px-4">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((m) => {
                        const p = calcPct(m.obtained, m.total);
                        return (
                          <tr key={m.id}>
                            <td className="py-2.5 px-4 font-semibold text-slate-900">{m.subject}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                              {m.obtained}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                              {m.total}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{p}%</td>
                            <td className="py-2.5 px-4 font-bold text-blue-900">
                              {calcGrade(p)}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-500">
                              {m.remarks || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {bday && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <Cake className="w-5 h-5 text-amber-700 shrink-0" />
          <div className="text-xs text-amber-950 font-semibold">
            Happy Birthday, {student.name}! Wishing you a blessed year ahead.
          </div>
        </div>
      )}

      <div className="bg-blue-950 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <Avatar name={student.name} photo={student.photo} size={76} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-white truncate">{student.name}</h1>
          <div className="text-xs font-mono text-amber-300 mt-1">
            Username: {student.username} · Class {student.classDiv} · GR No: {student.grNo}
          </div>
          <div className="text-xs font-mono text-blue-200/80 mt-1">
            UID No: {student.uidNo || '—'} · PEN No: {student.penNo || '—'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Present (This Month)</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {presentCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Absent (This Month)</div>
          <div className="text-2xl font-extrabold text-red-700 tabular-nums mt-1">
            {absentCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Fees Due</div>
          <div
            className={`text-2xl font-extrabold font-mono tabular-nums mt-1 ${
              feePending > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {feePending > 0 ? `₹${feePending.toLocaleString('en-IN')}` : 'Clear'}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-bold text-slate-900 mb-4">Personal & Registration Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-slate-400">GR No.</div>
            <div className="font-bold font-mono text-slate-900 mt-0.5">{student.grNo}</div>
          </div>
          <div>
            <div className="text-slate-400">UID Number</div>
            <div className="font-bold font-mono text-slate-900 mt-0.5">{student.uidNo || '—'}</div>
          </div>
          <div>
            <div className="text-slate-400">PEN Number</div>
            <div className="font-bold font-mono text-slate-900 mt-0.5">{student.penNo || '—'}</div>
          </div>
          <div>
            <div className="text-slate-400">Admission No.</div>
            <div className="font-bold font-mono text-slate-900 mt-0.5">{student.admNo || '—'}</div>
          </div>
          <div>
            <div className="text-slate-400">Date of Birth</div>
            <div className="font-bold text-slate-900 mt-0.5">
              {student.dob ? `${fmtDob(student.dob)} (${calcAge(student.dob)})` : '—'}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Father&apos;s Name</div>
            <div className="font-bold text-slate-900 mt-0.5">{student.fatherName || '—'}</div>
          </div>
          <div>
            <div className="text-slate-400">Mother&apos;s Name</div>
            <div className="font-bold text-slate-900 mt-0.5">{student.motherName || '—'}</div>
          </div>
          <div>
            <div className="text-slate-400">Father&apos;s Mobile</div>
            <div className="font-bold font-mono text-slate-900 mt-0.5">{student.mobile || '—'}</div>
          </div>
          <div>
            <div className="text-slate-400">Alt. Mobile</div>
            <div className="font-bold font-mono text-slate-900 mt-0.5">
              {student.mobile2 || '—'}
            </div>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <div className="text-slate-400">Address</div>
            <div className="font-bold text-slate-900 mt-0.5">{student.address || '—'}</div>
          </div>
        </div>
      </div>

      <Modal
        open={bdayModalOpen}
        title="Happy Birthday!"
        onClose={() => setBdayModalOpen(false)}
        footer={
          <button
            type="button"
            onClick={() => setBdayModalOpen(false)}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
          >
            Thank You
          </button>
        }
      >
        <div className="text-center py-4">
          <Cake className="w-12 h-12 text-amber-600 mx-auto mb-3" />
          <h3 className="text-xl font-extrabold text-slate-900 mb-1">
            Happy Birthday, {student.name}!
          </h3>
          <p className="text-sm text-slate-600">Wishing you a wonderful day filled with joy!</p>
        </div>
      </Modal>
    </div>
  );
};

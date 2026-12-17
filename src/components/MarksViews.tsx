import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ExamType, MarkRecord, Student, Subject, UserSession } from '../types';
import { addMarkEntry, deleteMarkEntry } from '../services/schoolFirestore';
import { calcGrade, calcPct, examLabel, todayIso } from '../utils/schoolHelpers';
import { Avatar, EmptyState, Modal } from './UiPrimitives';

export const MarksView: React.FC<{
  session: UserSession;
  students: Student[];
  subjects: Subject[];
  marks: MarkRecord[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ session, students, subjects, marks, onNotify }) => {
  const isTeacher = session.role === 'teacher';

  const scopedStudents = useMemo(() => {
    if (!isTeacher) return students;
    return students.filter((s) =>
      session.assignedClass ? s.classDiv === session.assignedClass : s.addedBy === session.targetId,
    );
  }, [students, isTeacher, session.assignedClass, session.targetId]);

  const studentMap = useMemo(() => {
    const map: Record<string, Student> = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const [classFilter, setClassFilter] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [selectedSid, setSelectedSid] = useState('');
  const [examType, setExamType] = useState<ExamType>('CT');
  const [subject, setSubject] = useState('');
  const [obtained, setObtained] = useState('');
  const [total, setTotal] = useState('100');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const scopedStudentIds = useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents],
  );

  const visibleMarks = useMemo(() => {
    return marks.filter((m) => {
      if (!scopedStudentIds.has(m.sid)) return false;
      if (classFilter && m.classDiv !== classFilter) return false;
      return true;
    });
  }, [marks, scopedStudentIds, classFilter]);

  const selectedStudent = scopedStudents.find((s) => s.id === selectedSid) || null;
  const availableSubjects = selectedStudent
    ? subjects.filter((sub) => sub.cls === selectedStudent.classDiv)
    : [];

  const classList = useMemo(
    () => Array.from(new Set(scopedStudents.map((s) => s.classDiv))).sort(),
    [scopedStudents],
  );

  const openModal = () => {
    const firstStu = scopedStudents[0] || null;
    setSelectedSid(firstStu?.id || '');
    setExamType('CT');
    const firstSubs = firstStu ? subjects.filter((sb) => sb.cls === firstStu.classDiv) : [];
    setSubject(firstSubs[0]?.name || '');
    setObtained('');
    setTotal('100');
    setRemarks('');
    setAddOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      onNotify('Select a student.', 'error');
      return;
    }
    if (!subject) {
      onNotify('Select a subject.', 'error');
      return;
    }
    const obt = parseFloat(obtained);
    const tot = parseFloat(total);
    if (Number.isNaN(obt) || Number.isNaN(tot) || tot <= 0 || obt < 0 || obt > tot) {
      onNotify('Enter valid marks (0 <= obtained <= total).', 'error');
      return;
    }
    setSaving(true);
    try {
      await addMarkEntry({
        student: selectedStudent,
        type: examType,
        subject,
        obtained: obt,
        total: tot,
        remarks,
        date: todayIso(),
        addedBy: session.targetId,
      });
      setAddOpen(false);
      onNotify(`Saved ${subject} marks for ${selectedStudent.name}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add marks.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isTeacher ? 'Class Exam Marks' : 'Marks Report'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time examination scores across Class Tests, Unit Tests, Half Yearly, Final Year & Practicals.
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          disabled={!scopedStudents.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add Marks
        </button>
      </div>

      {!isTeacher && classList.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setClassFilter('')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              classFilter === ''
                ? 'bg-blue-900 text-white border-blue-900'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            All Classes
          </button>
          {classList.map((cl) => (
            <button
              key={cl}
              type="button"
              onClick={() => setClassFilter(cl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                classFilter === cl
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Class {cl}
            </button>
          ))}
        </div>
      )}

      {!visibleMarks.length ? (
        <EmptyState
          title="No marks entered yet"
          description="Add subject exam marks for students to populate report cards."
          actionLabel={scopedStudents.length ? 'Add First Mark' : undefined}
          onAction={scopedStudents.length ? openModal : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Exam</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4 text-right">Score</th>
                <th className="py-3 px-4 text-right">%</th>
                <th className="py-3 px-4">Grade</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleMarks.map((m) => {
                const st = studentMap[m.sid];
                const p = calcPct(m.obtained, m.total);
                const g = calcGrade(p);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={st?.name || '?'} photo={st?.photo} size={30} />
                        <div>
                          <div className="font-semibold text-slate-900">{st?.name || 'Unknown'}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {st?.username || ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-800">{m.classDiv}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">
                      {examLabel(m.type)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-900">{m.subject}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      <span className="font-bold text-slate-900">{m.obtained}</span>
                      <span className="text-slate-400"> / {m.total}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {p}%
                    </td>
                    <td
                      className={`py-3 px-4 font-bold text-xs ${
                        g.startsWith('A')
                          ? 'text-emerald-700'
                          : g.startsWith('B')
                            ? 'text-sky-700'
                            : g === 'C'
                              ? 'text-amber-700'
                              : 'text-red-700'
                      }`}
                    >
                      {g}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteMarkEntry(m.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg cursor-pointer"
                        aria-label="Delete mark"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={addOpen}
        title="Add Exam Marks"
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="marksForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Marks'}
            </button>
          </>
        }
      >
        <form id="marksForm" onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student *</label>
            <select
              value={selectedSid}
              onChange={(e) => {
                const sid = e.target.value;
                setSelectedSid(sid);
                const st = scopedStudents.find((s) => s.id === sid);
                const subs = st ? subjects.filter((sb) => sb.cls === st.classDiv) : [];
                setSubject(subs[0]?.name || '');
              }}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
            >
              {scopedStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.classDiv} · {s.username})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Exam Type *</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
              >
                <option value="CT">Class Test</option>
                <option value="UT">Unit Test</option>
                <option value="HY">Half Yearly</option>
                <option value="FY">Final Year</option>
                <option value="PT">Practical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
              {availableSubjects.length ? (
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
                >
                  {availableSubjects.map((sb) => (
                    <option key={sb.id} value={sb.name}>
                      {sb.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Enter subject"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
                />
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Marks Obtained *
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={obtained}
                onChange={(e) => setObtained(e.target.value)}
                placeholder="e.g. 88"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Total Marks *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                placeholder="e.g. 100"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional teacher remarks"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

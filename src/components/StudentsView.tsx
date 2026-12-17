import React, { useMemo, useState } from 'react';
import { Cake, Camera, Eye, Image as ImageIcon, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AttendanceRecord, FeeEntry, MarkRecord, SchoolClass, Student, UserSession } from '../types';
import { deleteStudentCascade, saveStudentRecord } from '../services/schoolFirestore';
import {
  calcAge,
  compressStudentPhoto,
  fmtDob,
  genStudentUsername,
  isBirthdayToday,
  splitClassDiv,
} from '../utils/schoolHelpers';
import { Avatar, ConfirmDialog, EmptyState, Modal } from './UiPrimitives';

export const StudentsView: React.FC<{
  session: UserSession;
  classes: SchoolClass[];
  students: Student[];
  divisions: string[];
  attendance: AttendanceRecord[];
  marks: MarkRecord[];
  fees: FeeEntry[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ session, classes, students, divisions, attendance, marks, fees, onNotify }) => {
  const isSupervisor = session.role === 'supervisor';
  const isTeacher = session.role === 'teacher';

  const scopedStudents = useMemo(() => {
    if (!isTeacher) return students;
    return students.filter((s) =>
      session.assignedClass ? s.classDiv === session.assignedClass : s.addedBy === session.targetId,
    );
  }, [students, isTeacher, session.assignedClass, session.targetId]);

  const [searchQ, setSearchQ] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [detailStu, setDetailStu] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const [name, setName] = useState('');
  const [grNo, setGrNo] = useState('');
  const [uidNo, setUidNo] = useState('');
  const [penNo, setPenNo] = useState('');
  const [classDiv, setClassDiv] = useState('');
  const [dob, setDob] = useState('');
  const [admNo, setAdmNo] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [mobile, setMobile] = useState('');
  const [mobile2, setMobile2] = useState('');
  const [address, setAddress] = useState('');
  const [photo, setPhoto] = useState('');
  const [saving, setSaving] = useState(false);

  const availableDivisions = useMemo(() => {
    if (isTeacher && session.assignedClass) return [session.assignedClass];
    return divisions;
  }, [isTeacher, session.assignedClass, divisions]);

  const filtered = useMemo(() => {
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
  }, [scopedStudents, searchQ, classFilter]);

  const feePendingMap = useMemo(() => {
    const map: Record<string, number> = {};
    fees.forEach((f) => {
      if (!f.paid) {
        map[f.sid] = (map[f.sid] || 0) + Number(f.amount || 0);
      }
    });
    return map;
  }, [fees]);

  const openFormModal = (stu: Student | null) => {
    setEditing(stu);
    setName(stu?.name || '');
    setGrNo(stu?.grNo || '');
    setUidNo(stu?.uidNo || '');
    setPenNo(stu?.penNo || '');
    setClassDiv(stu?.classDiv || availableDivisions[0] || '');
    setDob(stu?.dob || '');
    setAdmNo(stu?.admNo || '');
    setFatherName(stu?.fatherName || '');
    setMotherName(stu?.motherName || '');
    setMobile(stu?.mobile || '');
    setMobile2(stu?.mobile2 || '');
    setAddress(stu?.address || '');
    setPhoto(stu?.photo || '');
    setFormOpen(true);
  };

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressStudentPhoto(file);
      setPhoto(compressed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to process photo.', 'error');
    }
  };

  const generatedPreview = genStudentUsername(grNo);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Enter student full name.', 'error');
      return;
    }
    if (!grNo.trim() || !generatedPreview) {
      onNotify('Enter a valid GR No. to generate the Student Username.', 'error');
      return;
    }
    if (!classDiv) {
      onNotify('Select a Class & Division.', 'error');
      return;
    }
    let parsed: { cls: string; div: string } | null = null;
    for (const c of classes) {
      for (const d of c.divs) {
        if (`${c.name}${d}` === classDiv) {
          parsed = { cls: c.name, div: d };
          break;
        }
      }
      if (parsed) break;
    }
    if (!parsed) {
      parsed = splitClassDiv(classDiv);
    }
    if (!parsed) {
      onNotify(`Invalid class division "${classDiv}".`, 'error');
      return;
    }
    if (
      students.some(
        (s) => s.username.toUpperCase() === generatedPreview.toUpperCase() && s.id !== editing?.id,
      )
    ) {
      onNotify(`A student with GR No. / Username "${generatedPreview}" already exists.`, 'error');
      return;
    }

    setSaving(true);
    try {
      const username = await saveStudentRecord({
        existing: editing,
        grNo,
        uidNo,
        penNo,
        name,
        cls: parsed.cls,
        div: parsed.div,
        dob,
        admNo,
        fatherName,
        motherName,
        mobile,
        mobile2,
        address,
        photo,
        addedById: session.targetId,
      });
      setFormOpen(false);
      onNotify(
        editing
          ? `Updated ${name.trim()} (${username}).`
          : `Added ${name.trim()} — Student Login Username: ${username}`,
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save student.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStudentCascade({
        student: deleteTarget,
        attendanceIds: attendance.filter((a) => a.sid === deleteTarget.id).map((a) => a.id),
        markIds: marks.filter((m) => m.sid === deleteTarget.id).map((m) => m.id),
        feeIds: fees.filter((f) => f.sid === deleteTarget.id).map((f) => f.id),
        includeFees: !isSupervisor,
      });
      onNotify(`Removed student ${deleteTarget.name}.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete student.', 'error');
    }
  };

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const detailAtt = detailStu
    ? attendance.filter((a) => a.sid === detailStu.id && a.date.startsWith(monthPrefix))
    : [];
  const detailPresent = detailAtt.filter((a) => a.ok).length;
  const detailAbsent = detailAtt.length - detailPresent;
  const detailPendingFee = detailStu ? feePendingMap[detailStu.id] || 0 : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isTeacher
              ? `My Students${session.assignedClass ? ` — Class ${session.assignedClass}` : ''}`
              : 'All Students'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Student login usernames are automatically generated from GR No., with UID & PEN tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openFormModal(null)}
          disabled={!availableDivisions.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search name, GR No., username, UID, or PEN number..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 outline-none focus:border-blue-800"
          />
        </div>
        {!isTeacher && divisions.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setClassFilter('')}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                classFilter === ''
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All ({scopedStudents.length})
            </button>
            {divisions.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setClassFilter(d)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  classFilter === d
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}
      </div>

      {!availableDivisions.length ? (
        <EmptyState
          title="No classes available"
          description="Create a class and division first before enrolling students."
        />
      ) : !filtered.length ? (
        <EmptyState
          title="No students found"
          description={
            scopedStudents.length
              ? 'Try clearing your search or class filter.'
              : 'Add your first student to generate their GR-based login username.'
          }
          actionLabel={!scopedStudents.length ? 'Add First Student' : undefined}
          onAction={!scopedStudents.length ? () => openFormModal(null) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">GR No. / Login ID</th>
                <th className="py-3 px-4">UID No.</th>
                <th className="py-3 px-4">PEN No.</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Guardian / Mobile</th>
                {!isSupervisor && <th className="py-3 px-4 text-right">Fees Due</th>}
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((s) => {
                const pending = feePendingMap[s.id] || 0;
                const bday = isBirthdayToday(s.dob);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} photo={s.photo} size={34} />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            <span className="truncate">{s.name}</span>
                            {bday && <Cake className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {s.dob ? calcAge(s.dob) : 'DOB not set'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-bold text-blue-900">
                        {s.username}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">GR: {s.grNo}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                      {s.uidNo || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                      {s.penNo || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-800">{s.classDiv}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{s.fatherName || '—'}</div>
                      <div className="font-mono text-[11px] text-slate-500">{s.mobile || '—'}</div>
                    </td>
                    {!isSupervisor && (
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        <span className={pending > 0 ? 'text-red-700' : 'text-emerald-700'}>
                          {pending > 0 ? `₹${pending.toLocaleString('en-IN')}` : 'Clear'}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailStu(s)}
                          className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                          aria-label="View profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openFormModal(s)}
                          className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                          aria-label="Edit student"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                          aria-label="Delete student"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={formOpen}
        title={editing ? 'Edit Student Record' : 'Enroll New Student'}
        onClose={() => setFormOpen(false)}
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="studentForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Student'}
            </button>
          </>
        }
      >
        <form id="studentForm" onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-4 pb-4 border-b border-slate-100">
            <Avatar name={name || 'S'} photo={photo} size={72} />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-900 text-white text-xs font-semibold rounded-lg cursor-pointer hover:bg-blue-950">
                <ImageIcon className="w-3.5 h-3.5" />
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handlePhotoChange(e.target.files?.[0])}
                />
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer hover:bg-slate-50">
                <Camera className="w-3.5 h-3.5" />
                Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => void handlePhotoChange(e.target.files?.[0])}
                />
              </label>
              {photo && (
                <button
                  type="button"
                  onClick={() => setPhoto('')}
                  className="px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student full name"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Class & Division *
              </label>
              <select
                value={classDiv}
                onChange={(e) => setClassDiv(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
              >
                <option value="">Select class</option>
                {availableDivisions.map((d) => (
                  <option key={d} value={d}>
                    Class {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GR No. (General Register No.) *
              </label>
              <input
                type="text"
                value={grNo}
                onChange={(e) => setGrNo(e.target.value)}
                placeholder="e.g. 1042"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Auto-Generated Student Username
              </label>
              <div className="w-full px-3 py-2 border border-blue-200 bg-blue-50/60 rounded-xl text-sm font-mono font-bold text-blue-900">
                {generatedPreview || 'Enter GR No. to generate'}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">UID Number</label>
              <input
                type="text"
                value={uidNo}
                onChange={(e) => setUidNo(e.target.value)}
                placeholder="12-digit / School UID"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PEN Number</label>
              <input
                type="text"
                value={penNo}
                onChange={(e) => setPenNo(e.target.value)}
                placeholder="Permanent Education No."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission No.</label>
              <input
                type="text"
                value={admNo}
                onChange={(e) => setAdmNo(e.target.value)}
                placeholder="e.g. 2025001"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Father&apos;s Name
              </label>
              <input
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="Father's full name"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mother&apos;s Name
              </label>
              <input
                type="text"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                placeholder="Mother's full name"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Father&apos;s Mobile
              </label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alt. Mobile</label>
              <input
                type="tel"
                value={mobile2}
                onChange={(e) => setMobile2(e.target.value)}
                placeholder="Mother / Guardian"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Home Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Complete home address"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailStu)}
        title="Student Profile"
        onClose={() => setDetailStu(null)}
        footer={
          <button
            type="button"
            onClick={() => setDetailStu(null)}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
          >
            Close
          </button>
        }
      >
        {detailStu && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={detailStu.name} photo={detailStu.photo} size={68} />
              <div>
                <h4 className="text-lg font-bold text-slate-900">{detailStu.name}</h4>
                <div className="text-xs font-mono text-blue-800 font-semibold mt-0.5">
                  Login ID: {detailStu.username} · Class {detailStu.classDiv}
                </div>
                <div className="text-xs font-mono text-slate-500 mt-0.5">
                  GR: {detailStu.grNo} · UID: {detailStu.uidNo || '—'} · PEN: {detailStu.penNo || '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-4">
              <div>
                <div className="text-slate-400">Date of Birth</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {detailStu.dob ? `${fmtDob(detailStu.dob)} (${calcAge(detailStu.dob)})` : '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Admission No.</div>
                <div className="font-semibold font-mono text-slate-900 mt-0.5">
                  {detailStu.admNo || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Father&apos;s Name</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {detailStu.fatherName || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Mother&apos;s Name</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {detailStu.motherName || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Father&apos;s Mobile</div>
                <div className="font-semibold font-mono text-slate-900 mt-0.5">
                  {detailStu.mobile || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Alt. Mobile</div>
                <div className="font-semibold font-mono text-slate-900 mt-0.5">
                  {detailStu.mobile2 || '—'}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400">Address</div>
                <div className="font-semibold text-slate-900 mt-0.5">{detailStu.address || '—'}</div>
              </div>
            </div>

            <div
              className={`grid ${isSupervisor ? 'grid-cols-2' : 'grid-cols-3'} gap-3 border-t border-slate-100 pt-4 text-center`}
            >
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                  {detailPresent}
                </div>
                <div className="text-[11px] text-slate-600">Present (This Month)</div>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                <div className="text-lg font-extrabold text-red-700 tabular-nums">
                  {detailAbsent}
                </div>
                <div className="text-[11px] text-slate-600">Absent (This Month)</div>
              </div>
              {!isSupervisor && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <div
                    className={`text-lg font-extrabold tabular-nums ${
                      detailPendingFee > 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {detailPendingFee > 0 ? `₹${detailPendingFee.toLocaleString('en-IN')}` : 'Clear'}
                  </div>
                  <div className="text-[11px] text-slate-600">Fees Due</div>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Student"
        message={`Delete "${deleteTarget?.name || ''}" (${deleteTarget?.username || ''}) and all their attendance and exam records?`}
        confirmLabel="Delete Student"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};

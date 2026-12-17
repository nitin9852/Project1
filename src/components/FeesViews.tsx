import React, { useMemo, useState } from 'react';
import { Check, CreditCard, Pencil, Plus, Trash2 } from 'lucide-react';
import { FeeEntry, FeeStructure, Student, UserSession } from '../types';
import {
  addFeeEntryItem,
  deleteFeeEntryItem,
  deleteFeeStructureItem,
  markAllStudentFeesPaid,
  markFeePaidStatus,
  saveFeeStructureItem,
} from '../services/schoolFirestore';
import { todayIso } from '../utils/schoolHelpers';
import { Avatar, ConfirmDialog, EmptyState, Modal } from './UiPrimitives';

export const FeeSetupView: React.FC<{
  divisions: string[];
  feeStructures: FeeStructure[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ divisions, feeStructures, onNotify }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeeStructure | null>(null);
  const [cls, setCls] = useState('');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FeeStructure | null>(null);

  const grouped: Record<string, FeeStructure[]> = {};
  feeStructures.forEach((f) => {
    if (!grouped[f.cls]) grouped[f.cls] = [];
    grouped[f.cls].push(f);
  });

  const openModal = (item: FeeStructure | null) => {
    setEditing(item);
    setCls(item?.cls || divisions[0] || '');
    setLabel(item?.label || '');
    setAmount(item ? String(item.amount) : '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!cls || !label.trim() || Number.isNaN(amt) || amt <= 0) {
      onNotify('Select a class, fee label, and positive amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveFeeStructureItem({ existing: editing, cls, label, amount: amt });
      setModalOpen(false);
      onNotify(editing ? 'Fee type updated.' : 'Fee type added.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save fee type.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteFeeStructureItem(deleteTarget.id);
      onNotify(`Deleted fee type "${deleteTarget.label}".`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete fee type.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Fee Structure (Principal)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Define tuition, exam, transport, and annual fee amounts per class division.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal(null)}
          disabled={!divisions.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add Fee Type
        </button>
      </div>

      {!divisions.length ? (
        <EmptyState
          title="Create classes first"
          description="Classes and divisions must exist before setting up class fee structures."
        />
      ) : !feeStructures.length ? (
        <EmptyState
          title="No fee structures defined"
          description="Add fee items for each class so fees can be billed and tracked."
          actionLabel="Add First Fee Type"
          onAction={() => openModal(null)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(grouped)
            .sort()
            .map((cl) => {
              const total = grouped[cl].reduce((sum, f) => sum + Number(f.amount || 0), 0);
              return (
                <div key={cl} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">Class {cl}</span>
                    <span className="text-xs font-bold font-mono text-blue-900 tabular-nums">
                      Total: ₹{total.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {grouped[cl].map((f) => (
                      <div key={f.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{f.label}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                            ₹{Number(f.amount).toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            onClick={() => openModal(f)}
                            className="p-1.5 text-slate-400 hover:text-blue-900 rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(f)}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Fee Type' : 'Add Fee Type'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="fsForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Fee Type'}
            </button>
          </>
        }
      >
        <form id="fsForm" onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Class *</label>
            <select
              value={cls}
              onChange={(e) => setCls(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
            >
              <option value="">Select class</option>
              {divisions.map((d) => (
                <option key={d} value={d}>
                  Class {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Fee Label *</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Monthly Tuition Fee, Exam Fee"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 1200"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Fee Type"
        message={`Delete fee type "${deleteTarget?.label || ''}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};

export const FeesManagementView: React.FC<{
  session: UserSession;
  students: Student[];
  feeStructures: FeeStructure[];
  fees: FeeEntry[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ session, students, feeStructures, fees, onNotify }) => {
  const isTeacher = session.role === 'teacher';
  const isPrincipal = session.role === 'principal';

  const scopedStudents = useMemo(() => {
    if (!isTeacher) return students;
    return students.filter((s) =>
      session.assignedClass ? s.classDiv === session.assignedClass : s.addedBy === session.targetId,
    );
  }, [students, isTeacher, session.assignedClass, session.targetId]);

  const [classFilter, setClassFilter] = useState('');
  const [billOpen, setBillOpen] = useState(false);
  const [billSid, setBillSid] = useState('');
  const [billTypeId, setBillTypeId] = useState('__custom');
  const [customLabel, setCustomLabel] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billPeriod, setBillPeriod] = useState('');
  const [billPaid, setBillPaid] = useState(false);
  const [billNote, setBillNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [detailStu, setDetailStu] = useState<Student | null>(null);

  const visibleStudents = useMemo(() => {
    if (!classFilter) return scopedStudents;
    return scopedStudents.filter((s) => s.classDiv === classFilter);
  }, [scopedStudents, classFilter]);

  const classList = useMemo(
    () => Array.from(new Set(scopedStudents.map((s) => s.classDiv))).sort(),
    [scopedStudents],
  );

  const summaryByStudent = useMemo(() => {
    const map: Record<string, { total: number; paid: number; pending: number; entries: FeeEntry[] }> =
      {};
    scopedStudents.forEach((s) => {
      map[s.id] = { total: 0, paid: 0, pending: 0, entries: [] };
    });
    fees.forEach((f) => {
      if (!map[f.sid]) return;
      const amt = Number(f.amount || 0);
      map[f.sid].total += amt;
      if (f.paid) map[f.sid].paid += amt;
      else map[f.sid].pending += amt;
      map[f.sid].entries.push(f);
    });
    return map;
  }, [scopedStudents, fees]);

  const grandTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    visibleStudents.forEach((s) => {
      const sm = summaryByStudent[s.id];
      if (sm) {
        total += sm.total;
        paid += sm.paid;
      }
    });
    return { total, paid, pending: Math.max(0, total - paid) };
  }, [visibleStudents, summaryByStudent]);

  const selectedBillStudent = scopedStudents.find((s) => s.id === billSid) || null;
  const studentFeeTypes = selectedBillStudent
    ? feeStructures.filter((fs) => fs.cls === selectedBillStudent.classDiv)
    : [];

  const handleOpenBill = (preselectedSid = '') => {
    const sid = preselectedSid || visibleStudents[0]?.id || '';
    setBillSid(sid);
    setBillTypeId('__custom');
    setCustomLabel('');
    setBillAmount('');
    setBillPeriod('');
    setBillPaid(false);
    setBillNote('');
    setBillOpen(true);
  };

  const handleBillTypeChange = (val: string) => {
    setBillTypeId(val);
    if (val === '__custom') {
      setBillAmount('');
      return;
    }
    const found = feeStructures.find((fs) => fs.id === val);
    if (found) {
      setBillAmount(String(found.amount));
    }
  };

  const handleAddFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillStudent) {
      onNotify('Select a student.', 'error');
      return;
    }
    const foundType = feeStructures.find((fs) => fs.id === billTypeId);
    const label = foundType ? foundType.label : customLabel.trim();
    const amt = parseFloat(billAmount);
    if (!label) {
      onNotify('Enter a fee label.', 'error');
      return;
    }
    if (Number.isNaN(amt) || amt <= 0) {
      onNotify('Enter a valid positive amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await addFeeEntryItem({
        student: selectedBillStudent,
        label,
        amount: amt,
        period: billPeriod,
        paid: billPaid,
        note: billNote,
        date: todayIso(),
        addedBy: session.targetId,
      });
      setBillOpen(false);
      onNotify(`Fee entry added for ${selectedBillStudent.name}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to bill student.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickMarkPaid = async (stu: Student) => {
    const pendingIds = (summaryByStudent[stu.id]?.entries || [])
      .filter((f) => !f.paid)
      .map((f) => f.id);
    if (!pendingIds.length) return;
    try {
      await markAllStudentFeesPaid(pendingIds);
      onNotify(`Marked all pending fees paid for ${stu.name}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update payment status.', 'error');
    }
  };

  const detailEntries = detailStu ? summaryByStudent[detailStu.id]?.entries || [] : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isPrincipal ? 'Fees & Billing (Principal)' : 'Class Fee Collection'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time fee billing, payment tracking, and student ledger.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenBill()}
          disabled={!scopedStudents.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
        >
          <CreditCard className="w-4 h-4" />
          Bill Student
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Billed</div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
            ₹{grandTotals.total.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Collected</div>
          <div className="text-2xl font-extrabold text-emerald-700 font-mono tabular-nums mt-1">
            ₹{grandTotals.paid.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Pending</div>
          <div className="text-2xl font-extrabold text-red-700 font-mono tabular-nums mt-1">
            ₹{grandTotals.pending.toLocaleString('en-IN')}
          </div>
        </div>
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

      {!visibleStudents.length ? (
        <EmptyState
          title="No students available"
          description="Enroll students first to create and collect fee records."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4 text-right">Billed</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Pending</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleStudents.map((s) => {
                const sm = summaryByStudent[s.id] || { total: 0, paid: 0, pending: 0, entries: [] };
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} photo={s.photo} size={32} />
                        <div>
                          <div className="font-semibold text-slate-900">{s.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">{s.username}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-800">{s.classDiv}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      ₹{sm.total.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                      ₹{sm.paid.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums ${
                        sm.pending > 0 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      ₹{sm.pending.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span className={sm.pending > 0 ? 'text-red-700' : 'text-emerald-700'}>
                        {sm.pending > 0 ? 'Pending' : 'Clear'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailStu(s)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                        >
                          Details
                        </button>
                        {sm.pending > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleQuickMarkPaid(s)}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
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
        open={billOpen}
        title="Add Fee Entry"
        onClose={() => setBillOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setBillOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="billForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Fee Entry'}
            </button>
          </>
        }
      >
        <form id="billForm" onSubmit={handleAddFee} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student *</label>
            <select
              value={billSid}
              onChange={(e) => {
                setBillSid(e.target.value);
                setBillTypeId('__custom');
                setBillAmount('');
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
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Fee Type *</label>
            <select
              value={billTypeId}
              onChange={(e) => handleBillTypeChange(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
            >
              {studentFeeTypes.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} (₹{f.amount})
                </option>
              ))}
              <option value="__custom">Custom / Other Fee</option>
            </select>
          </div>
          {billTypeId === '__custom' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Fee Label *
              </label>
              <input
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="e.g. Tuition Fee, Exam Fee"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                min="1"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder="e.g. 1200"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Month / Term
              </label>
              <input
                type="text"
                value={billPeriod}
                onChange={(e) => setBillPeriod(e.target.value)}
                placeholder="e.g. Dec 2026"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment Status
            </label>
            <select
              value={billPaid ? '1' : '0'}
              onChange={(e) => setBillPaid(e.target.value === '1')}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
            >
              <option value="0">Pending</option>
              <option value="1">Paid</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Note</label>
            <input
              type="text"
              value={billNote}
              onChange={(e) => setBillNote(e.target.value)}
              placeholder="Receipt / reference note"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailStu)}
        title={detailStu ? `Fee Ledger — ${detailStu.name}` : 'Fee Ledger'}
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
          <div className="space-y-4">
            {!detailEntries.length ? (
              <p className="text-xs text-slate-500">No fee entries recorded for this student yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {detailEntries.map((entry) => (
                  <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{entry.label}</div>
                      <div className="text-[11px] text-slate-500">
                        {entry.period ? `${entry.period} · ` : ''}
                        {entry.date}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        ₹{Number(entry.amount).toLocaleString('en-IN')}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          entry.paid ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {entry.paid ? 'Paid' : 'Pending'}
                      </span>
                      {!entry.paid && (
                        <button
                          type="button"
                          onClick={() => void markFeePaidStatus(entry.id, true)}
                          className="p-1.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg cursor-pointer"
                          title="Mark Paid"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteFeeEntryItem(entry.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

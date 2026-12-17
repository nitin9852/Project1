import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { SchoolClass, Subject } from '../types';
import {
  addSchoolClass,
  addSubjectItem,
  deleteSchoolClass,
  deleteSubjectItem,
  updateClassDivisions,
} from '../services/schoolFirestore';
import { ConfirmDialog, EmptyState, Modal } from './UiPrimitives';

export const ClassesView: React.FC<{
  classes: SchoolClass[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ classes, onNotify }) => {
  const [addOpen, setAddOpen] = useState(false);
  const [className, setClassName] = useState('');
  const [divTarget, setDivTarget] = useState<SchoolClass | null>(null);
  const [divName, setDivName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SchoolClass | null>(null);
  const [saving, setSaving] = useState(false);

  const sorted = [...classes].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = className.trim();
    if (!trimmed) {
      onNotify('Enter a class name (e.g. 1, 8, 10).', 'error');
      return;
    }
    if (classes.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      onNotify('This class already exists.', 'error');
      return;
    }
    setSaving(true);
    try {
      await addSchoolClass(trimmed);
      setClassName('');
      setAddOpen(false);
      onNotify(`Class ${trimmed} added.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add class.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!divTarget) return;
    const div = divName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!div) {
      onNotify('Enter a valid division letter (e.g. A, B).', 'error');
      return;
    }
    if (divTarget.divs.includes(div)) {
      onNotify(`Division ${divTarget.name}${div} already exists.`, 'error');
      return;
    }
    setSaving(true);
    try {
      await updateClassDivisions(divTarget.id, [...divTarget.divs, div].sort());
      setDivName('');
      setDivTarget(null);
      onNotify(`Division ${divTarget.name}${div} added.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add division.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveDivision = async (cls: SchoolClass, div: string) => {
    try {
      await updateClassDivisions(
        cls.id,
        cls.divs.filter((d) => d !== div),
      );
      onNotify(`Removed division ${cls.name}${div}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove division.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSchoolClass(deleteTarget.id);
      onNotify(`Class ${deleteTarget.name} deleted.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete class.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Classes & Divisions</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create classes and attach divisions such as 10A, 10B, or 9A.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Class
        </button>
      </div>

      {!sorted.length ? (
        <EmptyState
          title="No classes configured yet"
          description="Add your first class and division so teachers and students can be assigned."
          actionLabel="Add First Class"
          onAction={() => setAddOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sorted.map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-extrabold text-base flex items-center justify-center tabular-nums">
                    {c.name}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Class {c.name}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {c.divs.length} division{c.divs.length === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDivTarget(c);
                      setDivName('');
                    }}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    + Division
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    aria-label="Delete class"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Divisions
                </div>
                {c.divs.length ? (
                  <div className="flex flex-wrap gap-2">
                    {c.divs.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800"
                      >
                        {c.name}
                        {d}
                        <button
                          type="button"
                          onClick={() => void handleRemoveDivision(c, d)}
                          className="text-slate-400 hover:text-red-700 cursor-pointer"
                          aria-label={`Remove division ${c.name}${d}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No divisions added yet.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={addOpen}
        title="Add New Class"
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
              form="addClassForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Adding...' : 'Add Class'}
            </button>
          </>
        }
      >
        <form id="addClassForm" onSubmit={handleCreateClass}>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Class Name *</label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="e.g. 1, 8, 9, 10"
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(divTarget)}
        title={divTarget ? `Add Division to Class ${divTarget.name}` : 'Add Division'}
        onClose={() => setDivTarget(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDivTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="addDivForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Adding...' : 'Add Division'}
            </button>
          </>
        }
      >
        <form id="addDivForm" onSubmit={handleAddDivision}>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Division Letter / Code *
          </label>
          <input
            type="text"
            maxLength={4}
            value={divName}
            onChange={(e) => setDivName(e.target.value)}
            placeholder="e.g. A, B, C"
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm uppercase outline-none focus:border-blue-800"
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Class"
        message={`Delete Class ${deleteTarget?.name || ''}? Students already assigned to this class will remain until edited.`}
        confirmLabel="Delete Class"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};

export const SubjectsView: React.FC<{
  divisions: string[];
  subjects: Subject[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ divisions, subjects, onNotify }) => {
  const [addOpen, setAddOpen] = useState(false);
  const [selectedCls, setSelectedCls] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [saving, setSaving] = useState(false);

  const grouped: Record<string, Subject[]> = {};
  subjects.forEach((s) => {
    if (!grouped[s.cls]) grouped[s.cls] = [];
    grouped[s.cls].push(s);
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCls) {
      onNotify('Select a class division.', 'error');
      return;
    }
    const name = subjectName.trim();
    if (!name) {
      onNotify('Enter subject name.', 'error');
      return;
    }
    if (subjects.some((s) => s.cls === selectedCls && s.name.toLowerCase() === name.toLowerCase())) {
      onNotify('This subject already exists for that class.', 'error');
      return;
    }
    setSaving(true);
    try {
      await addSubjectItem(selectedCls, name);
      setSubjectName('');
      setAddOpen(false);
      onNotify(`Added "${name}" to Class ${selectedCls}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add subject.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: Subject) => {
    try {
      await deleteSubjectItem(s.id);
      onNotify(`Removed subject "${s.name}".`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete subject.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Subjects & Books</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Assign subjects and books per class division, synced live to Firebase for exam mark entry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedCls(divisions[0] || '');
            setSubjectName('');
            setAddOpen(true);
          }}
          disabled={!divisions.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add Subject / Book
        </button>
      </div>

      {!divisions.length ? (
        <EmptyState
          title="Create classes and divisions first"
          description="Add classes and divisions before assigning curriculum subjects or books."
        />
      ) : !subjects.length ? (
        <EmptyState
          title="No subjects or books defined"
          description="Add subjects and books per class so teachers can enter exam marks."
          actionLabel="Add First Subject / Book"
          onAction={() => {
            setSelectedCls(divisions[0] || '');
            setAddOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.keys(grouped)
            .sort()
            .map((cls) => (
              <div key={cls} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold text-slate-900">Class {cls}</div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {grouped[cls].length} subjects
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {grouped[cls].map((sub) => (
                    <span
                      key={sub.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-800"
                    >
                      {sub.name}
                      <button
                        type="button"
                        onClick={() => void handleDelete(sub)}
                        className="text-slate-400 hover:text-red-700 cursor-pointer"
                        aria-label={`Remove ${sub.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}

      <Modal
        open={addOpen}
        title="Add Class Subject"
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
              form="addSubForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Adding...' : 'Add Subject'}
            </button>
          </>
        }
      >
        <form id="addSubForm" onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Class *</label>
            <select
              value={selectedCls}
              onChange={(e) => setSelectedCls(e.target.value)}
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name *</label>
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Mathematics, English, Science"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

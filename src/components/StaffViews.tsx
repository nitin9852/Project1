import React, { useState } from 'react';
import { Pencil, Plus, Trash2, UserX, Users } from 'lucide-react';
import { Supervisor, Teacher, UserSession } from '../types';
import {
  deleteSupervisorAccount,
  deleteTeacherAccount,
  removeRegisteredUser,
  saveSupervisorAccount,
  saveTeacherAccount,
  toggleRegisteredUserActive,
} from '../services/schoolFirestore';
import { normalizeStaffUsername } from '../utils/schoolHelpers';
import { Avatar, ConfirmDialog, EmptyState, Modal } from './UiPrimitives';

export const SupervisorsView: React.FC<{
  supervisors: Supervisor[];
  principalUsername: string;
  actorUid: string;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ supervisors, principalUsername, actorUid, onNotify }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supervisor | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Supervisor | null>(null);

  const openModal = (sup: Supervisor | null) => {
    setEditing(sup);
    setName(sup?.name || '');
    setUsername(sup?.username || '');
    setPassword('');
    setActive(sup ? sup.active : true);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeStaffUsername(username);
    if (!name.trim() || norm.length < 2) {
      onNotify('Full name and username (min 2 chars) are required.', 'error');
      return;
    }
    if (
      norm === normalizeStaffUsername(principalUsername) ||
      username.trim().toLowerCase() === principalUsername.trim().toLowerCase()
    ) {
      onNotify('That username is reserved for the Principal.', 'error');
      return;
    }
    if (supervisors.some((s) => s.username === norm && s.id !== editing?.id)) {
      onNotify('A supervisor with that username already exists.', 'error');
      return;
    }
    if (!editing && password.length < 3) {
      onNotify('Password (min 3 chars) is required for new supervisors.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveSupervisorAccount({
        existing: editing,
        name,
        username: norm,
        password,
        active,
        actorUid,
      });
      setModalOpen(false);
      onNotify(editing ? 'Supervisor account updated.' : 'Supervisor account created.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save supervisor.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSupervisorAccount(deleteTarget);
      onNotify(`Removed supervisor ${deleteTarget.name}.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove supervisor.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Supervisor Accounts</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Principal creates Supervisor accounts. Supervisors sign in via the Principal / Supervisor window and oversee Teachers & Students (without fee access).
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Supervisor
        </button>
      </div>

      {!supervisors.length ? (
        <EmptyState
          title="No supervisor accounts yet"
          description="Create supervisor accounts so staff can oversee teachers and students without accessing school fees."
          actionLabel="Create First Supervisor"
          onAction={() => openModal(null)}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Supervisor</th>
                <th className="py-3 px-4">Login Username</th>
                <th className="py-3 px-4">Scope</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {supervisors.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} size={34} />
                      <span className="font-semibold text-slate-900">{s.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">{s.username}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">Teachers & Students Only</td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    <span className={s.active ? 'text-emerald-700' : 'text-red-700'}>
                      {s.active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openModal(s)}
                        className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        aria-label="Edit supervisor"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Delete supervisor"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Supervisor' : 'Create Supervisor Account'}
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
              form="supForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Supervisor'}
            </button>
          </>
        }
      >
        <form id="supForm" onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Supervisor full name"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. sup_sharma"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {editing ? 'New Password (leave blank to keep current)' : 'Password *'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Account Active
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Supervisor"
        message={`Remove supervisor "${deleteTarget?.name || ''}"? They will lose portal access immediately.`}
        confirmLabel="Remove"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};

export const TeachersView: React.FC<{
  teachers: Teacher[];
  divisions: string[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ teachers, divisions, onNotify }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [assignedClass, setAssignedClass] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);

  const openModal = (t: Teacher | null) => {
    setEditing(t);
    setName(t?.name || '');
    setUsername(t?.username || '');
    setPassword('');
    setAssignedClass(t?.assignedClass || '');
    setActive(t ? t.active : true);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizeStaffUsername(username);
    if (!name.trim() || norm.length < 2) {
      onNotify('Full name and username (min 2 chars) are required.', 'error');
      return;
    }
    if (teachers.some((t) => t.username === norm && t.id !== editing?.id)) {
      onNotify('That teacher username is already taken.', 'error');
      return;
    }
    if (!editing && password.length < 3) {
      onNotify('Password (min 3 chars) is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveTeacherAccount({
        existing: editing,
        name,
        username: norm,
        password,
        assignedClass,
        active,
      });
      setModalOpen(false);
      onNotify(editing ? 'Teacher updated.' : 'Teacher added to Separate Teacher Portal.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save teacher.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTeacherAccount(deleteTarget);
      onNotify(`Removed teacher ${deleteTarget.name}.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete teacher.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Teachers</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Teachers sign in via the separate Teacher Window to mark live attendance and manage their assigned class.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal(null)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Teacher
        </button>
      </div>

      {!teachers.length ? (
        <EmptyState
          title="No teachers added yet"
          description="Add teachers and assign classes so they can sign into the separate Teacher portal."
          actionLabel="Add First Teacher"
          onAction={() => openModal(null)}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Teacher</th>
                <th className="py-3 px-4">Teacher Username</th>
                <th className="py-3 px-4">Assigned Class</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {teachers.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={t.name} size={34} />
                      <span className="font-semibold text-slate-900">{t.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">{t.username}</td>
                  <td className="py-3 px-4 text-xs font-semibold text-blue-900">
                    {t.assignedClass ? `Class ${t.assignedClass}` : '—'}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    <span className={t.active ? 'text-emerald-700' : 'text-red-700'}>
                      {t.active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openModal(t)}
                        className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        aria-label="Edit teacher"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(t)}
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Delete teacher"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Teacher' : 'Add Teacher'}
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
              form="teaForm"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-950 rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Teacher'}
            </button>
          </>
        }
      >
        <form id="teaForm" onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Teacher full name"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. teacher_mary"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {editing ? 'New Password (blank keeps current)' : 'Password *'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Class</label>
            <select
              value={assignedClass}
              onChange={(e) => setAssignedClass(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-blue-800"
            >
              <option value="">No class assigned</option>
              {divisions.map((d) => (
                <option key={d} value={d}>
                  Class {d}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Account Active
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Teacher"
        message={`Delete teacher "${deleteTarget?.name || ''}"? They will no longer be able to log into the Teacher portal.`}
        confirmLabel="Remove"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};

export const RegisteredUsersView: React.FC<{
  users: UserSession[];
  currentUid: string;
  onNavigate: (page: 'supervisors' | 'teachers' | 'allstu') => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ users, currentUid, onNavigate, onNotify }) => {
  const [removeTarget, setRemoveTarget] = useState<UserSession | null>(null);

  const handleToggle = async (u: UserSession) => {
    if (u.uid === currentUid) {
      onNotify('You cannot disable your own active Principal session.', 'error');
      return;
    }
    try {
      await toggleRegisteredUserActive(u);
      onNotify(`${u.displayName} ${u.active ? 'disabled' : 'activated'}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update user.', 'error');
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    if (removeTarget.uid === currentUid) {
      onNotify('You cannot remove your own active session.', 'error');
      setRemoveTarget(null);
      return;
    }
    try {
      await removeRegisteredUser(removeTarget.uid);
      onNotify(`Removed registered session for ${removeTarget.displayName}.`, 'info');
      setRemoveTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove user.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Registered Users & Access</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Add new Supervisors, Teachers, or Students, or suspend and remove active connected devices.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('supervisors')}
            className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded-xl cursor-pointer"
          >
            + Add Supervisor
          </button>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded-xl cursor-pointer"
          >
            + Add Teacher
          </button>
          <button
            type="button"
            onClick={() => onNavigate('allstu')}
            className="px-3 py-2 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            + Add Student
          </button>
        </div>
      </div>

      {!users.length ? (
        <EmptyState
          title="No connected user sessions yet"
          description="Connected devices appear here as staff, students, and parents sign into the portal."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Login Username</th>
                <th className="py-3 px-4">Portal Role</th>
                <th className="py-3 px-4">Class / Target</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-semibold text-slate-900">{u.displayName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                  <td className="py-3 px-4 text-xs font-semibold uppercase tracking-wide text-blue-900">
                    {u.role}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">
                    {u.assignedClass ? `Class ${u.assignedClass}` : u.accountKey}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    <span className={u.active ? 'text-emerald-700' : 'text-red-700'}>
                      {u.active ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggle(u)}
                        className="px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        {u.active ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(u)}
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Remove user"
                      >
                        <UserX className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Registered User"
        message={`Remove ${removeTarget?.displayName || ''} (${removeTarget?.email || ''}) from active portal sessions?`}
        confirmLabel="Remove User"
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => void handleRemove()}
      />
    </div>
  );
};

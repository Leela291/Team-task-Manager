import { useState } from 'react';
import { tasks } from '../api';
import toast from 'react-hot-toast';
import { X, Trash2 } from 'lucide-react';
import { format, isValid } from 'date-fns';

const STATUS_OPTS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'review', label: 'Review' },
  { value: 'done', label: 'Done' },
];
const PRIORITY_OPTS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export function TaskModal({ task, projectId, members, isAdmin, onClose, onSave, onDelete }) {
  const isNew = !task;
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    assigneeId: task?.assigneeId || '',
    dueDate: task?.dueDate ? task.dueDate.split('T')[0] : '',
  });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setLoading(true);
    try {
      const payload = { ...form, assigneeId: form.assigneeId || null, dueDate: form.dueDate || null };
      let res;
      if (isNew) {
        res = await tasks.create(projectId, payload);
        toast.success('Task created!');
      } else {
        res = await tasks.update(task.id, payload);
        toast.success('Task updated!');
      }
      onSave(res.data.task);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save task');
    } finally { setLoading(false); }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this task?')) return;
    try {
      await tasks.delete(task.id);
      toast.success('Task deleted');
      onDelete(task.id);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const canEditAll = isNew || isAdmin;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <span className="modal-title">{isNew ? 'New Task' : 'Edit Task'}</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {!isNew && (isAdmin || task.createdBy) && (
              <button onClick={handleDelete} className="btn btn-ghost btn-sm" style={{ color: 'var(--rust)' }}><Trash2 size={15} /></button>
            )}
            <button onClick={onClose} className="btn btn-ghost btn-sm"><X size={16} /></button>
          </div>
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {canEditAll ? (
            <div className="form-group">
              <label className="label">Title *</label>
              <input className="input" placeholder="Task title" value={form.title} onChange={e => set('title', e.target.value)} required autoFocus />
            </div>
          ) : (
            <div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 4 }}>{form.title}</h3>
            </div>
          )}

          {canEditAll && (
            <div className="form-group">
              <label className="label">Description</label>
              <textarea className="textarea" placeholder="Add details..." value={form.description} onChange={e => set('description', e.target.value)} />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="form-group">
              <label className="label">Status</label>
              <select className="select" value={form.status} onChange={e => set('status', e.target.value)}>
                {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Priority</label>
              <select className="select" value={form.priority} onChange={e => set('priority', e.target.value)} disabled={!canEditAll}>
                {PRIORITY_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          {canEditAll && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="form-group">
                <label className="label">Assignee</label>
                <select className="select" value={form.assigneeId} onChange={e => set('assigneeId', e.target.value)}>
                  <option value="">Unassigned</option>
                  {members.map(m => <option key={m.userId} value={m.userId}>{m.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="label">Due Date</label>
                <input className="input" type="date" value={form.dueDate} onChange={e => set('dueDate', e.target.value)} />
              </div>
            </div>
          )}

          {!canEditAll && task?.dueDate && (
            <p className="text-sm text-muted">Due: {isValid(new Date(task.dueDate)) ? format(new Date(task.dueDate), 'MMM d, yyyy') : task.dueDate}</p>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner" style={{ borderColor: 'white' }} /> : isNew ? 'Create Task' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

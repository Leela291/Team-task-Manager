import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { projects, tasks as tasksApi } from '../api';
import { useAuth } from '../AuthContext';
import { TaskModal } from '../components/TaskModal';
import toast from 'react-hot-toast';
import { Plus, UserPlus, Trash2, X, ArrowLeft, Settings, Users, LayoutGrid, List } from 'lucide-react';
import { format, isValid } from 'date-fns';

const COLUMNS = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];
const PRIORITY_COLORS = { urgent: 'var(--rust)', high: '#c07030', medium: '#c09040', low: 'var(--muted)' };

function MembersModal({ project, members, isAdmin, onClose, onMemberAdded, onMemberRemoved }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [loading, setLoading] = useState(false);

  const addMember = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await projects.addMember(project.id, { email, role });
      toast.success('Member added!');
      onMemberAdded(res.data.member);
      setEmail('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add member');
    } finally { setLoading(false); }
  };

  const removeMember = async (userId) => {
    if (!confirm('Remove this member?')) return;
    try {
      await projects.removeMember(project.id, userId);
      toast.success('Member removed');
      onMemberRemoved(userId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove');
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Team Members</span>
          <button onClick={onClose} className="btn btn-ghost btn-sm"><X size={16} /></button>
        </div>

        {isAdmin && (
          <form onSubmit={addMember} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            <input className="input" placeholder="member@email.com" value={email} onChange={e => setEmail(e.target.value)} style={{ flex: 1 }} />
            <select className="select" value={role} onChange={e => setRole(e.target.value)} style={{ width: 110 }}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button className="btn btn-primary btn-sm" type="submit" disabled={loading} style={{ flexShrink: 0 }}>
              {loading ? <span className="spinner" style={{ borderColor: 'white', width: 14, height: 14 }} /> : <UserPlus size={14} />}
            </button>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {members.map(m => (
            <div key={m.userId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: 'var(--paper)', border: '1px solid var(--border)' }}>
              <div>
                <p style={{ fontSize: 14, fontWeight: 500 }}>{m.name}</p>
                <p className="text-xs text-muted">{m.email}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: m.role === 'admin' ? 'var(--ink)' : 'var(--cream)', color: m.role === 'admin' ? 'white' : 'var(--muted)', fontWeight: 500 }}>
                  {m.role}
                </span>
                {isAdmin && m.role !== 'admin' && (
                  <button onClick={() => removeMember(m.userId)} className="btn btn-ghost btn-sm" style={{ color: 'var(--rust)', padding: '4px' }}>
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TaskCard({ task, onClick }) {
  return (
    <div onClick={() => onClick(task)}
      style={{ background: 'var(--white)', border: '1px solid var(--border)', borderRadius: 8, padding: 12, cursor: 'pointer', transition: 'box-shadow 0.15s, transform 0.15s', borderLeft: `3px solid ${PRIORITY_COLORS[task.priority] || 'var(--border)'}` }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = 'var(--shadow)'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = ''; e.currentTarget.style.transform = ''; }}>
      <p style={{ fontSize: 14, fontWeight: 500, lineHeight: 1.4, marginBottom: 8 }}>{task.title}</p>
      {task.description && <p className="text-xs text-muted" style={{ marginBottom: 8, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{task.description}</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className={`badge badge-${task.priority}`} style={{ fontSize: 11, padding: '2px 7px' }}>{task.priority}</span>
        <div style={{ textAlign: 'right' }}>
          {task.assigneeName && <p className="text-xs text-muted">{task.assigneeName}</p>}
          {task.dueDate && isValid(new Date(task.dueDate)) && (
            <p className={`text-xs ${task.isOverdue ? 'overdue-text' : 'text-muted'}`}>
              {task.isOverdue ? '⚠ ' : ''}{format(new Date(task.dueDate), 'MMM d')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [taskList, setTaskList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState(null); // 'create' | 'members' | task-object
  const [view, setView] = useState('kanban');
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => {
    Promise.all([
      projects.get(projectId),
      tasksApi.list(projectId),
    ]).then(([pRes, tRes]) => {
      setProject(pRes.data.project);
      setMembers(pRes.data.members);
      setTaskList(tRes.data.tasks);
    }).catch(() => navigate('/projects')).finally(() => setLoading(false));
  }, [projectId]);

  const isAdmin = project?.role === 'admin';

  const handleTaskSave = (saved) => {
    setTaskList(prev => {
      const idx = prev.findIndex(t => t.id === saved.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = saved; return n; }
      return [saved, ...prev];
    });
  };
  const handleTaskDelete = (id) => setTaskList(prev => prev.filter(t => t.id !== id));

  const deleteProject = async () => {
    if (!confirm('Delete this project and all its tasks? This cannot be undone.')) return;
    try {
      await projects.delete(projectId);
      toast.success('Project deleted');
      navigate('/projects');
    } catch { toast.error('Failed to delete project'); }
  };

  if (loading) return <div className="loading-page"><span className="spinner" /></div>;

  const filtered = filterStatus ? taskList.filter(t => t.status === filterStatus) : taskList;

  return (
    <div style={{ padding: '28px 0 60px' }}>
      <div className="container">
        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <Link to="/projects" className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 0 }}>
            <ArrowLeft size={14} /> Projects
          </Link>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ marginBottom: 4 }}>{project?.name}</h2>
              {project?.description && <p className="text-muted text-sm">{project.description}</p>}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setActiveModal('members')}><Users size={14} /> Members ({members.length})</button>
              {isAdmin && <button onClick={deleteProject} className="btn btn-ghost btn-sm" style={{ color: 'var(--rust)' }}><Trash2 size={14} /></button>}
              <button className="btn btn-primary btn-sm" onClick={() => setActiveModal('create')}><Plus size={15} /> Add Task</button>
            </div>
          </div>
        </div>

        {/* View toggle + filters */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center' }}>
          <div style={{ display: 'flex', background: 'var(--cream)', borderRadius: 8, padding: 3 }}>
            {[['kanban', <LayoutGrid size={14} />], ['list', <List size={14} />]].map(([v, icon]) => (
              <button key={v} onClick={() => setView(v)}
                style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 13, background: view === v ? 'var(--white)' : 'transparent', color: view === v ? 'var(--ink)' : 'var(--muted)', fontWeight: view === v ? 500 : 400, boxShadow: view === v ? 'var(--shadow)' : 'none' }}>
                {icon} {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          {view === 'list' && (
            <select className="select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 160 }}>
              <option value="">All Statuses</option>
              {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          )}
          <span className="text-sm text-muted" style={{ marginLeft: 'auto' }}>{taskList.length} tasks</span>
        </div>

        {/* Kanban View */}
        {view === 'kanban' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, overflowX: 'auto' }}>
            {COLUMNS.map(col => {
              const colTasks = taskList.filter(t => t.status === col.id);
              return (
                <div key={col.id} style={{ background: 'var(--cream)', borderRadius: 10, padding: '12px 10px', minHeight: 200 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, padding: '0 2px' }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{col.label}</span>
                    <span style={{ fontSize: 12, background: 'var(--border)', borderRadius: 10, padding: '1px 7px', color: 'var(--muted)' }}>{colTasks.length}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {colTasks.map(task => (
                      <TaskCard key={task.id} task={task} onClick={setActiveModal} />
                    ))}
                    <button onClick={() => setActiveModal('create')}
                      style={{ width: '100%', padding: '8px', border: '1.5px dashed var(--border)', borderRadius: 8, background: 'transparent', cursor: 'pointer', color: 'var(--muted)', fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                      <Plus size={13} /> Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* List View */}
        {view === 'list' && (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {filtered.length === 0 ? (
              <div className="empty-state">
                <p>No tasks found</p>
                <button className="btn btn-secondary btn-sm" onClick={() => setActiveModal('create')} style={{ marginTop: 12 }}><Plus size={14} /> Add Task</button>
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--paper)' }}>
                    {['Task', 'Status', 'Priority', 'Assignee', 'Due Date'].map(h => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: 'var(--muted)', letterSpacing: '0.04em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((task, i) => (
                    <tr key={task.id} onClick={() => setActiveModal(task)}
                      style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none', cursor: 'pointer', transition: 'background 0.1s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--paper)'}
                      onMouseLeave={e => e.currentTarget.style.background = ''}>
                      <td style={{ padding: '12px 16px' }}>
                        <p style={{ fontWeight: 500, fontSize: 14 }}>{task.title}</p>
                        {task.description && <p className="text-xs text-muted" style={{ marginTop: 2 }}>{task.description.slice(0, 60)}{task.description.length > 60 ? '…' : ''}</p>}
                      </td>
                      <td style={{ padding: '12px 16px' }}><span className={`badge badge-${task.status}`}>{COLUMNS.find(c => c.id === task.status)?.label}</span></td>
                      <td style={{ padding: '12px 16px' }}><span className={`badge badge-${task.priority}`}>{task.priority}</span></td>
                      <td style={{ padding: '12px 16px', fontSize: 13, color: 'var(--muted)' }}>{task.assigneeName || '—'}</td>
                      <td style={{ padding: '12px 16px', fontSize: 13 }}>
                        {task.dueDate && isValid(new Date(task.dueDate)) ? (
                          <span className={task.isOverdue ? 'overdue-text' : 'text-muted'}>
                            {task.isOverdue ? '⚠ ' : ''}{format(new Date(task.dueDate), 'MMM d, yyyy')}
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {(activeModal === 'create' || (activeModal && typeof activeModal === 'object')) && (
        <TaskModal
          task={activeModal !== 'create' ? activeModal : null}
          projectId={projectId}
          members={members}
          isAdmin={isAdmin}
          onClose={() => setActiveModal(null)}
          onSave={handleTaskSave}
          onDelete={handleTaskDelete}
        />
      )}
      {activeModal === 'members' && (
        <MembersModal
          project={project}
          members={members}
          isAdmin={isAdmin}
          onClose={() => setActiveModal(null)}
          onMemberAdded={m => setMembers(prev => [...prev, m])}
          onMemberRemoved={uid => setMembers(prev => prev.filter(m => m.userId !== uid))}
        />
      )}
    </div>
  );
}

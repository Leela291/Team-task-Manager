import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { projects } from '../api';
import toast from 'react-hot-toast';
import { Plus, X, FolderKanban, CheckCircle2, Users } from 'lucide-react';

function CreateModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ name: '', description: '' });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setLoading(true);
    try {
      const res = await projects.create(form);
      onCreate(res.data.project);
      toast.success('Project created!');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create project');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">New Project</span>
          <button onClick={onClose} className="btn btn-ghost btn-sm"><X size={16} /></button>
        </div>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="label">Project Name *</label>
            <input className="input" placeholder="e.g. Website Redesign" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required autoFocus />
          </div>
          <div className="form-group">
            <label className="label">Description</label>
            <textarea className="textarea" placeholder="What is this project about?" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner" style={{ borderColor: 'white' }} /> : <><Plus size={15} /> Create Project</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    projects.list().then(r => setList(r.data.projects)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-page"><span className="spinner" /></div>;

  return (
    <div style={{ padding: '32px 0 60px' }}>
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Projects</h2>
            <p className="text-muted">{list.length} project{list.length !== 1 ? 's' : ''} total</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> New Project
          </button>
        </div>

        {list.length === 0 ? (
          <div className="card empty-state">
            <FolderKanban size={48} style={{ margin: '0 auto 16px', display: 'block' }} />
            <h3>No projects yet</h3>
            <p style={{ marginTop: 8, marginBottom: 20 }}>Create your first project to get started</p>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Create Project</button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
            {list.map(p => {
              const pct = p.taskCount > 0 ? Math.round((p.completedCount / p.taskCount) * 100) : 0;
              return (
                <Link key={p.id} to={`/projects/${p.id}`} style={{ textDecoration: 'none' }}>
                  <div className="card" style={{ cursor: 'pointer', transition: 'transform 0.15s, box-shadow 0.15s', height: '100%' }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-lg)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                      <h3 style={{ fontSize: '1.05rem' }}>{p.name}</h3>
                      <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: p.role === 'admin' ? 'var(--ink)' : 'var(--cream)', color: p.role === 'admin' ? 'white' : 'var(--muted)', fontWeight: 500, flexShrink: 0, marginLeft: 8 }}>
                        {p.role}
                      </span>
                    </div>
                    {p.description && <p className="text-sm text-muted" style={{ marginBottom: 16, lineHeight: 1.5 }}>{p.description}</p>}
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                        <span className="text-xs text-muted">{p.completedCount}/{p.taskCount} tasks done</span>
                        <span className="text-xs font-medium">{pct}%</span>
                      </div>
                      <div className="progress-bar"><div className="progress-fill" style={{ width: pct + '%' }} /></div>
                    </div>
                    <div style={{ display: 'flex', gap: 16 }}>
                      <span className="text-xs text-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Users size={12} /> {p.memberCount}</span>
                      <span className="text-xs text-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><CheckCircle2 size={12} /> {p.taskCount} tasks</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      {showCreate && <CreateModal onClose={() => setShowCreate(false)} onCreate={p => setList(l => [p, ...l])} />}
    </div>
  );
}

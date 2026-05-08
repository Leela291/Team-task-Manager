import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboard } from '../api';
import { useAuth } from '../AuthContext';
import { AlertCircle, CheckCircle2, Clock, Circle, Eye, TrendingUp } from 'lucide-react';
import { format, isValid } from 'date-fns';

const STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' };

function StatCard({ label, value, icon, color }) {
  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 20 }}>
      <div style={{ width: 44, height: 44, borderRadius: 10, background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 24, fontWeight: 600, fontFamily: 'DM Serif Display, serif' }}>{value}</div>
        <div className="text-sm text-muted">{label}</div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboard.stats().then(r => setStats(r.data.stats)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-page"><span className="spinner" /></div>;

  const completion = stats?.myTasks > 0 ? Math.round((stats.byStatus.done / stats.myTasks) * 100) : 0;

  return (
    <div style={{ padding: '32px 0 60px' }}>
      <div className="container">
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ marginBottom: 4 }}>Good day, {user?.name?.split(' ')[0]}</h2>
          <p className="text-muted">Here's what's happening across your projects</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 36 }}>
          <StatCard label="Projects" value={stats?.totalProjects ?? 0} icon={<TrendingUp size={20} />} color="var(--slate)" />
          <StatCard label="My Tasks" value={stats?.myTasks ?? 0} icon={<Circle size={20} />} color="var(--muted)" />
          <StatCard label="In Progress" value={stats?.byStatus?.in_progress ?? 0} icon={<Clock size={20} />} color="var(--slate)" />
          <StatCard label="Overdue" value={stats?.overdueTasks ?? 0} icon={<AlertCircle size={20} />} color="var(--rust)" />
          <StatCard label="Completed" value={stats?.byStatus?.done ?? 0} icon={<CheckCircle2 size={20} />} color="var(--sage)" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {/* Task breakdown */}
          <div className="card">
            <h3 style={{ marginBottom: 20 }}>My Task Breakdown</h3>
            {stats?.myTasks === 0 ? (
              <div className="empty-state" style={{ padding: '30px 0' }}>
                <p>No tasks assigned to you yet</p>
                <Link to="/projects" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>Browse Projects</Link>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="text-sm text-muted">Overall completion</span>
                    <span className="text-sm font-medium">{completion}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: completion + '%' }} />
                  </div>
                </div>
                {Object.entries(stats.byStatus).map(([status, count]) => (
                  <div key={status} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <span className={`badge badge-${status}`}>{STATUS_LABELS[status]}</span>
                    <span style={{ fontSize: 18, fontWeight: 600, fontFamily: 'DM Serif Display, serif' }}>{count}</span>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* Recent tasks */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3>Recent Activity</h3>
            </div>
            {!stats?.recentTasks?.length ? (
              <div className="empty-state" style={{ padding: '30px 0' }}>
                <p>No recent tasks</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stats.recentTasks.map(task => (
                  <div key={task.id} style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--paper)', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="truncate font-medium" style={{ fontSize: 14 }}>{task.title}</p>
                        <p className="text-xs text-muted">{task.projectName}</p>
                      </div>
                      <span className={`badge badge-${task.status}`} style={{ flexShrink: 0 }}>{STATUS_LABELS[task.status]}</span>
                    </div>
                    {task.dueDate && (
                      <p className={`text-xs mt-1 ${task.isOverdue ? 'overdue-text' : 'text-muted'}`}>
                        {task.isOverdue ? '⚠ Overdue · ' : 'Due '}
                        {isValid(new Date(task.dueDate)) ? format(new Date(task.dueDate), 'MMM d') : ''}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

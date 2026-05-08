const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticate, requireProjectRole } = require('../middleware/auth');

const router = express.Router();

const VALID_STATUSES = ['todo', 'in_progress', 'review', 'done'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

// GET /api/projects/:projectId/tasks
router.get('/projects/:projectId/tasks', authenticate, requireProjectRole(null), (req, res) => {
  const { status, assigneeId, priority } = req.query;
  let tasks = db.get('tasks').filter({ projectId: req.params.projectId }).value();

  if (status) tasks = tasks.filter(t => t.status === status);
  if (assigneeId) tasks = tasks.filter(t => t.assigneeId === assigneeId);
  if (priority) tasks = tasks.filter(t => t.priority === priority);

  const enriched = tasks.map(task => {
    const assignee = task.assigneeId ? db.get('users').find({ id: task.assigneeId }).value() : null;
    const creator = db.get('users').find({ id: task.createdBy }).value();
    return {
      ...task,
      assigneeName: assignee?.name || null,
      assigneeEmail: assignee?.email || null,
      creatorName: creator?.name || null,
      isOverdue: task.dueDate && task.status !== 'done' && new Date(task.dueDate) < new Date()
    };
  });

  res.json({ tasks: enriched });
});

// POST /api/projects/:projectId/tasks
router.post('/projects/:projectId/tasks', authenticate, requireProjectRole(null), (req, res) => {
  const { title, description, assigneeId, priority, dueDate, status } = req.body;
  if (!title) return res.status(400).json({ error: 'Task title is required' });

  if (status && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
  }
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `Priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
  }

  // Validate assignee is project member
  if (assigneeId) {
    const project = req.project;
    const isOwner = assigneeId === project.createdBy;
    const isMember = db.get('projectMembers').find({ projectId: req.params.projectId, userId: assigneeId }).value();
    if (!isOwner && !isMember) {
      return res.status(400).json({ error: 'Assignee must be a project member' });
    }
  }

  const task = {
    id: uuidv4(),
    projectId: req.params.projectId,
    title: title.trim(),
    description: description?.trim() || '',
    status: status || 'todo',
    priority: priority || 'medium',
    assigneeId: assigneeId || null,
    dueDate: dueDate || null,
    createdBy: req.user.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.get('tasks').push(task).write();

  const assignee = task.assigneeId ? db.get('users').find({ id: task.assigneeId }).value() : null;
  const creator = db.get('users').find({ id: task.createdBy }).value();

  res.status(201).json({
    task: {
      ...task,
      assigneeName: assignee?.name || null,
      assigneeEmail: assignee?.email || null,
      creatorName: creator?.name || null,
      isOverdue: task.dueDate && task.status !== 'done' && new Date(task.dueDate) < new Date()
    }
  });
});

// GET /api/tasks/:taskId
router.get('/tasks/:taskId', authenticate, (req, res) => {
  const task = db.get('tasks').find({ id: req.params.taskId }).value();
  if (!task) return res.status(404).json({ error: 'Task not found' });

  // Check project access
  const project = db.get('projects').find({ id: task.projectId }).value();
  const isOwner = project.createdBy === req.user.id;
  const isMember = db.get('projectMembers').find({ projectId: task.projectId, userId: req.user.id }).value();
  if (!isOwner && !isMember) return res.status(403).json({ error: 'Access denied' });

  const assignee = task.assigneeId ? db.get('users').find({ id: task.assigneeId }).value() : null;
  const creator = db.get('users').find({ id: task.createdBy }).value();
  res.json({
    task: {
      ...task,
      assigneeName: assignee?.name || null,
      creatorName: creator?.name || null,
      isOverdue: task.dueDate && task.status !== 'done' && new Date(task.dueDate) < new Date()
    }
  });
});

// PUT /api/tasks/:taskId
router.put('/tasks/:taskId', authenticate, (req, res) => {
  const task = db.get('tasks').find({ id: req.params.taskId }).value();
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const project = db.get('projects').find({ id: task.projectId }).value();
  const isOwner = project.createdBy === req.user.id;
  const membership = db.get('projectMembers').find({ projectId: task.projectId, userId: req.user.id }).value();
  if (!isOwner && !membership) return res.status(403).json({ error: 'Access denied' });

  // Members can only update status/assignee on tasks assigned to them, admins can update everything
  const isAdmin = isOwner || membership?.role === 'admin';

  const { title, description, assigneeId, priority, dueDate, status } = req.body;

  if (status && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid status` });
  }
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `Invalid priority` });
  }

  const updates = { updatedAt: new Date().toISOString() };
  if (status !== undefined) updates.status = status;
  if (isAdmin) {
    if (title !== undefined) updates.title = title.trim();
    if (description !== undefined) updates.description = description.trim();
    if (assigneeId !== undefined) updates.assigneeId = assigneeId;
    if (priority !== undefined) updates.priority = priority;
    if (dueDate !== undefined) updates.dueDate = dueDate;
  }

  db.get('tasks').find({ id: req.params.taskId }).assign(updates).write();
  const updated = db.get('tasks').find({ id: req.params.taskId }).value();
  const assignee = updated.assigneeId ? db.get('users').find({ id: updated.assigneeId }).value() : null;
  res.json({
    task: {
      ...updated,
      assigneeName: assignee?.name || null,
      isOverdue: updated.dueDate && updated.status !== 'done' && new Date(updated.dueDate) < new Date()
    }
  });
});

// DELETE /api/tasks/:taskId (admin or creator only)
router.delete('/tasks/:taskId', authenticate, (req, res) => {
  const task = db.get('tasks').find({ id: req.params.taskId }).value();
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const project = db.get('projects').find({ id: task.projectId }).value();
  const isProjectOwner = project.createdBy === req.user.id;
  const membership = db.get('projectMembers').find({ projectId: task.projectId, userId: req.user.id }).value();
  const isAdmin = isProjectOwner || membership?.role === 'admin';
  const isTaskCreator = task.createdBy === req.user.id;

  if (!isAdmin && !isTaskCreator) return res.status(403).json({ error: 'Insufficient permissions' });

  db.get('tasks').remove({ id: req.params.taskId }).write();
  res.json({ message: 'Task deleted' });
});

// GET /api/dashboard - user's dashboard stats
router.get('/dashboard', authenticate, (req, res) => {
  const userId = req.user.id;

  const ownedProjectIds = db.get('projects').filter({ createdBy: userId }).map('id').value();
  const memberProjectIds = db.get('projectMembers').filter({ userId }).map('projectId').value();
  const allProjectIds = [...new Set([...ownedProjectIds, ...memberProjectIds])];

  const allTasks = db.get('tasks').filter(t => allProjectIds.includes(t.projectId)).value();
  const myTasks = allTasks.filter(t => t.assigneeId === userId);
  const now = new Date();

  const stats = {
    totalProjects: allProjectIds.length,
    totalTasks: allTasks.length,
    myTasks: myTasks.length,
    byStatus: {
      todo: myTasks.filter(t => t.status === 'todo').length,
      in_progress: myTasks.filter(t => t.status === 'in_progress').length,
      review: myTasks.filter(t => t.status === 'review').length,
      done: myTasks.filter(t => t.status === 'done').length,
    },
    overdueTasks: myTasks.filter(t => t.dueDate && t.status !== 'done' && new Date(t.dueDate) < now).length,
    recentTasks: allTasks
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map(task => {
        const project = db.get('projects').find({ id: task.projectId }).value();
        const assignee = task.assigneeId ? db.get('users').find({ id: task.assigneeId }).value() : null;
        return {
          ...task,
          projectName: project?.name,
          assigneeName: assignee?.name,
          isOverdue: task.dueDate && task.status !== 'done' && new Date(task.dueDate) < now
        };
      })
  };

  res.json({ stats });
});

module.exports = router;

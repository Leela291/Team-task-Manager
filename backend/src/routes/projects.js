const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticate, requireProjectRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/projects - list user's projects
router.get('/', authenticate, (req, res) => {
  const userId = req.user.id;

  const ownedProjects = db.get('projects').filter({ createdBy: userId }).value();
  const memberProjectIds = db.get('projectMembers')
    .filter({ userId })
    .map('projectId')
    .value();
  const memberProjects = db.get('projects')
    .filter(p => memberProjectIds.includes(p.id) && p.createdBy !== userId)
    .value();

  const allProjects = [...ownedProjects, ...memberProjects].map(project => {
    const memberCount = db.get('projectMembers').filter({ projectId: project.id }).value().length + 1;
    const taskCount = db.get('tasks').filter({ projectId: project.id }).value().length;
    const completedCount = db.get('tasks').filter({ projectId: project.id, status: 'done' }).value().length;
    const role = project.createdBy === userId ? 'admin' :
      db.get('projectMembers').find({ projectId: project.id, userId }).value()?.role || 'member';
    return { ...project, memberCount, taskCount, completedCount, role };
  });

  res.json({ projects: allProjects });
});

// POST /api/projects - create project
router.post('/', authenticate, (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });

  const project = {
    id: uuidv4(),
    name: name.trim(),
    description: description?.trim() || '',
    createdBy: req.user.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.get('projects').push(project).write();
  res.status(201).json({ project: { ...project, role: 'admin', memberCount: 1, taskCount: 0, completedCount: 0 } });
});

// GET /api/projects/:projectId
router.get('/:projectId', authenticate, requireProjectRole(null), (req, res) => {
  const project = req.project;
  const members = db.get('projectMembers').filter({ projectId: project.id }).value().map(m => {
    const user = db.get('users').find({ id: m.userId }).value();
    return { ...m, name: user?.name, email: user?.email };
  });
  const creator = db.get('users').find({ id: project.createdBy }).value();
  const allMembers = [
    { userId: creator.id, name: creator.name, email: creator.email, role: 'admin', projectId: project.id },
    ...members
  ];
  res.json({ project: { ...project, role: req.projectRole }, members: allMembers });
});

// PUT /api/projects/:projectId - update project (admin only)
router.put('/:projectId', authenticate, requireProjectRole(['admin']), (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });

  db.get('projects').find({ id: req.params.projectId }).assign({
    name: name.trim(),
    description: description?.trim() || '',
    updatedAt: new Date().toISOString()
  }).write();

  const updated = db.get('projects').find({ id: req.params.projectId }).value();
  res.json({ project: updated });
});

// DELETE /api/projects/:projectId (admin only)
router.delete('/:projectId', authenticate, requireProjectRole(['admin']), (req, res) => {
  const projectId = req.params.projectId;
  db.get('projects').remove({ id: projectId }).write();
  db.get('tasks').remove({ projectId }).write();
  db.get('projectMembers').remove({ projectId }).write();
  res.json({ message: 'Project deleted' });
});

// POST /api/projects/:projectId/members - add member (admin only)
router.post('/:projectId/members', authenticate, requireProjectRole(['admin']), (req, res) => {
  const { email, role } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const targetUser = db.get('users').find({ email: email.toLowerCase().trim() }).value();
  if (!targetUser) return res.status(404).json({ error: 'User not found' });
  if (targetUser.id === req.project.createdBy) {
    return res.status(400).json({ error: 'User is already the project owner' });
  }

  const existing = db.get('projectMembers').find({ projectId: req.params.projectId, userId: targetUser.id }).value();
  if (existing) return res.status(409).json({ error: 'User is already a member' });

  const membership = {
    id: uuidv4(),
    projectId: req.params.projectId,
    userId: targetUser.id,
    role: role === 'admin' ? 'admin' : 'member',
    joinedAt: new Date().toISOString()
  };
  db.get('projectMembers').push(membership).write();
  res.status(201).json({ member: { ...membership, name: targetUser.name, email: targetUser.email } });
});

// DELETE /api/projects/:projectId/members/:userId (admin only)
router.delete('/:projectId/members/:userId', authenticate, requireProjectRole(['admin']), (req, res) => {
  const { projectId, userId } = req.params;
  if (userId === req.project.createdBy) {
    return res.status(400).json({ error: 'Cannot remove project owner' });
  }
  db.get('projectMembers').remove({ projectId, userId }).write();
  res.json({ message: 'Member removed' });
});

module.exports = router;

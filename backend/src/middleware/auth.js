const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-secret-key-2024';

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.get('users').find({ id: decoded.id }).value();
    if (!user) return res.status(401).json({ error: 'Invalid token' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const requireProjectRole = (roles) => (req, res, next) => {
  const projectId = req.params.projectId || req.body.projectId;
  const project = db.get('projects').find({ id: projectId }).value();
  if (!project) return res.status(404).json({ error: 'Project not found' });

  // Creator is always admin
  if (project.createdBy === req.user.id) {
    req.projectRole = 'admin';
    req.project = project;
    return next();
  }

  const membership = db.get('projectMembers')
    .find({ projectId, userId: req.user.id }).value();
  if (!membership) return res.status(403).json({ error: 'Not a project member' });
  if (roles && !roles.includes(membership.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  req.projectRole = membership.role;
  req.project = project;
  next();
};

module.exports = { authenticate, requireProjectRole, JWT_SECRET };

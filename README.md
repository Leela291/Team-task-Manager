# TaskFlow — Team Task Manager

A full-stack project & task management app with role-based access control.

## Features

- **Auth** — JWT-based signup/login
- **Projects** — Create, manage, delete projects
- **Teams** — Invite members by email, assign Admin or Member roles
- **Tasks** — Create tasks with title, description, status, priority, assignee, due date
- **Kanban Board** — Drag-free visual board with 4 columns (To Do → In Progress → Review → Done)
- **List View** — Filterable table view of all tasks
- **Dashboard** — Stats: projects, task breakdown, overdue count, recent activity
- **RBAC** — Admins can manage everything; Members can update status on their tasks

## Tech Stack

| Layer | Tech |
|---|---|
| Backend | Node.js + Express |
| Database | lowdb (JSON file, zero-config) |
| Auth | JWT + bcryptjs |
| Frontend | React + Vite |
| Routing | React Router v6 |
| HTTP | Axios |
| Deployment | Railway |

## Local Development

```bash
# Install all deps
npm install --prefix backend
npm install --prefix frontend

# Start backend (port 3001)
cd backend && npm start

# Start frontend (port 5173, proxies /api to 3001)
cd frontend && npm run dev
```

## Deploy to Railway

1. Push to GitHub
2. New project → Deploy from GitHub repo
3. Railway auto-detects `railway.toml` — build + start commands are preset
4. Add env var: `JWT_SECRET=your-secret-here`
5. Done — live URL provided by Railway

## API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | /api/auth/signup | — | Create account |
| POST | /api/auth/login | — | Login |
| GET | /api/auth/me | ✓ | Current user |
| GET | /api/projects | ✓ | List user's projects |
| POST | /api/projects | ✓ | Create project |
| GET | /api/projects/:id | ✓ | Project + members |
| PUT | /api/projects/:id | Admin | Update project |
| DELETE | /api/projects/:id | Admin | Delete project |
| POST | /api/projects/:id/members | Admin | Add member |
| DELETE | /api/projects/:id/members/:uid | Admin | Remove member |
| GET | /api/projects/:id/tasks | ✓ | List tasks |
| POST | /api/projects/:id/tasks | ✓ | Create task |
| PUT | /api/tasks/:id | ✓ | Update task |
| DELETE | /api/tasks/:id | Admin/Creator | Delete task |
| GET | /api/dashboard | ✓ | Dashboard stats |

## Role Permissions

| Action | Admin | Member |
|---|---|---|
| Create/delete project | ✓ | ✗ |
| Add/remove members | ✓ | ✗ |
| Create tasks | ✓ | ✓ |
| Edit all task fields | ✓ | ✗ |
| Update task status | ✓ | ✓ (own tasks) |
| Delete tasks | ✓ | Creator only |

# 9Chum Manager — Tech Stack Proposal

**Product:** 9Chum Manager  
**Document Type:** Technical Stack Recommendation  
**Version:** v1.0  
**Scope:** Phase 1 — Core Internal Work & Chat Management System

---

## 1. Recommended Stack Overview

| Layer | Recommended Technology |
|---|---|
| Language | TypeScript |
| Frontend | Next.js + React |
| UI | Tailwind CSS + shadcn/ui |
| Data Fetching | TanStack Query |
| Client State | Zustand |
| Rich Text Editor | Tiptap |
| Backend | NestJS |
| API Style | REST API |
| Realtime Chat | Socket.IO + NestJS WebSocket Gateway |
| Database | PostgreSQL |
| ORM | Prisma |
| Search | PostgreSQL Full-text Search |
| Queue / Background Jobs | BullMQ |
| Cache / Queue Backend | Redis |
| File Storage | Cloudflare R2 / AWS S3 / MinIO |
| Auth | Custom Email + Password Auth |
| Deploy | Docker + VPS / Cloud Server |
| Monitoring | Sentry + Server Logs |
| CI/CD | GitHub Actions |

---

## 2. Recommended Architecture

```text
Frontend: Next.js
        ↓
Backend API: NestJS
        ↓
PostgreSQL + Prisma

Realtime:
Next.js Client ↔ Socket.IO ↔ NestJS WebSocket Gateway

File Upload:
Frontend → Backend Validate → S3-compatible Storage

Background Jobs:
NestJS → BullMQ + Redis → Cleanup Trash, Deadline Notification
```

The project should separate frontend and backend clearly because 9Chum Manager has complex backend requirements including role-based permissions, realtime chat, file upload validation, notification, scheduled jobs, soft delete, and activity logs.

---

## 3. Frontend Stack

### Recommended

```text
Next.js
React
TypeScript
Tailwind CSS
shadcn/ui
TanStack Query
Zustand
Tiptap
Socket.IO Client
```

### Why this stack

Next.js is suitable for an internal web app with dashboard, task management, employee directory, chat layout, and protected routes.

Tailwind CSS and shadcn/ui help the team build UI quickly and consistently, especially for:

- Task tables
- Status badges
- Priority badges
- Modals
- Confirmation dialogs
- Employee cards
- Chat layout
- Notification dropdown

TanStack Query should be used for server state such as:

- Task list
- Task detail
- User list
- Chat workspace list
- Thread list
- Notification list

Zustand should be used only for lightweight client-side state such as:

- Current selected Chat Workspace
- Current selected thread
- UI filters
- Sidebar open/close
- Temporary editor states

Tiptap should be used for rich text fields:

- Task description
- Task comments
- Chat messages

---

## 4. Backend Stack

### Recommended

```text
NestJS
TypeScript
REST API
WebSocket Gateway
JWT / HTTP-only Cookie Session
Role Guard
Permission Guard
BullMQ
Redis
```

### Why NestJS

NestJS is suitable because the backend should be modular and maintainable.

Suggested backend modules:

```text
AuthModule
UserModule
TaskModule
TaskCommentModule
ChatModule
FileModule
NotificationModule
PermissionModule
JobModule
```

The backend must handle:

- Login by internal email domain
- Admin-created users
- Role-based access control
- Permission matrix
- Task owner and assignees
- Activity logs
- Soft delete and Trash
- Realtime chat
- Mention parsing
- File validation
- Notification events
- Scheduled jobs

All permissions must be checked on the backend. The frontend may hide buttons, but the backend must be the final source of truth.

---

## 5. Database

### Recommended

```text
PostgreSQL
Prisma ORM
```

### Why PostgreSQL

PostgreSQL is suitable because 9Chum Manager has many relational entities:

- Users
- Tasks
- Task assignees
- Task comments
- Task activity logs
- Chat workspaces
- Chat workspace members
- Chat threads
- Chat messages
- Chat attachments
- Notifications

### Why Prisma

Prisma helps the team manage:

- Schema definition
- Database migrations
- Type-safe queries
- Relationship handling
- Consistent database access from TypeScript

---

## 6. Realtime Chat

### Recommended

```text
Socket.IO
NestJS WebSocket Gateway
Redis Adapter when scaling multiple backend instances
```

Realtime events required in Phase 1:

- New message
- Delete message
- Delete thread
- Pin/unpin thread
- Pin/unpin message
- File uploaded
- Task linked to thread
- Notification created

Suggested Socket.IO rooms:

```text
user:{userId}
workspace:{chatWorkspaceId}
thread:{threadId}
```

Examples:

```text
user:123
workspace:abc
thread:xyz
```

---

## 7. Search

### Phase 1 Recommendation

```text
PostgreSQL Full-text Search
```

Do not add Elasticsearch or OpenSearch in Phase 1 unless absolutely necessary.

Search Chat should support:

- Thread title
- Message content
- Sender
- File name
- Chat Workspace filter
- Time range filter

Suggested structure for rich text search:

```text
content_json  → used for rendering rich text
content_text  → used for search
```

Use `content_text` for indexing/searching message and comment content.

---

## 8. File Storage

### Recommended Options

| Option | When to Use |
|---|---|
| Cloudflare R2 | Recommended for simple cloud storage and good cost control |
| AWS S3 | Use if the company already uses AWS |
| MinIO | Use if the company wants self-hosted S3-compatible storage |

### Phase 1 File Rules

```text
Max file size: 50MB/file
Allowed extensions: JPG, JPEG, PNG, PDF, DOCX, XLSX, PPTX, ZIP
Preview extensions: JPG, JPEG, PNG
```

### Backend validation required

The backend must validate:

- File size
- File extension
- MIME type
- User upload permission
- Thread access permission

### File behavior

- JPG/PNG should have image preview.
- PDF/DOCX/XLSX/PPTX/ZIP should be downloadable.
- If a message is soft deleted, its files are hidden.
- If a thread is soft deleted, all files inside the thread are hidden.
- After 30 days, deleted files should be permanently removed by a background job.

---

## 9. Authentication

### Recommended

```text
Custom Email + Password Auth
Password Hash: Argon2 or bcrypt
Session: HTTP-only Cookie or JWT in HTTP-only Cookie
```

### Why custom auth

9Chum Manager has specific account rules:

- User cannot self-register.
- Admin creates all users.
- Only emails under the configured company domain can be used.
- User cannot change their own email.
- User cannot delete their own account.
- User can change password.
- Admin can reset password.

### Required auth behavior

- Passwords must never be stored as plain text.
- Inactive users cannot log in.
- Users with `must_change_password = true` must change password after first login.
- All protected API routes must require authentication.
- All write actions must check authorization.

---

## 10. Background Jobs

### Recommended

```text
BullMQ + Redis
```

Jobs needed in Phase 1:

- Permanently delete soft-deleted tasks after 30 days.
- Permanently delete soft-deleted threads/messages/files after 30 days.
- Create deadline notifications:
  - Due in 1 day
  - Due today
  - Overdue
- Cleanup orphan files if upload fails midway.

Redis is also useful later if Socket.IO needs to scale to multiple backend instances.

---

## 11. Rich Text Storage

Use Tiptap JSON for rich text fields.

Recommended fields:

```text
description_json
content_json
content_text
```

Examples:

### Task

```text
tasks.description_json
tasks.description_text
```

### Task Comment

```text
task_comments.content_json
task_comments.content_text
```

### Chat Message

```text
chat_messages.content_json
chat_messages.content_text
```

Why:

- JSON is better for rendering/editing rich text.
- Plain text is better for search.
- Mentions can be parsed and stored separately.
- The system can support future editor extensions more easily.

---

## 12. Deployment Recommendation

### Option A — Simple VPS with Docker Compose

Recommended for a controlled internal system.

Services:

```text
frontend
backend
postgres
redis
minio, if self-hosted storage is selected
nginx
```

Pros:

- Cost controlled
- Easy to understand
- Good for internal product
- Simple backup strategy

Cons:

- Team needs basic DevOps knowledge
- Need to manage server, SSL, backup, logs

### Option B — Hybrid Cloud

Recommended if the team wants easier operations.

```text
Frontend: Vercel
Backend: VPS / Render / Fly.io / Railway
Database: Managed PostgreSQL
Storage: Cloudflare R2
Redis: Managed Redis / Upstash
```

Pros:

- Easier maintenance
- Less DevOps overhead
- Better managed services

Cons:

- More external services
- Monthly cost may increase

### Suggested choice for 9Chum Manager

For Phase 1:

```text
Frontend: Next.js on Vercel or Docker
Backend: NestJS on VPS Docker
Database: PostgreSQL on managed service or VPS
Storage: Cloudflare R2
Redis: Managed Redis or VPS Redis
```

---

## 13. Recommended Monorepo Structure

```text
9chum-manager/
  apps/
    web/                  # Next.js frontend
    api/                  # NestJS backend
  packages/
    shared/               # Shared types, enums, constants
    ui/                   # Optional shared UI components
  prisma/
    schema.prisma
    migrations/
  docs/
    prd.md
    tech-stack.md
    permission-matrix.md
  docker/
    docker-compose.yml
  README.md
```

### Shared package should include

```text
Role enum
Task status enum
Task priority enum
Permission constants
File upload constants
Notification type enum
Common API types
```

---

## 14. Suggested Backend Modules

```text
AuthModule
SettingsModule
UserModule
TaskModule
TaskCommentModule
TaskActivityLogModule
ChatWorkspaceModule
ChatThreadModule
ChatMessageModule
ChatAttachmentModule
MentionModule
NotificationModule
FileModule
SearchModule
PermissionModule
JobModule
```

---

## 15. Suggested API Groups

```text
/auth
/settings
/users
/tasks
/tasks/:id/comments
/tasks/:id/activity-logs
/tasks/trash
/chat/workspaces
/chat/workspaces/:id/members
/chat/threads
/chat/threads/:id/messages
/chat/threads/:id/attachments
/chat/search
/notifications
/files
```

---

## 16. Suggested Database Tables

```text
settings
users
tasks
task_assignees
task_comments
task_activity_logs
chat_workspaces
chat_workspace_members
chat_threads
chat_thread_members
chat_messages
chat_attachments
task_thread_links
mentions
notifications
```

---

## 17. Technologies Not Recommended for Phase 1

| Technology | Reason |
|---|---|
| Elasticsearch / OpenSearch | PostgreSQL Full-text Search is enough for Phase 1 |
| Kubernetes | Too heavy for the current product stage |
| Microservices | Adds unnecessary complexity |
| GraphQL | REST API is simpler to build, debug, and test |
| Native Mobile App | Responsive web should be enough for Phase 1 |
| Firebase-only architecture | Custom permission and backend jobs may become hard to control |
| Supabase-only architecture | Fast to start, but complex custom permission/realtime/job flow may become limiting |

---

## 18. Final Recommended Stack

```text
Next.js
React
TypeScript
Tailwind CSS
shadcn/ui
TanStack Query
Zustand
Tiptap
NestJS
REST API
Socket.IO
PostgreSQL
Prisma
PostgreSQL Full-text Search
Redis
BullMQ
Cloudflare R2 / S3 / MinIO
Docker
GitHub Actions
Sentry
```

---

## 19. Final Recommendation

For 9Chum Manager Phase 1, the recommended technical foundation is:

```text
Next.js + NestJS + PostgreSQL + Prisma + Socket.IO + Redis + BullMQ + Tiptap + S3-compatible Storage
```

This stack is recommended because it is:

- Suitable for a modern internal web app
- Strong for role-based permission systems
- Good for task management with relational data
- Suitable for realtime chat
- Suitable for file upload and storage
- Easy to split between frontend/backend teams
- Scalable enough for later growth
- Not overly complex for Phase 1


# APIs and role permissions

All routes except health, public config and login start with server authentication. Unsafe methods require CSRF header from /api/me, same-origin request, and a valid session. Registration is deliberately disabled in favor of admin provisioning.

| Method & endpoint | Description |
|---|---|
| GET /api/health | Health and storage mode; no credentials |
| GET /api/public-config | Demo indicator |
| POST /api/login | Email/password; sets HttpOnly cookie, returns sanitized user and CSRF token |
| POST /api/register | Rejects; accounts require admin provisioning |
| GET /api/me | Current authenticated account and CSRF token |
| POST /api/logout | Revokes current session |
| POST /api/password | Current password + new password; revokes existing session |
| PATCH /api/profile | Name and phone only |
| GET /api/users | Row-scoped user directory |
| POST /api/users | Admin provisions a college account with temporary password and role |
| PATCH /api/users/:email | Admin activation/reset/assignment; revokes existing sessions |
| GET /api/overview | Live scoped metrics and notices |
| POST /api/assistant | Local rules-based answer |
| GET /api/practice | Original quiz questions, prompts and own history |
| POST /api/practice | Server marks answers |
| POST /api/files | Multipart file, private storage; size/type/quota limits |
| GET /api/files/:id | Download by owner or record read permission |
| GET /api/records/:kind | Read authorized records only |
| POST /api/records/:kind | Create validated record if role permits |
| PATCH /api/records/:kind/:id | Update authorized editable record; fixed identity keys |
| DELETE /api/records/:kind/:id | Delete allowed record if unreferenced; published marks protected |
| POST /api/records/:kind/:id/status | Specific authorized transition (marks, requests, submissions) |

Body schemas are authoritative in src/domain.js. Authentication is src/security.js; data contracts, relations and permissions are src/portal.js. User-facing UI never provides trust in role fields; all decisions use server session account. API responses do not include password hashes. No password fallback, no raw database URL disclosure, no source/static leakage. No public access to student data.

## Key roles

- Admin: full institutional scope. Creates accounts and catalogs, allocations, notices, events, jobs, routes. Publishes/reopens marks, reviews requests. Audit visibility.
- HOD: department scope, no global account creation, publishes submitted marks, reviews department requests, enters academic data and department notices.
- Faculty: only assigned academic subjects for attendance and results editing; reads teaching/class materials, reviews submissions for assigned subjects.
- Student: self and assigned-class materials; published results only; can submit assignments/requests, apply to jobs, register/withdraw events. No ability to write attendance, marks or privileged accounts.

## Security notes

Uploads limited to PDF/TXT/CSV, attachment disposition only; this is not a malware scanner. bcrypt cost 12, 8-hour sessions, random tokens, hashed session keys, login throttling, same-origin CSRF checks, validation, dependency audit and role-based tests. Single-process mutation serialization is appropriate for a controlled pilot, not a horizontally scaled production cluster. No public signup, password reset tokens or email delivery are simulated. Admin generates temporary credentials through institution-approved channels.

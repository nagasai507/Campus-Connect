# Campus Connect — Master Development Document V2
## Objective and delivery status

Transform the original final-year project into a maintainable institutional portal, starting with a zero-cash synthetic-data pilot. The release implements role-specific workflows and a persistent backend, not the former localStorage-based demo. Original main remains intact; preserve the visual identity rather than replace everything. Official rollout requires college approval, secure hosting, verified roles and data stewardship.

## Architecture

Browser (responsive HTML/CSS/vanilla JS) → same-origin Express routes → session authentication + authorization + schema validation → repository abstraction → MongoDB V2 collection in institutional mode or explicitly local SQLite for demonstration. Uploaded files are attachment-only authenticated downloads, not served statically. No raw-code execution endpoint. No external AI access by default. All student, faculty and admin operations use one app with server-validated role scopes.

## Data model

Separate logical document kinds in the V2 collection. Each document has a stable unique kind/key and payload; indexed unique kind/key enforces deterministic IDs for unique records. SQLite demo mirrors the same logical model. Legacy collections are not read or automatically migrated.

| Kind | Key fields and relationships |
|---|---|
| users | email (unique stable ID), college ID, name, role, departmentId, classId (student only), phone, bcrypt hash, active, authVersion, mustChange |
| departments | unique code, name |
| classes | departmentId, year, semester, section; unique combination |
| subjects | classId, code, name, credits; unique class + code |
| allocations | facultyId → users, subjectId → subjects; unique pair |
| attendance | studentId, subjectId, date, status; unique student/subject/date |
| results | studentId, subjectId, assessment, marks, maximum, status; unique student/subject/assessment |
| notes | subjectId, title, description, private file reference |
| notices | audience departmentId (optional), title, message, date |
| events | date, time, venue, description, capacity |
| registrations | eventId, owner student; unique pair |
| jobs | company, role, eligibility, location, application deadline |
| applications | jobId, owner student, cover letter, private resume file, review status; unique pair |
| buses | name, route, departure, contact; schedule only |
| timetable | subjectId, weekday, start, end, room |
| assignments | subjectId, title, instructions, due, attachment |
| submissions | assignmentId, owner student, answer/attachment, status, review; unique pair |
| leave | owner, start/end dates, reason, status, review |
| helpdesk | owner, category, problem, status, review |
| certificates | owner, certificate type, reason, status, review |
| files | owner, generated ID, safe filename, bytes (base64), size, createdAt; no public path |
| audit | actor, action, kind, target, timestamp |
| practice | owner, score, total, timestamp |
| sessions | random-token SHA-256 hash, email, authVersion, CSRF token, expiry; never backed up |

## Implementation and acceptance matrix

| Area | Implemented in V2 | Before real college usage |
|---|---|---|
| Login | bcrypt, HttpOnly SameSite cookie, expiry, CSRF, rate limits, temporary password change | college identity verification, MFA or institutional SSO, administrator recovery process |
| Access | four roles and scoped rows, faculty allocations, own student records, HOD review | college maps real faculty/subjects and validates permission matrix |
| Academic data | attendance, marks draft→submitted→published, academic catalogs, notes, timetable, assignments | confirm academic rules, grade calculations, semester transitions, review import pipeline |
| Campus | notices, events + capacity/registration, placement notices + application, bus routes | verify notices, terms, source owners and consent; no fake live GPS |
| Requests | leave, helpdesk, certificates, review comments | choose responsible office and response SLAs |
| Analytics | live scoped metrics, charts, CSV export, search | validate aggregates, larger dataset load testing and reporting policies |
| Practice | original quizzes and offline coding/interview prompts | content review; separately isolated code service if needed |
| Assistant | local deterministic retrieval from permitted portal data | optional generative AI only after institutional policy, consent and provider review |
| Files | 5 MB limit, type checks and authenticated download, per-account quota | malware scanning, approved object storage, retention and access review |
| Ops | MongoDB implementation, loopback demo, Dockerfile, secret config, encrypted backup/restore script | TLS reverse proxy, monitoring, tested backup schedule, availability/SLA and incident response |
| Privacy | no demo real data, role enforcement, data export scopes, audit log | legal/privacy review, retention schedule, data access/correction and deletion process |
| UI | original design language, responsive navigation, real forms and errors | accessibility audit and user acceptance with students/faculty |

## Recommended stages

1. Review this release in local dummy mode. Sign in with each synthetic role; test a faculty marks draft, HOD publish, student visibility, event registration and a helpdesk ticket.
2. CSE department demo to the project guide and HOD. Agree on authoritative course/attendance/marks rules, staff ownership, college approval, support and deployment budget.
3. Set up separate staging with MongoDB and HTTPS. Provision synthetic accounts, test import of an anonymized dataset, permissions, password reset, backup restoration, load and browser compatibility.
4. Formal pilot acceptance: meet written requirements, conduct independent security/privacy assessment, determine administrator MFA/SSO and secure upload scanning, ownership and incident response; obtain explicit sign-off before collecting personal data.
5. Roll out to one section, then one department; collect feedback; finalize support procedures and training. Expand only after sign-off.

## Final acceptance gates (not yet institutionally performed)

- Real college approves scope, policies, responsible administrator and data access rules.
- Complete production security review including IDOR, authentication, session expiry, file upload scanning and dependency checks.
- Verify institutional privacy and data retention obligations; student records kept out of public demos.
- Load and concurrency tests at target student count; add server-side paging/queries and multi-instance transactional locking before scaling beyond one process.
- Validate attendance and marks workflows including corrections, publishing, missing data, academic-year rollover and reports.
- College-controlled hosting, TLS certificates, MFA/SSO, encrypted backups, recovery drill, uptime monitoring and alerting.
- Written acceptance and maintenance handover; no real student data imported until approvals are complete.

The original roadmap's advanced AI, true GPS, biometric attendance, production email notifications, secure arbitrary-code execution, ERP integration and college sales are follow-on modules, not silently simulated features.

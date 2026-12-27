# Campus Connect V2 — Secure college portal pilot

> One campus. One connected experience.

This release upgrades the original Campus Connect repository and retains its blue glass-style branding, landing page, artwork and login design. It replaces insecure browser-local authentication and portal record handling with a single role-aware server application.

**Status:** working pilot with synthetic data, not an institutionally approved production deployment. Never enter real student records into demo mode.

## Run on Windows (no MongoDB or API key needed)

1. Install Node.js 22 LTS or later (22.13+).
2. Extract the project ZIP and double-click `START_DEMO.bat`, or run commands in the project folder:

```powershell
npm ci
npm run demo
```

3. Open [http://localhost:5000](http://localhost:5000). Use these synthetic demo accounts with the password **CampusDemo!2027**:

| Account | Role |
|---|---|
| student@demo.campus.local | Student |
| faculty@demo.campus.local | Faculty |
| hod@demo.campus.local | HOD |
| admin@demo.campus.local | Admin |
| student2@demo.campus.local | Same-class student (isolation testing) |
| ece@demo.campus.local | Other department student (scope testing) |

The demo uses a persistent SQLite database under `data/demo.sqlite`; it does not send data to any external service. It binds to loopback only and cannot start in production. Stop with Ctrl+C. To reset the synthetic demo, stop it and rename the data directory before restarting.

## What works

- **Admin**: provision and deactivate college accounts; reset temporary passwords; departments, classes, subjects, faculty allocations, academic records, campus notices, events, placement notices, transport routes, requests and audit log.
- **HOD**: department-scoped visibility, marks approval/publication, student requests, academic records and notices.
- **Faculty**: assigned subject/class attendance, draft marks, submission for approval, notes, timetable and assignments; review submitted work.
- **Student**: own attendance and published results, assigned study materials, timetable, assignment submissions, placement applications, events registration/withdrawal, leave/helpdesk/certificate requests, profile and practice.
- Follow actual role scopes; no client-side password storage or login fallback. All requests use authenticated server APIs.
- Real persistent data, scoped charts, search, table pagination, CSV export, private file downloads, encrypted backup/restore, placement practice and a local rules-based campus assistant.
- Bus routes are published schedules, not GPS. Practice quizzes score server-side; coding prompts do not execute user code. Generative AI, automatic email notifications, biometrics and official ERP integration are intentionally disabled pending college policy/infrastructure.

## MongoDB mode (for a college-approved pilot)

Use a **new** database; the old prototype's schemas and insecure password records are not imported automatically.

```powershell
npm ci
Copy-Item .env.example .env
# Configure MONGODB_URI in .env or a secret manager for a fresh V2 database.
$env:ADMIN_EMAIL="admin@example.edu"
$env:ADMIN_NAME="College Administrator"
$env:ADMIN_ID="ADMIN-001"
$env:ADMIN_PASSWORD="<generate a strong unique temporary password>"
npm run bootstrap
Remove-Item Env:ADMIN_PASSWORD
npm start
```

The first admin must change the temporary password. Admin provisions accounts, departments, classes, subjects and allocations in that order. All passwords use bcrypt hashes. Use HTTPS for every non-local deployment. Configure `NODE_ENV=production`, `PUBLIC_ORIGIN=https://your-approved-college-domain` and an appropriate reverse proxy. MongoDB mode never silently falls back to demo. The Dockerfile builds the server container; a separate approved MongoDB service and HTTPS reverse proxy are required.

## Tests

```bash
npm test
npx playwright install chromium
npm run test:browser
```

To test the real MongoDB adapter, run the included integration suite against a **new disposable MongoDB database**:
```bash
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/campus_v2_test node --test tests/portal.test.js
```
The test seeds synthetic records and does not delete the MongoDB database automatically. Never point it at college data. Browser test can use a local Chromium executable via `CHROME_PATH`.

## Operational documentation

- [Master development & acceptance document](docs/MASTER_DEVELOPMENT_V2.md)
- [API and role permissions](docs/API_AND_PERMISSIONS.md)
- [Deployment, backup and recovery](docs/DEPLOYMENT.md)
- [Release verification](docs/VERIFICATION.md)

No recurring spend is required for the local demo. Free cloud tiers are not automatically appropriate for private college records. College approval, retention/security review, load test, verified delivery channels and ownership are mandatory before official deployment.

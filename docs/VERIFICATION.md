# V2 release verification

Verified against synthetic records only.

| Check | Result |
|---|---|
| SQLite-backed HTTP integration and encrypted restore | 14 tests passed |
| Real MongoDB 7.0.26-backed HTTP integration with Mongoose 9.13.7 | 13 tests passed |
| Chromium browser smoke | Passed student navigation, local assistant, logout, admin department creation, mobile navigation |
| Production npm dependency audit | 0 reported vulnerabilities at verification time |
| Code syntax | Node syntax checks passed |
| Database restart | Records persisted on both stores |
| Auth and RBAC | Anonymous access, public role escalation, cross-scope writes, CSRF, unpublished marks and unauthorized file access blocked in tests |
| Backups | AES-256-GCM round-trip; invalid key/nonempty restore target rejected; sessions excluded |

Not performed: external penetration test, institutional load test, college data migration, MFA/SSO configuration, malware scanning, Windows runtime test, actual college-approved production deployment. The local Windows launcher is a convenience batch file and requires Node.js; it was not run on Windows. The browser test ran headless on Linux. The MongoDB tests ran in a temporary bind-to-loopback test database using synthetic records only. The npm audit is a point-in-time dependency scan, not a full application security certification.

For rollout, follow the master document's acceptance gates. No costs or subscriptions have been incurred.

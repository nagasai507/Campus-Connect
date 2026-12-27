# Deployment, backup and recovery

## Local pilot (zero service costs)
Use Node 22.13+ and `npm ci && npm run demo`; local SQLite is explicit and loopback-only. All demo credentials/records are synthetic. Do not expose this port to the network. Old prototype stores are not reused. Use a fresh folder if the demo data is corrupted.

## Staging
Use a fresh MongoDB database, unique application credentials, a private network or IP allowlist and TLS. Run the bootstrap script once; secrets remain environment-only. Start Node using production settings with an HTTPS reverse proxy. Configure one trusted proxy only when exactly one controlled proxy sits ahead of Node. Configure the firewall so the app is not accessible except through the proxy. Do not use default demo accounts. Do not commit credentials, databases, backups or uploads. Dockerfile supports a production build; it does not magically supply a domain, MongoDB, TLS or monitoring.

## Backup
Quiesce writes / stop the portal before an application-level consistent backup. Generate a random key offline with a secure password manager or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Save independently of the encrypted backup. Set BACKUP_KEY in the environment for the following commands, with MONGODB_URI pointing to the intended database:

```bash
npm run backup -- /secure/backup/campus-YYYY-MM-DD.enc
npm run restore -- /secure/backup/campus-YYYY-MM-DD.enc
```

Restore only into a **new, empty database**. Both tools authenticate encrypted backups with AES-256-GCM; no plaintext backup artifact is written. Sessions are omitted. Schedule backups under college IT ownership; verify a restore in staging and maintain approved retention. Do not overwrite production or switch database until restored data is verified. Use MongoDB's native snapshot/backup service for larger deployments, with independent encryption and disaster recovery. Backup scripts are not atomic if the application is writing concurrently.

## Operations and scale
Configure logs, uptime and health alerts, rate limit at the reverse proxy, back up regularly, and monitor database capacity. Add indexed, database-filtered paging and transactional guarantees for multi-replica deployment, object storage with malware scan and role-based signed downloads. The included single-process prototype validates ownership and class relationships but is not a complete SIS/ERP. Establish official staff support and access lifecycle, approve data retention policies, and have college IT security test before production. Never run institutional services on a student's laptop. No costs or paid services have been purchased.

# Operations: backup, restore, and staging

This runbook is for the Heroku deployment. Replace `<production-app>` and
`<staging-app>` with the real Heroku app names. Never paste database URLs,
passwords, or backup download URLs into Git, issues, or chat.

## Environments

Keep staging separate from production:

- Separate Heroku app.
- Separate Heroku Postgres database.
- Separate `AUTH_SECRET`.
- Separate admin passwords.
- No production seed passwords in staging.

Deploy and migrate staging first. Verify `/api/health`, login, one recorded
contribution, one approval, and `/api/reports/reconciliation` before the
same release reaches production.

## Scheduled backups

Enable a daily Heroku Postgres backup schedule for production:

```bash
heroku pg:backups:schedule DATABASE_URL \
  --at '02:00 Asia/Jakarta' \
  --app <production-app>
heroku pg:backups:schedules --app <production-app>
```

Before a risky deploy or manual database change, capture an additional
backup and confirm it completed:

```bash
heroku pg:backups:capture --app <production-app>
heroku pg:backups --app <production-app>
```

Record the backup ID, capture time, release version, and operator in the
team's private operations log. Do not record the download URL.

## Restore test

Test restores only into staging or another disposable database. A backup is
not considered usable until this test succeeds.

1. Choose a completed production backup ID.
2. Restore it into staging. This replaces staging data:

   ```bash
   heroku pg:backups:restore <backup-id> DATABASE_URL \
     --app <staging-app> \
     --confirm <staging-app>
   ```

3. Run migrations against the restored database:

   ```bash
   heroku run 'node scripts/migrate-release.mjs' --app <staging-app>
   ```

4. Verify:
   - `GET /api/health` returns `status: "ok"`.
   - Owner/Bendahara login works with staging credentials.
   - Member, contribution, inventory, and financial totals look plausible.
   - `GET /api/reports/reconciliation` returns `ok: true`, or every
     difference is explained and corrected with a ledger transaction.
5. Record the backup ID, restore time, migration result, reconciliation
   result, and operator.

Repeat the restore test after major schema changes and at least quarterly.

## Production restore

Restoring production replaces live data and requires explicit Owner approval.
Before restoring:

1. Stop writes if possible.
2. Capture a fresh backup of the current production database.
3. Confirm the exact backup ID and target app with a second person.
4. Restore, run migrations, then verify health, login, and reconciliation.

Never use a staging restore command with the production app name as a test.

## Rollback

- Code-only problem: roll back the Heroku release, then verify health.
- Schema problem: do not edit an applied migration. Create a new forward
  migration that repairs or reverses the schema change.
- Data problem: prefer a correction/reversal ledger transaction. Restore a
  backup only when ledger correction cannot recover the correct state.

## Fase 4: in-app treasurer operations

Phase 4 needs no external notification service, secret, or scheduler.
Everything is computed on the dashboard overview from live data:

- **Contribution reminder:** members still PENDING (not yet submitted) and
  in REVIEW (awaiting verification) for the current period, with the
  Thursday 23:59 Asia/Jakarta deadline. Styling strengthens inside the
  H-24 and H-6 windows before the deadline, and after it passes.
- **Previous-period recap:** compliance %, verified totals per method,
  pending/review counts, and top streaks for the most recent period that
  ended before the current one. Hidden until such a period exists.
- **Low-stock alert:** items at or below the `low_stock_thresholds`
  SystemSetting (JSON keyed by item name or category; defaults AMMO 100,
  KEVLAR 5, MATERIAL 200, DAUN_KANABIS 100).
- **Weekly cash target:** progress bar from the `weekly_cash_target_ic`
  SystemSetting against this period's verified Uang IC contributions;
  `0` hides it.
- **Proof image:** recording a contribution accepts an optional proof
  image (JPEG/PNG/WebP) stored as bytes in the same Heroku PostgreSQL
  database, or an https proof URL as an alternative. The browser compresses
  before upload (max 1600px, JPEG); the server hard-caps each proof at
  1 MB, verifies magic bytes against the declared type, caps total proof
  storage at 700 MB, and deletes proofs after 90 days (cleanup on the next
  upload or on expired access). Proofs count toward the essential-0 1 GB
  quota and are included in PGBackups. Serving is Owner/Bendahara-only
  with `Cache-Control: private, no-store`.

Still pending Owner decision: fine rules for late/short contributions
(not implemented).

## Monitoring

- `GET /api/health` is the public readiness probe. It returns `503` when the
  database is unreachable and does not expose connection details.
- Server errors are emitted as one-line JSON with `level`, `event`,
  `timestamp`, `message`, and `errorName`, suitable for Heroku log drains or
  an external error tracker.
- Alert on repeated `health_check_failed`, `api_error`, and
  `database_migration_failed` events.

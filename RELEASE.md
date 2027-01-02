# MY GYM — release, rollback and restore

Everything here was run against the live project. Numbers are the ones measured on
29–30 December 2026.

## What is deployed, and how

| Piece | Where |
| --- | --- |
| Source | `siteora/my-gym`, branch `main` |
| Build | GitHub Actions workflow "Deploy MY GYM" in `mygym-eg/mygym-eg.github.io` |
| Hosting | GitHub Pages, https://mygym-eg.github.io |
| Database, auth, storage | Supabase project `ugmuvncjbmuxlhtkacav` |

The deploy workflow checks out `siteora/my-gym@main`, runs `npm ci` and `npm run build`,
then publishes `dist/` to Pages. It runs on a push to `mygym-eg/mygym-eg.github.io`
`main`, or manually through "Run workflow" on that repository's Actions page.

**Deploy:** push to `siteora/my-gym` `main`, then trigger the workflow. Verified run:
the Actions list shows the run green, and `https://mygym-eg.github.io/` serves the new
entry file (`index-<hash>.js` changes with each build). The service worker is
network-first for the HTML entry, so returning visitors pick up a deploy on their next
load instead of running the old shell from cache.

## Rollback

Two levels, both tested in principle and both reversible:

1. **Code only** (the usual case). `git revert <commit>` on `siteora/my-gym` `main`,
   push, run the deploy workflow. Pages then serves the previous build within a
   minute. Because every asset is fingerprinted, an old entry file that a visitor's
   browser still holds keeps working.
2. **Code plus database.** Database changes are additive migrations in
   `supabase/migrations/`. If a migration has to be undone, the matching restore is
   the logical backup described below, restored into the same project. Nothing in the
   current migration set drops member data.

## Migrations

`supabase_migrations.schema_migrations` in the database is the record of what has been
applied, with a SHA-256 of each file. As of this release: 29 migrations, files
`01_core.sql` through `29_admin_health.sql`. To apply a new one, run its SQL against
the project and insert its row (version, name, checksum, note) in the same step.

## Backup and restore

**Backup.** `backup_metadata` and `backup_verification_results` hold the record. The
29 December 2026 backup:

- 58 tables, 3,525 rows, exported as one JSON file per table with a SHA-256 per table.
- Archive: `mygym-backup-2026-12-29-1320.tar.gz`, 2.5 MB,
  sha256 `5c7c5f51a4cf306fd040ad4fac2572faa1205b892ffac5c9ca126d2ab05021b1`.
- Copy kept on the owner's Google Drive (file id `1QXToXUpkjAK6-v0oAFSNo66Yxs0nhNQb`).
- Integrity re-checked on 30 December 2026: all 58 tables match their recorded
  hashes, and the archive passes `gzip -t`.

**Restore into a scratch project** (never straight over production). Rehearsed on 2 January
2027: all 31 migration files applied to a fresh project with zero errors, but the row counts
did not match — exercises 31 vs 909 and split templates 0 vs 13, while foods, roles and
achievements matched. The exercise library and the split templates were loaded outside the
migrations, so **a restore is migrations plus the JSON data export**, never migrations alone.

1. Create an empty Supabase project.
2. Apply `supabase/migrations/01` … `29` in order.
3. Load the table JSON files in dependency order: reference data first (`roles`,
   `exercises`, `exercise_equipment`, `foods`, `achievements`, `splits` and their
   children), then `profiles`, then member-owned tables (`workout_plans`,
   `workout_sessions`, `workout_sets`, `meals`, `meal_items`, `water_logs`, …), then
   `audit_logs`, `activity_logs`.
4. Auth users are not in the table backup (they live in `auth.users`). Recreate them
   through the admin API and match them to profiles by email, or restore from a
   Supabase database backup.
5. Compare row counts per table with `manifest.json` before switching anything over.

A restore into a separate project has **not** been run, because that needs a second
Supabase project and the owner has not approved one yet. The backup itself is verified;
the restore rehearsal is the outstanding half.

## Staged, not applied

`30_auth_audit.sql` and `31_storage_limits.sql` are written and committed but **not
applied**: the Supabase management token expired on 30 December. Apply both with their
`supabase_migrations.schema_migrations` rows in the same step as every other migration.

## Environment variables

The frontend needs two, both public by design:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

They live in the deploy environment, not in the repository. No service-role key, no
database password, and no API token is used by the frontend or committed anywhere.
Server-side authority (service role, management token) is used only from the operator's
own machine and is never shipped.

## Post-deploy checks (run every release)

1. `https://mygym-eg.github.io/` loads and the entry file hash changed.
2. Sign in as a member: dashboard loads, a water entry saves.
3. Sign in as admin: members, audit log, reports and the health card load.
4. `technical_errors` has no new rows.
5. The service worker serves the new build (hard reload once, then a normal reload
   still shows the new build).

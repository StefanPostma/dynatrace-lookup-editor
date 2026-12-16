# Lookup Editor

A free app by [Quadero](https://quadero.com/). We believe in helping each other and creating value together, so we are happy to share what we build. Ideas or questions? Get in touch via [our website](https://quadero.com/contact/).

A Dynatrace AppEngine app for viewing and editing Grail lookup files (`/lookups/...`) in a table. Every change is backed up first, and changes made by someone else in the meantime are detected.

## What it does

- **Overview:** lists the editable lookup files under `/lookups/`, with search. Dynatrace-managed files (`/lookups/dt/...`) and the app's backup files are not shown.
- **Editor:**
  - edit cells, add and delete rows, and add, rename or delete columns
  - edit a string with line breaks in a multi-line dialog, and set a cell to null
  - import a CSV (replaces the contents) and export a CSV
- **New lookup:** start from a list of columns or from a CSV file, and choose the key (lookup) column.
- **Backups:** before every save or delete, the current version is written to a backup. Deleted lookups can be restored for 30 days.

## Run locally

Requirements: Node.js (see `engines` in `package.json`; dt-app recommends the version it reports) and access to a Dynatrace environment.

```bash
npm install
npm run start
```

Set your Dynatrace environment first, either in `environmentUrl` in `app.config.json` or, without changing that file, in the environment variable `DT_APP_ENVIRONMENT_URL` (which takes precedence). For example in PowerShell:

```powershell
$env:DT_APP_ENVIRONMENT_URL = 'https://<tenant-id>.apps.dynatrace.com/'
```

`npm run start` starts the dev server against that environment and opens the browser. Sign in with your Dynatrace SSO account when asked. The app runs with your own permissions (see below).

## Test, lint, build

```bash
npm run test    # Jest unit tests (shared logic, app functions, editor logic)
npm run lint
npm run build
```

## Deploy per customer tenant

Each tenant gets its own deployment. Either:

- set `environmentUrl` in `app.config.json` to the tenant, for example `https://<tenant-id>.apps.dynatrace.com/`, and run

  ```bash
  npx dt-app deploy
  ```

- or keep `app.config.json` unchanged and pass the tenant on the command line:

  ```bash
  npx dt-app deploy --environment-url https://<tenant-id>.apps.dynatrace.com/
  ```

`npx dt-app deploy --dry-run` creates an app bundle (.zip) in `out/` that can be uploaded to a tenant manually. Deploying requires the permission to install apps in that tenant. Raise `app.version` in `app.config.json` for each new deployment.

## Permissions

The app requests the scopes `storage:files:read`, `storage:files:write` and `storage:files:delete`. Users additionally need an IAM policy that grants them on the lookup folder, for example:

```
ALLOW storage:files:read, storage:files:write, storage:files:delete WHERE storage:file-path startsWith "/lookups/";
```

- **Read only:** read is enough to browse and export.
- **Editors:** need write and delete on `/lookups/`, including `/lookups/_lookup_editor_backups/`.
- **Without write on the backup folder:** a save is refused (nothing is changed), because every save needs a backup first.
- **Without delete:** lookups cannot be deleted, and old backups are not pruned (the save itself succeeds with a warning).

### Folder-scoped policies

If access is granted per folder instead of on all of `/lookups/`, mirror every grant onto the matching backup subfolder. For example, a team that may edit `/lookups/hr/` also needs the same permissions on `/lookups/_lookup_editor_backups/hr/`:

```
ALLOW storage:files:read, storage:files:write, storage:files:delete WHERE storage:file-path startsWith "/lookups/hr/";
ALLOW storage:files:read, storage:files:write, storage:files:delete WHERE storage:file-path startsWith "/lookups/_lookup_editor_backups/hr/";
```

- **Backup subfolder missing from the policy:** saves and deletes fail (the backup is not granted, so nothing is changed).
- **Whole backup root granted instead:** the user can read the backups, and so the data, of every lookup, including folders they have no access to. Grant only the matching subfolders.

Because backups are copies of the lookup data, they need the same access control as the lookups themselves (see Privacy).

## Backups

- **Location:** `/lookups/_lookup_editor_backups/<path of the lookup without /lookups/>/b<UTC timestamp>`.
- **Retention:** the last 10 backups per lookup are kept; older ones are pruned after a save.
- **Metadata:** each lookup has a `_meta` file in the same folder. It holds the key column, display name, description, column schema (so all-null columns survive) and, for deleted lookups, the deletion time.
- **Deleted lookups:** their backups and `_meta` stay for 30 days, so they can be restored. After that a cleanup removes them.
- **Cleanup runs when the app is opened**, not on a schedule. If nobody opens the app, expired backups stay until the next time someone does. A lookup that was deleted outside the app (its `_meta` has no deletion time) is shown under Deleted lookups with an unknown date, and its backups are not removed automatically. The app cannot tell such a lookup apart from one the current user is not allowed to read, so it never removes backups on that basis; remove them by hand when they are no longer needed.
- **Restoring an old version keeps today's columns:** columns that were added after that version are kept and are empty (null) in the restored rows. Delete them in the editor if they are not wanted.

## Limits

- **Editor size:** up to about 4.5 MB per lookup, measured as the UTF-8 size of the save request (JSON, column names repeated in every row). App functions accept at most 5 MB of input. Larger lookups can be exported but not saved from the editor.
- **Grail limits:** a lookup file can be at most 100 MB and have at most 128 fields.
- **Column types:** string, long, double, boolean and timestamp (stored in UTC with millisecond precision). Lookups with other types, mixed types per column, or values that cannot be represented exactly open read-only.
- **Key column:** values must be unique and not empty.
- **Reserved paths:** `/lookups/dt/...` (Dynatrace), the backup folder, and paths with a segment named `_meta` or shaped like a backup name (`b<timestamp>Z`) cannot be edited.
- **CSV export is lossless:** values are exported exactly as stored. Values starting with `=`, `+`, `-` or `@` are not neutralised, so a spreadsheet program may treat them as formulas. Open untrusted exports with care, for example by importing them as text.

## Concurrency

When you open a lookup, the app remembers the version you saw. A save or delete is refused if the lookup was changed by someone else since then. Right before it overwrites or deletes the file, the app checks once more that the file was not modified after that check. The app does not merge changes. You can reload (and lose your changes) or export your version as CSV and re-apply it.

## Privacy

Backups are extra copies of the lookup data, stored in the same tenant (Grail). If lookups contain personal data, the copies are kept for up to 10 versions per lookup and 30 days after a lookup is deleted. Confirm that this retention is acceptable with the customer's data protection officer (DPO) before use.

## License

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 Quadero.

# Lookup Editor for Dynatrace

Edit Grail lookup files in Dynatrace like a spreadsheet, without re-uploading them. Every change is backed up first, and changes by someone else in the meantime are detected.

A free app by [Quadero](https://quadero.com/). We believe in helping each other and creating value together, so we are happy to share what we build. Ideas or questions? Get in touch via [our website](https://quadero.com/contact/).

![Editing a lookup in the Lookup Editor](docs/screenshots/editor.png)

## Features

- Browse and search all lookup files under `/lookups/`.
- Edit cells, add or delete rows and columns, and set the key column.
- Edit the display name and description of a lookup.
- Create a lookup from a list of columns or from a CSV file; import and export CSV.
- Automatic backup before every save or delete; restore any of the last 10 versions.
- Restore deleted lookups for 30 days.

![Earlier versions of a lookup, ready to preview and restore](docs/screenshots/versions.png)

## Install on your Dynatrace environment

You need Node.js and permission to install apps in the environment.

```bash
npm install
npx dt-app deploy --environment-url https://<your-environment-id>.apps.dynatrace.com/
```

Raise `app.version` in `app.config.json` before deploying an update.

## Permissions

Users need an IAM policy on the lookup folder, for example:

```
ALLOW storage:files:read, storage:files:write, storage:files:delete WHERE storage:file-path startsWith "/lookups/";
```

- Read is enough to browse and export.
- Backups are stored next to the lookup, in a `_lookup_editor_backups` folder in the same folder: the backups of `/lookups/hr/staff` are in `/lookups/hr/_lookup_editor_backups/staff/`. A policy on `/lookups/hr/` therefore covers the backups too.

## Good to know

- **Size:** lookups up to about 4.5 MB can be saved from the editor. Larger ones can be viewed and exported.
- **Column types:** string, long, double, boolean and timestamp. Lookups with other types open read-only.
- **Key column:** values must be unique and not empty.
- **Conflicts:** if someone else changed the lookup since you opened it, your save is refused. Reload, or export your version as CSV first.
- **Cleanup:** backups of lookups deleted in the app are removed 30 days later, the next time someone opens the app. Backups of lookups deleted outside the app are kept until you remove them.
- **Privacy:** backups are extra copies of the data. If lookups contain personal data, have the retention (10 versions, 30 days after deletion) confirmed by your data protection officer.
- **CSV export** writes values exactly as stored; a spreadsheet may treat values starting with `=`, `+`, `-` or `@` as formulas.

## Upgrading from 0.1.x

Version 0.2.0 stores backups in each lookup's own folder instead of one central folder. Backups made by 0.1.x for lookups in a subfolder (`/lookups/_lookup_editor_backups/<folder>/...`) are no longer used; delete them by hand when you no longer need them.

## Development

```bash
npm install
npm run start   # dev server; set DT_APP_ENVIRONMENT_URL or environmentUrl in app.config.json first
npm run test
npm run lint
npm run build
```

## License

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 Quadero.

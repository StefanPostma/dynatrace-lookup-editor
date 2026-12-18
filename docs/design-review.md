# Design review changes

This change brings the UI closer to the Dynatrace design guidelines and Strato components. No data format or storage behaviour changed.

## What changed

| Area | Change |
|---|---|
| Table actions | "Export CSV" (disabled while saving) and "Delete selected rows" moved into the data table's own `TableActions` and `SelectedRowsActions` slots. The delete button shows the selected count. |
| Loading | New `DelayedProgress`: the spinner only appears after 500 ms, so quick loads do not flash. Used in the editor and the versions page. |
| Field errors | `ColumnDialog` and `NewLookupDialog` show validation errors directly under the field they belong to (`FormFieldMessages`), not in one block. `validateNewLookup` returns `{ field, message }`, so the field no longer depends on the message text. In CSV mode the columns input is hidden, so a columns error is shown in the CSV message instead. |
| Error toasts | A failed CSV import is shown as an inline message container instead of a persistent toast. |
| Empty states | The overview uses Strato `EmptyState` presets: `no-result` for a search without hits, `create-new` for an empty list. The empty-state action is a normal button, so the view keeps one accent button (the title bar's "New lookup"). |
| Navigation | `AppHeader` items set `isSelected` from the current route. |
| Tokens | The grid uses `Spacings` design tokens instead of hardcoded pixel values. |
| Accessibility | A changed cell's `aria-label` ends with ", changed". |
| Code elements | `<code>` replaced by Strato `Code`. |

## Not changed (for discussion)

- `ui/app/quadero.css`: brand gold with `!important`, which overrides theme colours.
- `AccentButton.tsx` and the promotional footer.
- The injected grid CSS (`GRID_STYLE`), which targets Strato's internal `aria-label` selectors and may break on a Strato update.

## Testing

Automated (all passing):

- `npx tsc --noEmit` for `ui` and `api`
- `npm run lint`
- `npm run test` (330 Jest tests)
- `npm run build`

Manual, in a browser on a Dynatrace sandbox environment (light theme):

- Overview, new-lookup dialog and its field errors, column dialog, header selection, empty states.

Not verified:

- Dark theme
- The editor with existing lookup data (see below)
- The CSV import failure banner
- Versions and Deleted pages with data

## Note on saving

The editor with existing data could not be tested on the sandbox because saving was refused with HTTP 403 "No permission to upload a file". That comes from the environment's IAM policy for the user, not from the app: the app scopes only allow the app to ask for `storage:files:write`, the user or group still needs a policy that grants it. See "Permissions" in the README.

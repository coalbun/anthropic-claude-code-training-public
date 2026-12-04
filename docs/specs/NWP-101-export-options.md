# SPEC · NWP-101 — Payments export: let ops choose columns and scope

> Written before any code. Generated with `/spec`, then edited by a human.
> Load it as context when you build: `@docs/specs/NWP-101-export-options.md`

**Ticket:** [NWP-101](../tickets/NWP-101.md)
**Author:** coalbun
**Status:** draft

All paths below are relative to `build-battle/merchant-console/`.

## Problem

Ops exports the payments table several times a day for merchant queries, month-end reconciliation and Finance. Every file has every column, including card last four, so anything going to a merchant is cleaned up by hand: 3–4 hours a month, plus a near-miss where an unedited file almost went to the wrong merchant. Ops needs to choose the columns and the scope before the file is built.

## Current state

- `src/app/payments/page.tsx:68-76` — Export is a plain `<a>` to `/api/payments/export?<current query>`. No options.
- `src/app/payments/page.tsx:36-43` — the page builds its own `PaymentFilters` by hand (status, merchantId, search, page) instead of calling `parseFilters`. It ignores `from`/`to`, which the export route honors, so the two can disagree.
- `src/app/api/payments/export/route.ts:11-25` — `GET` parses filters, runs `filterPayments` → `sortPayments` (no `paginate`, so it already exports every matching row), then `toCsv(rows)` with the default columns and `exportFilename()` with no scope.
- `src/data/queries.ts:18` `parseFilters` — allowlists status, sort and direction. `merchantId` and `search` pass through as-is.
- `src/data/queries.ts:45,72,102` — `filterPayments`, `sortPayments`, `queryPayments` (returns `total`). This is the one query builder.
- `src/lib/csv.ts:13` `EXPORT_COLUMNS` (10 columns, `last4` included) and `:58` `toCsv(payments, columns = EXPORT_COLUMNS)`. It **already accepts a column list**. The amount cell uses `formatMoney` (`src/lib/money.ts:15`) once, and `currency` is already its own column.
- `src/lib/csv.ts:69` `exportFilename(date)` returns `payments-YYYY-MM-DD.csv`. `src/lib/csv.test.ts` pins escaping, column order and the UTC date, and its header comment says these tests must still pass after NWP-101.
- **Where the ticket and the code disagree:**
  - The ticket says "do not interpolate into SQL". There is no SQL; the store is in memory (`src/data/store.ts`). The rule still applies: allowlist against `EXPORT_COLUMNS`.
  - `.claude/rules/components.md` mentions a `Dialog` component. None exists. `src/components/Drawer.tsx` wraps `@radix-ui/react-dialog`, which is already a dependency. There is no Checkbox component; `DropdownMenuCheckboxItem` exists but is a menu, not a form.

## Domain rules

| Rule | Source | What breaks if ignored |
| --- | --- | --- |
| "Money is integer minor units… Format once, at the edge, next to its currency code." | `merchant-console/CLAUDE.md` | Reconciliation totals drift |
| "One query builder… A second implementation is a bug, not a shortcut." | `merchant-console/CLAUDE.md` | Export and table disagree on what "current filter" means |
| "Anything from the client — column names… — is checked against an allowlist before it reaches a query, a filename, or the store." | `merchant-console/CLAUDE.md` | Arbitrary fields or text get into the file or its name |
| "Client-side checks are a convenience, never the enforcement." | `.claude/rules/api-routes.md` | A hand-built URL could still export `last4` or produce an empty file |
| "Building this in the browser exports the current page only." | Ticket notes | Silent 20-row export |
| "Dialogs and forms must be operable… focus moves into it and returns on close, Escape closes it." | `.claude/rules/components.md` | Inaccessible dialog |

## Approach

Keep the CSV built on the server. The Export button opens a client-side options dialog with a checkbox per `EXPORT_COLUMNS` entry (`last4` unchecked), a scope radio (current filter / all payments) and the row count for the selected scope. Download goes to the existing export route with `columns` and `scope` added. The route checks both against allowlists (unknown or empty `columns` → 400 with an `{ error }` body), runs the same `filterPayments`/`sortPayments` path (with empty filters for `all`), passes the columns to `toCsv`, and names the file with an extended `exportFilename`. If `columns` is missing, the server defaults to every column except `last4`, so the safe default holds outside the dialog too. Both row counts are computed in `page.tsx` from `queryPayments(...).total`, so no extra fetch is needed. The page switches to `parseFilters` so its count matches what the route exports.

**Filename (decided):**
- Scope `all`, or no filters set → `payments-all-DATE.csv`.
- Only a status is set → `payments-<status>-DATE.csv`.
- Any other combination (merchant, search, dates) → `payments-filtered-DATE.csv`.
- Only allowlisted values reach the filename. Search text never does.

**Considered and rejected:** building the CSV in the browser from the table rows. That's the pagination trap named in the ticket, and it would need a second filter path. Also rejected: a new `POST /api/payments/export` with a JSON body. A GET link keeps the browser's native download and the current URL contract, and the payload is small.

## File map

| File | Add or change | Why |
| --- | --- | --- |
| `src/lib/csv.ts` | Change | Add `DEFAULT_EXPORT_COLUMNS` (all but `last4`), a column parser/validator next to `EXPORT_COLUMNS`, and an optional scope label on `exportFilename` |
| `src/lib/csv.test.ts` | Change | Extend: column validation, default excludes `last4`, scope filenames. Existing cases untouched |
| `src/app/api/payments/export/route.ts` | Change | Read `columns` and `scope`, validate, return 400 on bad input, pass the columns and scope through |
| `src/app/payments/export-dialog.tsx` | Add | Client component: Radix dialog, column checkboxes, scope radio, row count, Download disabled when no columns are selected |
| `src/app/payments/page.tsx` | Change | Use `parseFilters`; compute filtered and all-payments totals; render the dialog instead of the `<a>` |

## Plan

1. **Serializer and validation in `csv.ts`, tests first** — done when: `npm test` passes the new `csv.test.ts` cases and all the existing ones.
2. **Route accepts `columns` and `scope`** — done when: `curl` with `columns=id,amount` returns two columns, `columns=` or `columns=pan` returns 400, `scope=all` returns all ~1,658 rows, and `content-disposition` shows the expected filename.
3. **`page.tsx` uses `parseFilters` and computes both totals** — done when: the footer count is unchanged for status, merchant and search filters.
4. **Export dialog** — done when: on `/payments?status=disputed` the dialog opens with `last4` unchecked and current filter selected, shows the disputed count, switching scope updates the count, unchecking every column disables Download, and Escape closes it and returns focus to Export.
5. **End to end** — done when: the downloaded file matches the dialog's columns and row count, and `/ship-ready` is clean.

## Verification

| Acceptance criterion | How it is proven |
| --- | --- |
| Choose columns; `last4` off by default | `csv.test.ts` default-columns case; dialog opens with it unchecked; `curl` without `columns` has no `last4` header |
| Scope: current filter (default) or all; row count visible before download | Dialog shows the count for each scope; the downloaded file's line count minus the header matches |
| Filename reflects scope and date | `csv.test.ts` cases for `all`, `disputed` and `filtered`; `curl -I` `content-disposition` |
| Minor units internally, formatted once, currency in its own column | Unchanged `cell()` path; existing `"$1,234,567.89"` test still passes; `currency` column present |
| No columns → Download disabled, not an empty file | Dialog check in step 4; route returns 400 for empty `columns` |

## Risks

- `page.tsx` switching to `parseFilters` now honors `from`/`to` and `sort`. These have no UI today, so the visible behavior shouldn't change. Check the footer count in step 3.
- `sortPayments` compares amounts as strings (`src/data/queries.ts:81`), so `sort=amount` exports in the wrong order. Not caused by this ticket; flagged below.
- Changing the server default to drop `last4` changes the output for anyone calling the route directly. That's intended, and the PR will say so.

## Out of scope

- Fixing amount sorting in `sortPayments`. Worth its own bug ticket.
- Allowlisting `merchantId` in `parseFilters`. It only filters today and never reaches the filename.
- Column reordering, saved presets, XLSX, a plain-decimal amount format (the existing tests pin `$250.00`).
- Cards (NWP-201) and persistence (NWP-203).

## Open questions

- Should the amount column eventually be a plain decimal (`250.00`) for spreadsheet maths? The current tests pin the symbol form, so this spec keeps it. Worth asking Dana.

import { filterPayments, parseFilters, sortPayments } from "@/data/queries"
import {
  exportFilename,
  exportLabel,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "@/lib/csv"
import { NextRequest, NextResponse } from "next/server"

/**
 * Exports the payments table as CSV.
 *
 * Query params, all validated against allowlists before use:
 * - the usual payment filters, via parseFilters
 * - `columns`: comma-separated EXPORT_COLUMNS; omitted means every column
 *   except the card last four
 * - `scope`: `filter` (default) honors the filters, `all` ignores them
 *
 * Rows come from the one query builder and are never paginated, so the file
 * holds every matching payment rather than the page on screen.
 */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const columns = parseExportColumns(params.get("columns"))
  if (!columns.ok) {
    return NextResponse.json({ error: columns.error }, { status: 400 })
  }

  const scope = parseExportScope(params.get("scope"))
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: 400 })
  }

  const parsed = parseFilters(params)
  const filters =
    scope.value === "all"
      ? { ...parseFilters(new URLSearchParams()), sort: parsed.sort, direction: parsed.direction }
      : parsed

  const rows = sortPayments(filterPayments(filters), filters.sort, filters.direction)
  const filename = exportFilename(new Date(), exportLabel(scope.value, filters))

  return new Response(toCsv(rows, columns.value), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  })
}

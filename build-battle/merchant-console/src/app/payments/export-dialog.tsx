"use client"

import { Button } from "@/components/Button"
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/Drawer"
import type { ExportColumn, ExportScope } from "@/lib/csv"
import { cx, focusRing } from "@/lib/utils"
import { Download } from "lucide-react"
import { useState } from "react"

const COLUMN_LABELS: Record<ExportColumn, string> = {
  id: "Payment ID",
  created_at: "Created (UTC)",
  merchant: "Merchant",
  description: "Description",
  status: "Status",
  method: "Method",
  card_brand: "Card brand",
  last4: "Card last four",
  amount: "Amount",
  currency: "Currency",
}

const checkboxClass = cx(
  "size-4 shrink-0 rounded border-gray-300 text-blue-500 accent-blue-500 dark:border-gray-700",
  focusRing,
)

/**
 * Options for the payments export (NWP-101). The file is still built by the
 * export route, which re-validates columns and scope; this dialog only
 * chooses them. Building the CSV here would export the visible page only.
 */
export function ExportDialog({
  query,
  columns,
  defaultColumns,
  filteredCount,
  allCount,
}: {
  /** The current filter as a query string, without `page`. */
  query: string
  columns: readonly ExportColumn[]
  defaultColumns: readonly ExportColumn[]
  filteredCount: number
  allCount: number
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<ExportColumn[]>([...defaultColumns])
  const [scope, setScope] = useState<ExportScope>("filter")

  const reset = () => {
    setSelected([...defaultColumns])
    setScope("filter")
  }

  const toggle = (column: ExportColumn, checked: boolean) =>
    setSelected((current) =>
      checked
        ? columns.filter((c) => c === column || current.includes(c))
        : current.filter((c) => c !== column),
    )

  const count = scope === "all" ? allCount : filteredCount
  const noColumns = selected.length === 0
  const noRows = count === 0

  const download = () => {
    const params = new URLSearchParams(query)
    params.set("scope", scope)
    params.set("columns", selected.join(","))
    window.location.assign(`/api/payments/export?${params.toString()}`)
    setOpen(false)
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        if (next) reset()
        setOpen(next)
      }}
    >
      <DrawerTrigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DrawerTrigger>
      <DrawerContent className="sm:max-w-md">
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription>
            Choose what goes in the CSV before you download it.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="space-y-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 space-y-2">
              {(
                [
                  ["filter", "Current filter", filteredCount],
                  ["all", "All payments", allCount],
                ] as const
              ).map(([value, label, rows]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="radio"
                    name="export-scope"
                    value={value}
                    checked={scope === value}
                    onChange={() => setScope(value)}
                    className={checkboxClass}
                  />
                  <span className="flex-1">{label}</span>
                  <span className="tabular-nums text-gray-500">
                    {rows.toLocaleString("en-US")} rows
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <div className="flex items-center justify-between">
              <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
                Columns
              </legend>
              <div className="flex gap-3 text-xs">
                <button
                  type="button"
                  className={cx("text-blue-600 hover:underline dark:text-blue-500", focusRing)}
                  onClick={() => setSelected([...columns])}
                >
                  Select all
                </button>
                <button
                  type="button"
                  className={cx("text-blue-600 hover:underline dark:text-blue-500", focusRing)}
                  onClick={() => setSelected([])}
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {columns.map((column) => (
                <label
                  key={column}
                  className="flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    name="export-columns"
                    value={column}
                    checked={selected.includes(column)}
                    onChange={(event) => toggle(column, event.target.checked)}
                    className={checkboxClass}
                  />
                  {COLUMN_LABELS[column]}
                </label>
              ))}
            </div>
            {selected.includes("last4") && (
              <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                Card last four is included. Check before sending this file to a merchant.
              </p>
            )}
          </fieldset>
        </DrawerBody>

        <DrawerFooter className="items-center gap-2 sm:gap-0">
          <p
            className="mr-auto text-sm text-gray-500 max-sm:mt-2 max-sm:w-full max-sm:text-center"
            aria-live="polite"
          >
            {noColumns
              ? "Choose at least one column."
              : noRows
                ? "No payments match the current filter."
                : `${count.toLocaleString("en-US")} rows · ${selected.length} of ${columns.length} columns`}
          </p>
          <DrawerClose asChild>
            <Button variant="secondary" className="w-full sm:w-fit">
              Cancel
            </Button>
          </DrawerClose>
          <Button
            className="w-full gap-2 sm:w-fit"
            disabled={noColumns || noRows}
            onClick={download}
          >
            <Download className="-ml-0.5 size-4 shrink-0" aria-hidden="true" />
            Download CSV
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

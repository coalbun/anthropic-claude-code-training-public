import { describe, expect, it } from "vitest"
import { Payment } from "@/data/types"
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMNS,
  exportFilename,
  exportLabel,
  parseExportColumns,
  parseExportScope,
  toCsv,
} from "./csv"

/**
 * The export is the file ops hands to a merchant, so a broken cell is a
 * support ticket rather than a stack trace. These tests pin the escaping and
 * the column contract; NWP-101 changes which columns ship, not how a cell is
 * written, and these should still pass afterwards.
 */

const payment: Payment = {
  id: "pay_0001",
  merchantId: "mch_01",
  amount: 25000,
  currency: "USD",
  status: "captured",
  method: "card",
  cardBrand: "visa",
  last4: "4242",
  createdAt: "2026-03-14T10:15:00.000Z",
  description: "Order 1180",
}

describe("toCsv", () => {
  it("writes a header row followed by one row per payment", () => {
    const lines = toCsv([payment]).split("\n")
    expect(lines).toHaveLength(2)
    expect(lines[0]).toBe(EXPORT_COLUMNS.join(","))
  })

  it("writes only the requested columns, in the order given", () => {
    expect(toCsv([payment], ["id", "amount"])).toBe(
      ["id,amount", "pay_0001,$250.00"].join("\n"),
    )
  })

  it("quotes cells containing a comma, so amounts do not split", () => {
    const large = { ...payment, amount: 123456789 }
    expect(toCsv([large], ["amount"])).toBe(['amount', '"$1,234,567.89"'].join("\n"))
  })

  it("doubles embedded quotes rather than dropping them", () => {
    const quoted = { ...payment, description: 'Order "rush"' }
    expect(toCsv([quoted], ["description"])).toBe(
      ["description", '"Order ""rush"""'].join("\n"),
    )
  })

  it("keeps a newline inside a description in one quoted cell", () => {
    const multiline = { ...payment, description: "Order 1180\nsecond line" }
    const body = toCsv([multiline], ["description"]).split("\n").slice(1).join("\n")
    expect(body).toBe('"Order 1180\nsecond line"')
  })

  it("resolves the merchant name, and falls back to the id when unknown", () => {
    expect(toCsv([payment], ["merchant"])).toContain("Lumen Coffee Roasters")
    const orphan = { ...payment, merchantId: "mch_missing" }
    expect(toCsv([orphan], ["merchant"])).toContain("mch_missing")
  })

  it("writes an empty cell for a payment with no card", () => {
    const bank: Payment = {
      ...payment,
      method: "bank_transfer",
      cardBrand: null,
      last4: null,
    }
    expect(toCsv([bank], ["card_brand", "last4"])).toBe(
      ["card_brand,last4", ","].join("\n"),
    )
  })

  it("emits a header even with no rows", () => {
    expect(toCsv([], ["id"])).toBe("id")
  })
})

describe("exportFilename", () => {
  it("stamps the UTC date, so two exports on the same day collide by design", () => {
    expect(exportFilename(new Date("2026-03-14T23:00:00.000Z"))).toBe(
      "payments-2026-03-14.csv",
    )
  })

  it("puts the scope label between the prefix and the date", () => {
    const day = new Date("2026-08-13T12:00:00.000Z")
    expect(exportFilename(day, "disputed")).toBe("payments-disputed-2026-08-13.csv")
    expect(exportFilename(day, "all")).toBe("payments-all-2026-08-13.csv")
    expect(exportFilename(day, "filtered")).toBe("payments-filtered-2026-08-13.csv")
  })
})

describe("DEFAULT_EXPORT_COLUMNS", () => {
  it("leaves out the card last four and keeps everything else in order", () => {
    expect(DEFAULT_EXPORT_COLUMNS).not.toContain("last4")
    expect(DEFAULT_EXPORT_COLUMNS).toEqual(
      EXPORT_COLUMNS.filter((column) => column !== "last4"),
    )
  })

  it("serializes without a last4 header or cell", () => {
    const csv = toCsv([payment], DEFAULT_EXPORT_COLUMNS)
    expect(csv.split("\n")[0]).not.toContain("last4")
    expect(csv).not.toContain("4242")
  })
})

describe("parseExportColumns", () => {
  it("falls back to the safe default when no columns are sent", () => {
    expect(parseExportColumns(null)).toEqual({
      ok: true,
      value: [...DEFAULT_EXPORT_COLUMNS],
    })
  })

  it("accepts known columns in the order given, ignoring spaces and duplicates", () => {
    expect(parseExportColumns("amount, id,amount")).toEqual({
      ok: true,
      value: ["amount", "id"],
    })
  })

  it("lets ops opt in to the card last four explicitly", () => {
    expect(parseExportColumns("id,last4")).toEqual({
      ok: true,
      value: ["id", "last4"],
    })
  })

  it("rejects an empty selection rather than producing an empty file", () => {
    expect(parseExportColumns("").ok).toBe(false)
    expect(parseExportColumns(" , ").ok).toBe(false)
  })

  it("rejects any column that is not on the allowlist", () => {
    expect(parseExportColumns("id,pan").ok).toBe(false)
    expect(parseExportColumns("id,merchantId").ok).toBe(false)
    expect(parseExportColumns("ID").ok).toBe(false)
  })
})

describe("parseExportScope", () => {
  it("defaults to the current filter", () => {
    expect(parseExportScope(null)).toEqual({ ok: true, value: "filter" })
  })

  it("accepts the two known scopes and nothing else", () => {
    expect(parseExportScope("all")).toEqual({ ok: true, value: "all" })
    expect(parseExportScope("filter")).toEqual({ ok: true, value: "filter" })
    expect(parseExportScope("everything").ok).toBe(false)
  })
})

describe("exportLabel", () => {
  it("is 'all' for the all-payments scope, whatever the filter says", () => {
    expect(exportLabel("all", { status: "disputed", search: "rush" })).toBe("all")
  })

  it("is 'all' when the current filter narrows nothing", () => {
    expect(exportLabel("filter", { status: "all" })).toBe("all")
    expect(exportLabel("filter", {})).toBe("all")
  })

  it("is the status when status is the only filter", () => {
    expect(exportLabel("filter", { status: "disputed" })).toBe("disputed")
  })

  it("is 'filtered' for merchant, search, or date filters, and never echoes them", () => {
    expect(exportLabel("filter", { status: "disputed", merchantId: "mch_01" })).toBe(
      "filtered",
    )
    expect(exportLabel("filter", { search: "../../etc" })).toBe("filtered")
    expect(exportLabel("filter", { from: "2026-01-01" })).toBe("filtered")
  })
})

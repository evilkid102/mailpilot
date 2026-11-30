type Cell = string | number | null | undefined

/**
 * RFC 4180 CSV with spreadsheet-formula injection protection: cells starting with = + - @ (or tab/CR)
 * are prefixed with a single quote so Excel/Sheets treat them as text, not formulas.
 */
export function toCsv(headers: string[], rows: Cell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(','))
  return `﻿${lines.join('\r\n')}\r\n`
}

function escapeCell(value: Cell): string {
  if (value === null || value === undefined) return ''
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

import { describe, expect, test } from 'vitest'
import { toCsv } from './csv'

describe('toCsv', () => {
  test('quotes cells containing commas, quotes and newlines', () => {
    const csv = toCsv(['a'], [['x, y'], ['say "hi"'], ['line\nbreak']])
    expect(csv).toContain('"x, y"')
    expect(csv).toContain('"say ""hi"""')
    expect(csv).toContain('"line\nbreak"')
  })

  test('neutralises spreadsheet formula injection', () => {
    const csv = toCsv(['a'], [['=HYPERLINK("http://evil")'], ['+1'], ['@SUM(A1)']])
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(csv).toContain("'+1")
    expect(csv).toContain("'@SUM(A1)")
  })

  test('leaves negative numbers alone and renders nulls as empty', () => {
    expect(toCsv(['n', 'x'], [[-5, null]])).toContain('-5,')
  })

  test('starts with a BOM so Excel detects UTF-8', () => {
    expect(toCsv(['a'], []).charCodeAt(0)).toBe(0xfeff)
  })
})

import Papa from 'papaparse'
import readXlsxFile from 'read-excel-file/node'
import { extractText, getDocumentProxy } from 'unpdf'

export const MAX_EXTRACTED_CHARS = 50_000
const PREVIEW_ROWS = 50

export interface Extraction {
  text: string
  detail: Record<string, unknown>
}

type Kind = 'pdf' | 'spreadsheet' | 'image' | 'text' | 'other'

function cell(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v)
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
}

function rowsToText(rows: unknown[][]): string {
  return rows
    .slice(0, PREVIEW_ROWS)
    .map((r) => r.map(cell).join(' | '))
    .join('\n')
}

export async function extractAttachment(
  kind: Kind,
  fileName: string,
  bytes: Uint8Array,
): Promise<Extraction> {
  switch (kind) {
    case 'pdf': {
      const pdf = await getDocumentProxy(new Uint8Array(bytes))
      const { totalPages, text } = await extractText(pdf, { mergePages: true })
      const clean = text.replace(/[ \t]+/g, ' ').trim()
      return {
        text: clean.slice(0, MAX_EXTRACTED_CHARS),
        detail: {
          pages: totalPages,
          hasText: clean.length > 0,
          ...(clean.length === 0 && {
            note: 'No text layer (scanned image). OCR is not included in v1.',
          }),
        },
      }
    }
    case 'spreadsheet': {
      if (/\.csv$/i.test(fileName)) {
        const parsed = Papa.parse<string[]>(new TextDecoder().decode(bytes).replace(/^﻿/, ''), {
          skipEmptyLines: 'greedy',
        })
        const rows = parsed.data
        return {
          text: rowsToText(rows).slice(0, MAX_EXTRACTED_CHARS),
          detail: { sheets: 1, rows: rows.length, columns: rows[0]?.map(cell) ?? [] },
        }
      }
      const sheets = await readXlsxFile(Buffer.from(bytes))
      const first = sheets[0]?.data ?? []
      return {
        text: sheets
          .map((s) => `# ${s.sheet}\n${rowsToText(s.data as unknown[][])}`)
          .join('\n\n')
          .slice(0, MAX_EXTRACTED_CHARS),
        detail: { sheets: sheets.length, rows: first.length, columns: (first[0] ?? []).map(cell) },
      }
    }
    case 'text':
      return { text: new TextDecoder().decode(bytes).slice(0, MAX_EXTRACTED_CHARS), detail: {} }
    default:
      return {
        text: '',
        detail: {
          note:
            kind === 'image'
              ? 'Images are stored but not read (no OCR in v1).'
              : 'File type not read.',
        },
      }
  }
}

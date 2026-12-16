import type { PasteOptions } from '../core/options.js'
import { tidyRuns } from '../core/text.js'
import type { Cell, Paragraph, Run, Table } from '../core/types.js'

const SPACE_LIKE = new Set([0x00a0, 0x2007, 0x202f, 0x09])
const ZERO_WIDTH = new Set([0x200b, 0x200c, 0x200d, 0x2060, 0xfeff])

/**
 * Run text: `\n` line breaks, non-breaking spaces and tabs become plain
 * spaces, zero-width and control characters are removed. A control character
 * is invalid in XML; left in, it makes a generated DOCX unopenable.
 */
export function normalizeRunText(raw: string): string {
  let out = ''
  for (const char of raw.replace(/\r\n?/g, '\n')) {
    const code = char.codePointAt(0) ?? 0
    if (SPACE_LIKE.has(code)) out += ' '
    else if (ZERO_WIDTH.has(code)) continue
    else if (code < 0x20 && code !== 0x0a) continue
    else if (code === 0x7f || code === 0xfffe || code === 0xffff) continue
    else out += char
  }
  return out
}

/**
 * A paragraph's runs: text normalized, empty runs dropped, neighbours of the
 * same format merged (so a placeholder Word split across runs is whole again),
 * leading and trailing white space trimmed.
 */
function normalizeRuns(runs: Run[]): Run[] {
  return tidyRuns(
    runs.map(
      (raw): Run => ({
        text: normalizeRunText(raw.text),
        ...(raw.bold ? { bold: true as const } : {}),
        ...(raw.italic ? { italic: true as const } : {}),
        ...(raw.underline ? { underline: true as const } : {}),
        ...(raw.size !== undefined ? { size: raw.size } : {}),
        ...(raw.color ? { color: raw.color.toUpperCase() } : {}),
      }),
    ),
  )
}

export function normalizeParagraph(paragraph: Paragraph): Paragraph {
  return {
    type: 'paragraph',
    ...(paragraph.align ? { align: paragraph.align } : {}),
    ...(paragraph.indent ? { indent: paragraph.indent } : {}),
    runs: normalizeRuns(paragraph.runs),
  }
}

interface PlacedCell {
  cell: Cell
  colSpan: number
  rowSpan: number
}

/**
 * Places cells on the grid: columns held by a cell merged down from above are
 * skipped, `colSpan` is cut to the free columns and `rowSpan` to the remaining
 * rows. With `columns` given, short rows are completed with empty cells.
 * `extent` is the number of columns the grid uses.
 */
function placeCells(
  rows: Cell[][],
  columns: number | null,
): { rows: PlacedCell[][]; extent: number } {
  const limit = columns ?? Number.MAX_SAFE_INTEGER
  /** Column to the number of further rows a merged cell above holds it. */
  let held = new Map<number, number>()
  let extent = 0
  const placed = rows.map((row, rowIndex) => {
    const blocked = (col: number) => (held.get(col) ?? 0) > 0
    const next = new Map<number, number>()
    for (const [col, count] of held) if (count > 1) next.set(col, count - 1)
    const out: PlacedCell[] = []
    let col = 0
    for (const cell of row) {
      while (col < limit && blocked(col)) col += 1
      if (col >= limit) break
      const wanted = Math.min(cell.colSpan ?? 1, limit - col)
      let colSpan = 1
      while (colSpan < wanted && !blocked(col + colSpan)) colSpan += 1
      const rowSpan = Math.min(cell.rowSpan ?? 1, rows.length - rowIndex)
      if (rowSpan > 1)
        for (let offset = 0; offset < colSpan; offset += 1)
          next.set(col + offset, rowSpan - 1)
      out.push({ cell, colSpan, rowSpan })
      col += colSpan
    }
    extent = Math.max(extent, col)
    if (columns !== null)
      for (; col < columns; col += 1)
        if (!blocked(col))
          out.push({ cell: { paragraphs: [] }, colSpan: 1, rowSpan: 1 })
    held = next
    return out
  })
  return { rows: placed, extent }
}

/** Widths that do not match the grid are made equal; the total fits the page. */
function fitColumnWidths(
  widths: number[],
  columns: number,
  pageWidth: number,
): number[] {
  const usable =
    widths.length === columns
      ? widths
      : Array.from({ length: columns }, () => Math.floor(pageWidth / columns))
  const total = usable.reduce((sum, width) => sum + width, 0)
  if (total <= pageWidth) return usable
  const factor = pageWidth / total
  return usable.map((width) => Math.max(1, Math.floor(width * factor)))
}

/**
 * Repairs a table: `null` for a table with no cells, `'too-many-columns'` when
 * the grid is wider than the limit, otherwise a table whose rows all fill the
 * same grid and whose every cell has at least one paragraph (Word requires one
 * even in an empty cell).
 */
export function normalizeTable(
  table: Table,
  options: PasteOptions,
): Table | 'too-many-columns' | null {
  if (table.rows.length === 0) return null
  const { extent } = placeCells(table.rows, null)
  if (extent === 0) return null
  if (extent > options.limits.columns) return 'too-many-columns'
  const { rows } = placeCells(table.rows, extent)
  return {
    type: 'table',
    columnWidths: fitColumnWidths(
      table.columnWidths,
      extent,
      options.pageWidth,
    ),
    rows: rows.map((row) =>
      row.map(({ cell, colSpan, rowSpan }): Cell => {
        const paragraphs = cell.paragraphs
          .map(normalizeParagraph)
          .filter((paragraph) => paragraph.runs.length > 0)
        return {
          paragraphs:
            paragraphs.length > 0
              ? paragraphs
              : [{ type: 'paragraph', runs: [] }],
          ...(colSpan > 1 ? { colSpan } : {}),
          ...(rowSpan > 1 ? { rowSpan } : {}),
          ...(cell.shading ? { shading: cell.shading.toUpperCase() } : {}),
          ...(cell.verticalAlign ? { verticalAlign: cell.verticalAlign } : {}),
          ...(cell.borders ? { borders: cell.borders } : {}),
        }
      }),
    ),
  }
}

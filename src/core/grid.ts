import type { Cell } from './types.js'

/**
 * Walks a table's cells with their grid column: columns held by a cell merged
 * down from a row above are skipped. `visit` receives each cell, its column
 * and the number of columns it covers. Returns the number of grid columns.
 */
export function walkGrid(
  rows: Cell[][],
  visit?: (cell: Cell, column: number, colSpan: number) => void,
): number {
  let held = new Map<number, number>()
  let extent = 0
  rows.forEach((row, rowIndex) => {
    const next = new Map<number, number>()
    for (const [column, count] of held)
      if (count > 1) next.set(column, count - 1)
    let column = 0
    for (const cell of row) {
      while ((held.get(column) ?? 0) > 0) column += 1
      const colSpan = cell.colSpan ?? 1
      const rowSpan = Math.min(cell.rowSpan ?? 1, rows.length - rowIndex)
      if (rowSpan > 1)
        for (let offset = 0; offset < colSpan; offset += 1)
          next.set(column + offset, rowSpan - 1)
      visit?.(cell, column, colSpan)
      column += colSpan
    }
    extent = Math.max(extent, column)
    held = next
  })
  return extent
}

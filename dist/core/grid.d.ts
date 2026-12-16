import type { Cell } from './types.js';
/**
 * Walks a table's cells with their grid column: columns held by a cell merged
 * down from a row above are skipped. `visit` receives each cell, its column
 * and the number of columns it covers. Returns the number of grid columns.
 */
export declare function walkGrid(rows: Cell[][], visit?: (cell: Cell, column: number, colSpan: number) => void): number;

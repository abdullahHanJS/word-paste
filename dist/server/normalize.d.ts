import type { PasteOptions } from '../core/options.js';
import type { Paragraph, Table } from '../core/types.js';
/**
 * Run text: `\n` line breaks, non-breaking spaces and tabs become plain
 * spaces, zero-width and control characters are removed. A control character
 * is invalid in XML; left in, it makes a generated DOCX unopenable.
 */
export declare function normalizeRunText(raw: string): string;
export declare function normalizeParagraph(paragraph: Paragraph): Paragraph;
/**
 * Repairs a table: `null` for a table with no cells, `'too-many-columns'` when
 * the grid is wider than the limit, otherwise a table whose rows all fill the
 * same grid and whose every cell has at least one paragraph (Word requires one
 * even in an empty cell).
 */
export declare function normalizeTable(table: Table, options: PasteOptions): Table | 'too-many-columns' | null;

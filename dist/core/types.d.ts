/**
 * The stored structure. It is deliberately small: only what a printed document
 * needs. There is no HTML, no URL, no font name and no class in it, so nothing
 * from the clipboard can reach your page or your database except plain text
 * and these few formatting values.
 */
export interface Run {
    /** `\n` is a line break. */
    text: string;
    bold?: true;
    italic?: true;
    underline?: true;
    /** Half-points (24 = 12 pt). Omitted when it equals the default size. */
    size?: number;
    /** `RRGGBB`. Omitted for black. */
    color?: string;
}
export type Align = 'left' | 'center' | 'right' | 'justify';
export interface Paragraph {
    type: 'paragraph';
    align?: Align;
    /** Left indent in twips (1/20 pt, 1440 per inch). */
    indent?: number;
    runs: Run[];
}
export interface CellBorders {
    top: boolean;
    right: boolean;
    bottom: boolean;
    left: boolean;
}
export type VerticalAlign = 'top' | 'center' | 'bottom';
export interface Cell {
    paragraphs: Paragraph[];
    colSpan?: number;
    rowSpan?: number;
    /** Fill color, `RRGGBB`. */
    shading?: string;
    verticalAlign?: VerticalAlign;
    /** Omitted when all four sides are drawn. */
    borders?: CellBorders;
}
export interface Table {
    type: 'table';
    /** Width of each grid column in twips. */
    columnWidths: number[];
    /** As in HTML: a merged cell appears only in the row where it starts. */
    rows: Cell[][];
}
export type Block = Paragraph | Table;
export type PasteContent = Block[];

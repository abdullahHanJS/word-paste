import type { Align, PasteContent } from '../core/types.js';
/** A browser editing command; `false` where unsupported (test environments). */
export declare function command(name: string, value?: string): boolean;
/** The selection's range when it lies inside the editor. */
export declare function selectionIn(root: HTMLElement): Range | null;
/** Puts the caret at the end of the node's contents. */
export declare function caretToEnd(node: Node): void;
/**
 * When the editor ends with a table, appends an empty paragraph after it;
 * otherwise the caret cannot be placed below the table. Returns the paragraph
 * it added.
 */
export declare function ensureTrailingParagraph(root: HTMLElement, align: Align): HTMLElement | null;
/**
 * Inserts pasted blocks at the caret. Inside a table cell they go into the
 * cell; elsewhere the paragraph under the caret is split and the blocks are
 * added at the top level. In an empty editor they replace the content.
 */
export declare function insertBlocks(root: HTMLElement, content: PasteContent, empty: boolean, align: Align): void;

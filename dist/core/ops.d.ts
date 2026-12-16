import { type PasteOptionsInput } from './options.js';
import type { Align, Paragraph, PasteContent } from './types.js';
/** Plain text to content: one paragraph per line, an empty one per empty line. */
export declare function plainTextToContent(text: string, align?: Align): PasteContent;
/** Drops empty top-level paragraphs (the content to send to a server). */
export declare function stripEmptyParagraphs(content: PasteContent): PasteContent;
/** Every paragraph of the content, table cells included, in order. */
export declare function contentParagraphs(content: PasteContent): Paragraph[];
/**
 * The content as plain text: one line per paragraph, one line per table row
 * with its cells joined by `" | "`.
 */
export declare function contentPlainText(content: PasteContent): string;
/** Whether the content has any text to print. */
export declare function contentHasText(content: PasteContent): boolean;
export interface ContentLimitIssue {
    code: 'too-many-blocks' | 'table-too-large';
    message: string;
}
/**
 * Reports content over the limits the server will reject, so the user can be
 * told before saving. A large table is never cropped silently (a row must not
 * disappear from an official document); saving is blocked instead.
 */
export declare function contentLimitIssue(content: PasteContent, options?: PasteOptionsInput): ContentLimitIssue | null;
/**
 * Joins hard-wrapped lines: text from a PDF or an e-mail arrives with every
 * line as its own paragraph. Consecutive non-empty paragraphs become one
 * (joined by a space); an empty paragraph or a table is a boundary. One empty
 * paragraph is kept as the boundary, so applying it twice changes nothing.
 */
export declare function joinWrappedParagraphs(content: PasteContent): PasteContent;

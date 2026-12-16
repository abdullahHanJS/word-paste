import { type PasteOptionsInput } from '../core/options.js';
import type { PasteContent } from '../core/types.js';
import { type SchemaCode } from './schema.js';
export type ParseErrorCode = 'invalid' | 'too-large' | 'too-many-columns' | 'hidden-text' | 'empty' | 'text-too-long' | SchemaCode;
export interface ParseContentOptions extends PasteOptionsInput {
    /** Accept content with no text (`content: []`). Default `false`. */
    allowEmpty?: boolean;
    /** Your own wording per error code, for example in another language. */
    messages?: Partial<Record<ParseErrorCode, string>>;
}
export type ParsedContent = {
    ok: true;
    content: PasteContent;
    text: string;
} | {
    ok: false;
    code: ParseErrorCode;
    message: string;
};
/**
 * Validates content received from a client and brings it to the form to
 * store. Never trust the client: the route can be called directly, so this is
 * the only gate between a clipboard and your database.
 *
 * It checks the strict schema (an unknown field is rejected), normalizes the
 * text, drops empty paragraphs, repairs the table grid, fits column widths to
 * the page, rejects text hidden by low contrast and limits the length of the
 * derived plain text. On success `content` is what to store and `text` is its
 * plain-text form (for lists, search and length limits).
 */
export declare function parseContent(raw: unknown, options?: ParseContentOptions): ParsedContent;

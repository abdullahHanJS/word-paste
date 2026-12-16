import { type PasteOptionsInput } from './options.js';
import type { Align, PasteContent } from './types.js';
export interface HtmlToContentOptions extends PasteOptionsInput {
    /** Alignment of a top-level paragraph that states none. Default `left`. */
    defaultAlign?: Align;
    /** Keep empty top-level `<p>` elements (for reading an editor's state). */
    keepEmpty?: boolean;
    /**
     * Parser for an HTML string. Defaults to the global `DOMParser`; pass one
     * from jsdom or linkedom to run outside a browser.
     */
    domParser?: {
        parseFromString(html: string, type: 'text/html'): Document;
    };
}
/**
 * Converts HTML to the stored structure. `source` is either an HTML string
 * (clipboard `text/html`) or an element whose children are read (an editor's
 * root). A string is parsed in an inert document and never touches the page.
 */
export declare function htmlToContent(source: string | Element, options?: HtmlToContentOptions): PasteContent;

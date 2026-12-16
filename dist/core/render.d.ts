import type { Align, PasteContent } from './types.js';
export interface ContentToFragmentOptions {
    /** Alignment of a top-level paragraph that stores none. Default `left`. */
    defaultAlign?: Align;
}
/**
 * Builds the DOM for the content: `<p>`, `<span>`, `<br>` and
 * `<table>/<tbody>/<tr>/<td>` with `style`, `colspan` and `rowspan` only.
 * `htmlToContent` reads this output back to the same content.
 */
export declare function contentToFragment(content: PasteContent, doc: Document, options?: ContentToFragmentOptions): DocumentFragment;

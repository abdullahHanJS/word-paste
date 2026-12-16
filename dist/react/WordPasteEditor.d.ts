import { type CSSProperties, type ReactNode } from 'react';
import type { PasteOptionsInput } from '../core/options.js';
import type { Align, PasteContent } from '../core/types.js';
export interface WordPasteEditorLabels {
    /** Accessible name of the editable area. */
    editor: string;
    toolbar: string;
    bold: string;
    italic: string;
    underline: string;
    alignLeft: string;
    alignCenter: string;
    alignRight: string;
    alignJustify: string;
    joinLines: string;
    joinLinesHint: string;
}
export declare const DEFAULT_LABELS: WordPasteEditorLabels;
export interface WordPasteEditorHandle {
    /** The current content, empty paragraphs included. */
    getContent(): PasteContent;
    /** Replaces the content and reports it through `onChange`. */
    setContent(content: PasteContent): void;
    focus(): void;
}
export interface WordPasteEditorProps {
    id?: string;
    /** The first content. A later change does not rebuild the editor. */
    initialContent?: PasteContent;
    /**
     * The current content after every change, empty paragraphs included. Pass
     * it through `stripEmptyParagraphs` before sending it to a server.
     */
    onChange?: (content: PasteContent) => void;
    /** Alignment of paragraphs that state none. Default `left`. */
    defaultAlign?: Align;
    /** Parser limits and page settings. */
    options?: PasteOptionsInput;
    labels?: Partial<WordPasteEditorLabels>;
    /** `false` hides the toolbar. */
    toolbar?: boolean;
    /** Extra toolbar content, placed at the end. */
    toolbarExtra?: ReactNode;
    invalid?: boolean;
    className?: string;
    style?: CSSProperties;
    'aria-describedby'?: string;
}
/**
 * A small rich-text editor that accepts content pasted from Word and Excel
 * with its formatting: bold, italic, underline, size, color, alignment,
 * indent, lists and tables with merged cells.
 *
 * The pasted HTML is never inserted into the page: `htmlToContent` reduces it
 * to `PasteContent` and the editor's DOM is built from that structure. The
 * editor's state is its DOM; on every change it is read back with the same
 * parser and reported through `onChange`. Rows and columns cannot be added to
 * a table: cell text is edited, and a table whose shape must change is pasted
 * again.
 */
export declare const WordPasteEditor: import("react").ForwardRefExoticComponent<WordPasteEditorProps & import("react").RefAttributes<WordPasteEditorHandle>>;

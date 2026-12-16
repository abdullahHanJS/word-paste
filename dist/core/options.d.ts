/** Limits shared by the browser parser and the server validator. */
export interface PasteLimits {
    /** Length of the content as JSON. */
    json: number;
    /** Top-level paragraphs and tables. */
    blocks: number;
    rows: number;
    columns: number;
    /** Paragraphs in one table cell. */
    cellParagraphs: number;
    /** Runs in one paragraph. */
    runs: number;
    /** Characters in one run. */
    runText: number;
    /** Smallest font size in half-points. Smaller text is unreadable. */
    sizeMin: number;
    /** Largest font size in half-points. */
    sizeMax: number;
    /** Largest left indent in twips. */
    indentMax: number;
    /** Characters in the derived plain text. */
    text: number;
}
export interface PasteOptions {
    /** Usable page width in twips; tables are scaled down to fit it. */
    pageWidth: number;
    /** Body font size in half-points. A run of this size stores no `size`. */
    defaultSize: number;
    /** Lowest accepted WCAG contrast between text and its background. */
    minContrast: number;
    /** Indent of an HTML list item in twips. */
    listIndent: number;
    limits: PasteLimits;
}
export type PasteOptionsInput = Partial<Omit<PasteOptions, 'limits'>> & {
    limits?: Partial<PasteLimits>;
};
export declare const DEFAULT_LIMITS: PasteLimits;
export declare const DEFAULT_OPTIONS: PasteOptions;
export declare function resolveOptions(input?: PasteOptionsInput): PasteOptions;

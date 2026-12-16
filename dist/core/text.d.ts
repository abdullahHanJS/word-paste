import type { Run } from './types.js';
/** Zero-width characters and the BOM: removed. */
export declare const ZERO_WIDTH: RegExp;
/** White space, non-breaking kinds included: collapsed to one space. */
export declare const WHITESPACE: RegExp;
/**
 * Drops empty runs, merges neighbours that share a format (Word splits one
 * sentence into several runs) and trims the paragraph's leading and trailing
 * white space. Returns new run objects.
 */
export declare function tidyRuns(runs: Run[]): Run[];

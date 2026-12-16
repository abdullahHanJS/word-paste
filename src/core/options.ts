/** Limits shared by the browser parser and the server validator. */
export interface PasteLimits {
  /** Length of the content as JSON. */
  json: number
  /** Top-level paragraphs and tables. */
  blocks: number
  rows: number
  columns: number
  /** Paragraphs in one table cell. */
  cellParagraphs: number
  /** Runs in one paragraph. */
  runs: number
  /** Characters in one run. */
  runText: number
  /** Smallest font size in half-points. Smaller text is unreadable. */
  sizeMin: number
  /** Largest font size in half-points. */
  sizeMax: number
  /** Largest left indent in twips. */
  indentMax: number
  /** Characters in the derived plain text. */
  text: number
}

export interface PasteOptions {
  /** Usable page width in twips; tables are scaled down to fit it. */
  pageWidth: number
  /** Body font size in half-points. A run of this size stores no `size`. */
  defaultSize: number
  /** Lowest accepted WCAG contrast between text and its background. */
  minContrast: number
  /** Indent of an HTML list item in twips. */
  listIndent: number
  limits: PasteLimits
}

export type PasteOptionsInput = Partial<Omit<PasteOptions, 'limits'>> & {
  limits?: Partial<PasteLimits>
}

export const DEFAULT_LIMITS: PasteLimits = {
  json: 300_000,
  blocks: 300,
  rows: 200,
  columns: 20,
  cellParagraphs: 50,
  runs: 200,
  runText: 20_000,
  // 7 pt to 28 pt.
  sizeMin: 14,
  sizeMax: 56,
  // 4 inches.
  indentMax: 5760,
  text: 20_000,
}

export const DEFAULT_OPTIONS: PasteOptions = {
  // A4 (11906 twips) minus a 2 cm margin (1134 twips) on each side.
  pageWidth: 9638,
  // 11 pt.
  defaultSize: 22,
  minContrast: 2.5,
  listIndent: 720,
  limits: DEFAULT_LIMITS,
}

export function resolveOptions(input?: PasteOptionsInput): PasteOptions {
  if (!input) return DEFAULT_OPTIONS
  return {
    pageWidth: input.pageWidth ?? DEFAULT_OPTIONS.pageWidth,
    defaultSize: input.defaultSize ?? DEFAULT_OPTIONS.defaultSize,
    minContrast: input.minContrast ?? DEFAULT_OPTIONS.minContrast,
    listIndent: input.listIndent ?? DEFAULT_OPTIONS.listIndent,
    limits: input.limits
      ? { ...DEFAULT_LIMITS, ...input.limits }
      : DEFAULT_LIMITS,
  }
}

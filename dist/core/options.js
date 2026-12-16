export const DEFAULT_LIMITS = {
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
};
export const DEFAULT_OPTIONS = {
    // A4 (11906 twips) minus a 2 cm margin (1134 twips) on each side.
    pageWidth: 9638,
    // 11 pt.
    defaultSize: 22,
    minContrast: 2.5,
    listIndent: 720,
    limits: DEFAULT_LIMITS,
};
export function resolveOptions(input) {
    if (!input)
        return DEFAULT_OPTIONS;
    return {
        pageWidth: input.pageWidth ?? DEFAULT_OPTIONS.pageWidth,
        defaultSize: input.defaultSize ?? DEFAULT_OPTIONS.defaultSize,
        minContrast: input.minContrast ?? DEFAULT_OPTIONS.minContrast,
        listIndent: input.listIndent ?? DEFAULT_OPTIONS.listIndent,
        limits: input.limits
            ? { ...DEFAULT_LIMITS, ...input.limits }
            : DEFAULT_LIMITS,
    };
}

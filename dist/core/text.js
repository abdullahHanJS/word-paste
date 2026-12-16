// Invisible characters are built from their codes so they never appear in
// the source file.
const chars = (...codes) => codes.map((code) => String.fromCharCode(code)).join('');
/** Zero-width characters and the BOM: removed. */
export const ZERO_WIDTH = new RegExp(`[${chars(0x200b, 0x200c, 0x200d, 0x2060, 0xfeff)}]`, 'g');
/** White space, non-breaking kinds included: collapsed to one space. */
export const WHITESPACE = new RegExp(`[ \\t\\r\\n\\f${chars(0x00a0, 0x2007, 0x202f)}]+`, 'g');
const sameFormat = (a, b) => a.bold === b.bold &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.size === b.size &&
    a.color === b.color;
/**
 * Drops empty runs, merges neighbours that share a format (Word splits one
 * sentence into several runs) and trims the paragraph's leading and trailing
 * white space. Returns new run objects.
 */
export function tidyRuns(runs) {
    const merged = [];
    for (const run of runs) {
        if (run.text === '')
            continue;
        const last = merged[merged.length - 1];
        if (last && sameFormat(last, run))
            last.text += run.text;
        else
            merged.push({ ...run });
    }
    while (merged.length > 0) {
        merged[0].text = merged[0].text.trimStart();
        if (merged[0].text !== '')
            break;
        merged.shift();
    }
    while (merged.length > 0) {
        const last = merged[merged.length - 1];
        last.text = last.text.trimEnd();
        if (last.text !== '')
            break;
        merged.pop();
    }
    return merged;
}

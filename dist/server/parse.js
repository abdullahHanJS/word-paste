import { contrastRatio } from '../core/color.js';
import { contentPlainText } from '../core/ops.js';
import { DEFAULT_OPTIONS, resolveOptions, } from '../core/options.js';
import { normalizeParagraph, normalizeTable } from './normalize.js';
import { SCHEMA_CODES, contentSchema, createContentSchema, } from './schema.js';
const DEFAULT_MESSAGES = {
    invalid: () => 'The content is invalid or too large.',
    'too-large': () => 'The content is too large.',
    'invalid-color': () => 'A color is invalid.',
    'size-too-small': () => 'The font size is too small.',
    'size-too-large': () => 'The font size is too large.',
    'too-many-columns': (limits) => `A table can have at most ${limits.columns} columns.`,
    'hidden-text': () => 'The text color is almost the same as its background; invisible text is not accepted.',
    empty: () => 'The text cannot be empty.',
    'text-too-long': (limits) => `The text can be at most ${limits.text} characters.`,
};
const readable = (paragraphs, background, minContrast) => paragraphs.every((paragraph) => paragraph.runs.every((run) => contrastRatio(run.color ?? '000000', background) >= minContrast));
const schemaFor = (options) => options.limits === DEFAULT_OPTIONS.limits
    ? contentSchema
    : createContentSchema(options.limits);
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
export function parseContent(raw, options = {}) {
    const resolved = resolveOptions(options);
    const { limits } = resolved;
    const fail = (code) => ({
        ok: false,
        code,
        message: options.messages?.[code] ?? DEFAULT_MESSAGES[code](limits),
    });
    let size;
    try {
        size = JSON.stringify(raw)?.length ?? 0;
    }
    catch {
        return fail('invalid');
    }
    if (size > limits.json)
        return fail('too-large');
    const parsed = schemaFor(resolved).safeParse(raw);
    if (!parsed.success) {
        const message = parsed.error.issues[0]?.message;
        const own = SCHEMA_CODES.find((code) => code === message);
        return fail(own ?? 'invalid');
    }
    const content = [];
    for (const block of parsed.data) {
        if (block.type === 'paragraph') {
            const paragraph = normalizeParagraph(block);
            if (paragraph.runs.length === 0)
                continue;
            if (!readable([paragraph], 'FFFFFF', resolved.minContrast))
                return fail('hidden-text');
            content.push(paragraph);
            continue;
        }
        const table = normalizeTable(block, resolved);
        if (table === null)
            continue;
        if (table === 'too-many-columns')
            return fail('too-many-columns');
        for (const row of table.rows)
            for (const cell of row)
                if (!readable(cell.paragraphs, cell.shading ?? 'FFFFFF', resolved.minContrast))
                    return fail('hidden-text');
        content.push(table);
    }
    const text = contentPlainText(content);
    const empty = text.replace(/[\s|]/g, '') === '';
    if (empty && !options.allowEmpty)
        return fail('empty');
    if (text.length > limits.text)
        return fail('text-too-long');
    return { ok: true, content: empty ? [] : content, text: empty ? '' : text };
}

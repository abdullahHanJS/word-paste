import { z } from 'zod';
import { DEFAULT_LIMITS } from '../core/options.js';
/**
 * Issue codes used as Zod messages, so `parseContent` can tell its own
 * user-facing failures from generic schema errors.
 */
export const SCHEMA_CODES = [
    'invalid-color',
    'size-too-small',
    'size-too-large',
];
/**
 * The Zod schema of the stored structure. Every object is strict: an unknown
 * field (`html`, `href`, `font`, …) is rejected, not ignored.
 */
export function createContentSchema(limits = DEFAULT_LIMITS) {
    const hexColor = z
        .string()
        .regex(/^[0-9A-Fa-f]{6}$/, 'invalid-color');
    const span = z.number().int().min(1).max(limits.rows);
    const run = z.strictObject({
        text: z.string().max(limits.runText),
        bold: z.literal(true).optional(),
        italic: z.literal(true).optional(),
        underline: z.literal(true).optional(),
        size: z
            .number()
            .int()
            .min(limits.sizeMin, 'size-too-small')
            .max(limits.sizeMax, 'size-too-large')
            .optional(),
        color: hexColor.optional(),
    });
    const paragraph = z.strictObject({
        type: z.literal('paragraph'),
        align: z.enum(['left', 'center', 'right', 'justify']).optional(),
        indent: z.number().int().min(0).max(limits.indentMax).optional(),
        runs: z.array(run).max(limits.runs),
    });
    const cell = z.strictObject({
        paragraphs: z.array(paragraph).max(limits.cellParagraphs),
        colSpan: span.optional(),
        rowSpan: span.optional(),
        shading: hexColor.optional(),
        verticalAlign: z.enum(['top', 'center', 'bottom']).optional(),
        borders: z
            .strictObject({
            top: z.boolean(),
            right: z.boolean(),
            bottom: z.boolean(),
            left: z.boolean(),
        })
            .optional(),
    });
    const table = z.strictObject({
        type: z.literal('table'),
        columnWidths: z
            .array(z.number().int().min(1).max(40_000))
            .max(limits.columns),
        rows: z.array(z.array(cell).max(limits.columns)).max(limits.rows),
    });
    return z
        .array(z.discriminatedUnion('type', [paragraph, table]))
        .max(limits.blocks);
}
/** The schema with the default limits. */
export const contentSchema = createContentSchema();

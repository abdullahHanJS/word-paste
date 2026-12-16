import { z } from 'zod';
import { type PasteLimits } from '../core/options.js';
/**
 * Issue codes used as Zod messages, so `parseContent` can tell its own
 * user-facing failures from generic schema errors.
 */
export declare const SCHEMA_CODES: readonly ['invalid-color', 'size-too-small', 'size-too-large'];
export type SchemaCode = (typeof SCHEMA_CODES)[number];
/**
 * The Zod schema of the stored structure. Every object is strict: an unknown
 * field (`html`, `href`, `font`, …) is rejected, not ignored.
 */
export declare function createContentSchema(limits?: PasteLimits): z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"paragraph">;
    align: z.ZodOptional<z.ZodEnum<{
        center: "center";
        justify: "justify";
        left: "left";
        right: "right";
    }>>;
    indent: z.ZodOptional<z.ZodNumber>;
    runs: z.ZodArray<z.ZodObject<{
        text: z.ZodString;
        bold: z.ZodOptional<z.ZodLiteral<true>>;
        italic: z.ZodOptional<z.ZodLiteral<true>>;
        underline: z.ZodOptional<z.ZodLiteral<true>>;
        size: z.ZodOptional<z.ZodNumber>;
        color: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"table">;
    columnWidths: z.ZodArray<z.ZodNumber>;
    rows: z.ZodArray<z.ZodArray<z.ZodObject<{
        paragraphs: z.ZodArray<z.ZodObject<{
            type: z.ZodLiteral<"paragraph">;
            align: z.ZodOptional<z.ZodEnum<{
                center: "center";
                justify: "justify";
                left: "left";
                right: "right";
            }>>;
            indent: z.ZodOptional<z.ZodNumber>;
            runs: z.ZodArray<z.ZodObject<{
                text: z.ZodString;
                bold: z.ZodOptional<z.ZodLiteral<true>>;
                italic: z.ZodOptional<z.ZodLiteral<true>>;
                underline: z.ZodOptional<z.ZodLiteral<true>>;
                size: z.ZodOptional<z.ZodNumber>;
                color: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>>;
        colSpan: z.ZodOptional<z.ZodNumber>;
        rowSpan: z.ZodOptional<z.ZodNumber>;
        shading: z.ZodOptional<z.ZodString>;
        verticalAlign: z.ZodOptional<z.ZodEnum<{
            bottom: "bottom";
            center: "center";
            top: "top";
        }>>;
        borders: z.ZodOptional<z.ZodObject<{
            top: z.ZodBoolean;
            right: z.ZodBoolean;
            bottom: z.ZodBoolean;
            left: z.ZodBoolean;
        }, z.core.$strict>>;
    }, z.core.$strict>>>;
}, z.core.$strict>], "type">>;
/** The schema with the default limits. */
export declare const contentSchema: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"paragraph">;
    align: z.ZodOptional<z.ZodEnum<{
        center: "center";
        justify: "justify";
        left: "left";
        right: "right";
    }>>;
    indent: z.ZodOptional<z.ZodNumber>;
    runs: z.ZodArray<z.ZodObject<{
        text: z.ZodString;
        bold: z.ZodOptional<z.ZodLiteral<true>>;
        italic: z.ZodOptional<z.ZodLiteral<true>>;
        underline: z.ZodOptional<z.ZodLiteral<true>>;
        size: z.ZodOptional<z.ZodNumber>;
        color: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"table">;
    columnWidths: z.ZodArray<z.ZodNumber>;
    rows: z.ZodArray<z.ZodArray<z.ZodObject<{
        paragraphs: z.ZodArray<z.ZodObject<{
            type: z.ZodLiteral<"paragraph">;
            align: z.ZodOptional<z.ZodEnum<{
                center: "center";
                justify: "justify";
                left: "left";
                right: "right";
            }>>;
            indent: z.ZodOptional<z.ZodNumber>;
            runs: z.ZodArray<z.ZodObject<{
                text: z.ZodString;
                bold: z.ZodOptional<z.ZodLiteral<true>>;
                italic: z.ZodOptional<z.ZodLiteral<true>>;
                underline: z.ZodOptional<z.ZodLiteral<true>>;
                size: z.ZodOptional<z.ZodNumber>;
                color: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>>;
        colSpan: z.ZodOptional<z.ZodNumber>;
        rowSpan: z.ZodOptional<z.ZodNumber>;
        shading: z.ZodOptional<z.ZodString>;
        verticalAlign: z.ZodOptional<z.ZodEnum<{
            bottom: "bottom";
            center: "center";
            top: "top";
        }>>;
        borders: z.ZodOptional<z.ZodObject<{
            top: z.ZodBoolean;
            right: z.ZodBoolean;
            bottom: z.ZodBoolean;
            left: z.ZodBoolean;
        }, z.core.$strict>>;
    }, z.core.$strict>>>;
}, z.core.$strict>], "type">>;

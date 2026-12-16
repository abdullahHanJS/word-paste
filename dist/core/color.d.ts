/**
 * CSS color to `RRGGBB`. System colors (`windowtext`), `transparent`, fully
 * transparent `rgba()` and anything unrecognized give `null`.
 */
export declare function parseColor(value: string | null | undefined): string | null;
/** WCAG contrast ratio of two `RRGGBB` colors (1 to 21). */
export declare function contrastRatio(a: string, b: string): number;

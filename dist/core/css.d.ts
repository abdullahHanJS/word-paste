export type Declaration = [name: string, value: string];
export type ClassStyles = Map<string, Declaration[]>;
export declare function parseDeclarations(css: string): Declaration[];
/**
 * Class rules from `<style>` blocks. Word and Excel put part of the formatting
 * in classes (`p.MsoNormal`, `td.xl65`) instead of inline styles.
 */
export declare function readClassStyles(doc: Document): ClassStyles;
/** An element's declarations: class rules first, then inline style (it wins). */
export declare function declarationsOf(element: Element, classes: ClassStyles): Declaration[];
export declare const lastValue: (declarations: Declaration[], ...names: string[]) => string | undefined;
/** CSS length to points. Percentages, `em` and unknown values give `null`. */
export declare function lengthToPt(value: string | null | undefined): number | null;
/** The first color in a `background` shorthand. */
export declare function backgroundColor(declarations: Declaration[]): string | null;
export declare const isHidden: (declarations: Declaration[]) => boolean;

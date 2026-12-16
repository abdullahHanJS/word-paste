const NAMED_COLORS = {
    black: '000000',
    white: 'FFFFFF',
    red: 'FF0000',
    green: '008000',
    blue: '0000FF',
    yellow: 'FFFF00',
    gray: '808080',
    grey: '808080',
    silver: 'C0C0C0',
    maroon: '800000',
    navy: '000080',
    purple: '800080',
    teal: '008080',
    olive: '808000',
    lime: '00FF00',
    aqua: '00FFFF',
    cyan: '00FFFF',
    fuchsia: 'FF00FF',
    magenta: 'FF00FF',
    orange: 'FFA500',
};
const hex2 = (value) => Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
/**
 * CSS color to `RRGGBB`. System colors (`windowtext`), `transparent`, fully
 * transparent `rgba()` and anything unrecognized give `null`.
 */
export function parseColor(value) {
    if (!value)
        return null;
    const raw = value.trim().toLowerCase();
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(raw);
    if (hex) {
        const digits = hex[1];
        return (digits.length === 3
            ? digits
                .split('')
                .map((digit) => digit + digit)
                .join('')
            : digits).toUpperCase();
    }
    const rgb = /^rgba?\(([^)]+)\)$/.exec(raw);
    if (rgb) {
        const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
        if (parts.length < 3)
            return null;
        if (parts[3] !== undefined && Number.parseFloat(parts[3]) === 0)
            return null;
        const channels = parts
            .slice(0, 3)
            .map((part) => part.endsWith('%')
            ? (Number.parseFloat(part) / 100) * 255
            : Number.parseFloat(part));
        if (channels.some((channel) => Number.isNaN(channel)))
            return null;
        return channels.map(hex2).join('');
    }
    return NAMED_COLORS[raw] ?? null;
}
function luminance(hex) {
    const channel = (offset) => {
        const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}
/** WCAG contrast ratio of two `RRGGBB` colors (1 to 21). */
export function contrastRatio(a, b) {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

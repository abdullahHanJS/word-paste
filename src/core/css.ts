import { parseColor } from './color.js'

export type Declaration = [name: string, value: string]
export type ClassStyles = Map<string, Declaration[]>

export function parseDeclarations(css: string): Declaration[] {
  const out: Declaration[] = []
  for (const part of css.split(';')) {
    const colon = part.indexOf(':')
    if (colon < 0) continue
    const name = part.slice(0, colon).trim().toLowerCase()
    const value = part
      .slice(colon + 1)
      .replace(/!important/gi, '')
      .trim()
    if (name && value) out.push([name, value])
  }
  return out
}

/**
 * Class rules from `<style>` blocks. Word and Excel put part of the formatting
 * in classes (`p.MsoNormal`, `td.xl65`) instead of inline styles.
 */
export function readClassStyles(doc: Document): ClassStyles {
  const classes: ClassStyles = new Map()
  for (const style of Array.from(doc.querySelectorAll('style'))) {
    const css = (style.textContent ?? '').replace(/\/\*[\s\S]*?\*\//g, '')
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selectors = match[1].replace(/<!--|-->/g, '').trim()
      if (selectors.startsWith('@')) continue
      const declarations = parseDeclarations(match[2])
      for (const selector of selectors.split(',')) {
        // Only plain class selectors: `p.Name`, `.Name`, `td.Name`.
        const simple = /^[a-z0-9]*\.([\w-]+)$/i.exec(selector.trim())
        if (!simple) continue
        const name = simple[1].toLowerCase()
        classes.set(name, [...(classes.get(name) ?? []), ...declarations])
      }
    }
  }
  return classes
}

/** An element's declarations: class rules first, then inline style (it wins). */
export function declarationsOf(
  element: Element,
  classes: ClassStyles,
): Declaration[] {
  const fromClasses = (element.getAttribute('class') ?? '')
    .split(/\s+/)
    .flatMap((name) => classes.get(name.toLowerCase()) ?? [])
  return [
    ...fromClasses,
    ...parseDeclarations(element.getAttribute('style') ?? ''),
  ]
}

export const lastValue = (declarations: Declaration[], ...names: string[]) => {
  for (let index = declarations.length - 1; index >= 0; index -= 1)
    if (names.includes(declarations[index][0])) return declarations[index][1]
  return undefined
}

const UNIT_TO_PT: Record<string, number> = {
  pt: 1,
  px: 0.75,
  in: 72,
  cm: 28.3465,
  mm: 2.83465,
  pc: 12,
  '': 0.75,
}

/** CSS length to points. Percentages, `em` and unknown values give `null`. */
export function lengthToPt(value: string | null | undefined): number | null {
  if (!value) return null
  const match = /^(-?\d*\.?\d+)\s*([a-z]*)$/i.exec(value.trim())
  if (!match) return null
  const factor = UNIT_TO_PT[match[2].toLowerCase()]
  return factor === undefined ? null : Number(match[1]) * factor
}

/** The first color in a `background` shorthand. */
export function backgroundColor(declarations: Declaration[]): string | null {
  const value = lastValue(declarations, 'background-color', 'background')
  if (!value) return null
  const whole = parseColor(value)
  if (whole) return whole
  for (const token of value.match(/rgba?\([^)]*\)|#[0-9a-f]+|[a-z]+/gi) ?? []) {
    const color = parseColor(token)
    if (color) return color
  }
  return null
}

export const isHidden = (declarations: Declaration[]) =>
  declarations.some(
    ([name, value]) =>
      (name === 'display' && value.toLowerCase() === 'none') ||
      (name === 'visibility' && value.toLowerCase() === 'hidden') ||
      (name === 'mso-hide' && value.toLowerCase() === 'all'),
  )

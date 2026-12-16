// Clipboard HTML (or the editor's own DOM) to the stored structure.
//
// Security: the clipboard HTML is never inserted into the page. It is parsed
// with `DOMParser` into a separate, inert document (scripts do not run and
// resources are not loaded) and reduced to `PasteContent`. Everything that is
// not recognized is dropped: images, link addresses, scripts, styles, fonts.

import { contrastRatio, parseColor } from './color.js'
import {
  backgroundColor,
  declarationsOf,
  isHidden,
  lastValue,
  lengthToPt,
  readClassStyles,
  type ClassStyles,
  type Declaration,
} from './css.js'
import { walkGrid } from './grid.js'
import {
  resolveOptions,
  type PasteOptions,
  type PasteOptionsInput,
} from './options.js'
import { SIDES, type Side } from './sides.js'
import { WHITESPACE, ZERO_WIDTH, tidyRuns } from './text.js'
import type {
  Align,
  Block,
  Cell,
  Paragraph,
  PasteContent,
  Run,
  Table,
} from './types.js'

interface Format {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  size?: number
  color?: string
}

interface BlockProps {
  align: Align
  indent: number
}

const ALIGN: Record<string, Align> = {
  left: 'left',
  start: 'left',
  center: 'center',
  right: 'right',
  end: 'right',
  justify: 'justify',
}

const SKIPPED_TAGS = new Set([
  'style',
  'script',
  'head',
  'title',
  'meta',
  'link',
  'img',
  'svg',
  'object',
  'embed',
  'iframe',
  'video',
  'audio',
  'canvas',
  'input',
  'button',
  'select',
  'textarea',
  'template',
  'noscript',
  'colgroup',
  'col',
  'caption',
  'map',
])

const BLOCK_TAGS = new Set([
  'p',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'ul',
  'ol',
  'dl',
  'dt',
  'dd',
  'blockquote',
  'pre',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'nav',
  'address',
  'center',
  'form',
  'fieldset',
  'figure',
  'hr',
  'tbody',
  'thead',
  'tfoot',
  'tr',
  'td',
  'th',
])

function formatOf(
  element: Element,
  declarations: Declaration[],
  base: Format,
  options: PasteOptions,
) {
  const format: Format = { ...base }
  const tag = element.tagName.toLowerCase()
  if (tag === 'b' || tag === 'strong' || /^h[1-6]$/.test(tag) || tag === 'th')
    format.bold = true
  if (tag === 'i' || tag === 'em') format.italic = true
  if (tag === 'u' || tag === 'ins') format.underline = true
  if (tag === 'font') {
    const color = parseColor(element.getAttribute('color'))
    if (color) format.color = color
  }
  for (const [name, value] of declarations) {
    const lower = value.toLowerCase()
    if (name === 'font-weight') {
      const weight = Number.parseInt(lower, 10)
      format.bold = Number.isNaN(weight)
        ? lower === 'bold' || lower === 'bolder'
        : weight >= 600
    } else if (name === 'font-style')
      format.italic = lower === 'italic' || lower === 'oblique'
    else if (name === 'text-decoration' || name === 'text-decoration-line') {
      if (lower.includes('underline')) format.underline = true
      else if (lower.startsWith('none')) format.underline = false
    } else if (name === 'font-size') {
      const pt = lengthToPt(lower)
      if (pt !== null && pt > 0)
        format.size = Math.max(
          options.limits.sizeMin,
          Math.min(options.limits.sizeMax, Math.round(pt * 2)),
        )
    } else if (name === 'color') format.color = parseColor(lower) ?? undefined
  }
  return format
}

const toRun = (text: string, format: Format, options: PasteOptions): Run => ({
  text,
  ...(format.bold ? { bold: true as const } : {}),
  ...(format.italic ? { italic: true as const } : {}),
  ...(format.underline ? { underline: true as const } : {}),
  ...(format.size !== undefined && format.size !== options.defaultSize
    ? { size: format.size }
    : {}),
  ...(format.color && format.color !== '000000' ? { color: format.color } : {}),
})

const alignOf = (element: Element, declarations: Declaration[]) =>
  ALIGN[(lastValue(declarations, 'text-align') ?? '').toLowerCase()] ??
  ALIGN[(element.getAttribute('align') ?? '').toLowerCase()]

/** Walks the tree, collecting paragraphs and (where allowed) tables. */
class Collector {
  readonly blocks: Block[] = []
  private current: Paragraph | null = null
  private prefix: string | null = null

  private readonly classes: ClassStyles
  private readonly allowTables: boolean
  private readonly keepEmpty: boolean
  private readonly options: PasteOptions

  constructor(
    classes: ClassStyles,
    allowTables: boolean,
    keepEmpty: boolean,
    options: PasteOptions,
  ) {
    this.classes = classes
    this.allowTables = allowTables
    this.keepEmpty = keepEmpty
    this.options = options
  }

  private flush() {
    if (!this.current) return
    const paragraph = { ...this.current, runs: tidyRuns(this.current.runs) }
    this.current = null
    if (paragraph.runs.length > 0) this.blocks.push(paragraph)
  }

  private paragraph(props: BlockProps): Paragraph {
    return {
      type: 'paragraph',
      align: props.align,
      ...(props.indent > 0
        ? {
            indent: Math.min(
              this.options.limits.indentMax,
              Math.round(props.indent),
            ),
          }
        : {}),
      runs: [],
    }
  }

  private open(props: BlockProps): Paragraph {
    if (!this.current) {
      this.current = this.paragraph(props)
      if (this.prefix) this.current.runs.push({ text: this.prefix })
      this.prefix = null
    }
    return this.current
  }

  private addText(raw: string, format: Format, props: BlockProps) {
    let text = raw.replace(ZERO_WIDTH, '').replace(WHITESPACE, ' ')
    if (text === '') return
    const runs = this.current?.runs ?? []
    const before = runs.length > 0 ? runs[runs.length - 1].text : ''
    // As in HTML: a space at the start of a paragraph or after a space is dropped.
    if (before === '' || /[ \n]$/.test(before)) text = text.trimStart()
    if (text === '') return
    this.open(props).runs.push(toRun(text, format, this.options))
  }

  private blockProps(
    element: Element,
    declarations: Declaration[],
    parent: BlockProps,
  ): BlockProps {
    const align = alignOf(element, declarations) ?? parent.align
    const margin = lengthToPt(lastValue(declarations, 'margin-left')) ?? 0
    const hanging = lengthToPt(lastValue(declarations, 'text-indent')) ?? 0
    // With a hanging indent (Word lists) the first line starts at
    // `margin + text-indent`.
    const own = Math.max(0, (margin + Math.min(0, hanging)) * 20)
    return { align, indent: parent.indent + own }
  }

  walk(node: Node, format: Format, props: BlockProps) {
    if (node.nodeType === 3) {
      this.addText(node.nodeValue ?? '', format, props)
      return
    }
    if (node.nodeType !== 1) return
    const element = node as Element
    const tag = element.tagName.toLowerCase()
    if (SKIPPED_TAGS.has(tag)) return
    const declarations = declarationsOf(element, this.classes)
    if (isHidden(declarations)) return

    if (tag === 'br') {
      this.open(props).runs.push(toRun('\n', format, this.options))
      return
    }
    if (tag === 'table') {
      if (this.allowTables) {
        this.flush()
        const table = readTable(
          element as HTMLTableElement,
          this.classes,
          this.options,
        )
        if (table) this.blocks.push(table)
        return
      }
      // A nested table: the text of its cells comes down as paragraphs.
    }

    const nextFormat = formatOf(element, declarations, format, this.options)
    // Word writes the list marker inside `mso-list:Ignore`, padded with
    // non-breaking spaces: it is taken as the marker and one space.
    if (
      (lastValue(declarations, 'mso-list') ?? '').toLowerCase() === 'ignore'
    ) {
      const marker = (element.textContent ?? '')
        .replace(ZERO_WIDTH, '')
        .replace(WHITESPACE, ' ')
        .trim()
      if (marker)
        this.open(props).runs.push(toRun(`${marker} `, format, this.options))
      return
    }

    if (!BLOCK_TAGS.has(tag)) {
      for (const child of Array.from(element.childNodes))
        this.walk(child, nextFormat, props)
      return
    }

    this.flush()
    let nextProps = this.blockProps(element, declarations, props)
    if (tag === 'li') {
      nextProps = {
        ...nextProps,
        indent: nextProps.indent + this.options.listIndent,
      }
      const list = element.parentElement
      if (list?.tagName.toLowerCase() === 'ol') {
        const start = Number.parseInt(list.getAttribute('start') ?? '1', 10)
        const index = Array.from(list.children)
          .filter((child) => child.tagName.toLowerCase() === 'li')
          .indexOf(element)
        this.prefix = `${(Number.isNaN(start) ? 1 : start) + index}. `
      } else this.prefix = '• '
    }
    const before = this.blocks.length
    for (const child of Array.from(element.childNodes))
      this.walk(child, nextFormat, nextProps)
    this.flush()
    this.prefix = null
    if (this.keepEmpty && tag === 'p' && this.blocks.length === before)
      this.blocks.push(this.paragraph(nextProps))
  }

  finish(): Block[] {
    this.flush()
    return this.blocks
  }
}

const BORDER_STYLES =
  /\b(solid|double|dotted|dashed|groove|ridge|inset|outset)\b/
const BORDER_OFF = /\b(none|hidden)\b|(^|\s)0(pt|px|cm|in|mm)?(\s|$)/

/**
 * A cell's borders, in declaration order (a later one overrides an earlier
 * one; Word writes `border:…;border-left:none`). With no border declaration at
 * all the result is `undefined`: all four sides are drawn.
 */
function readBorders(
  declarations: Declaration[],
  tableBordered: boolean,
): Cell['borders'] {
  const state: Record<Side, boolean> = {
    top: tableBordered,
    right: tableBordered,
    bottom: tableBordered,
    left: tableBordered,
  }
  let seen = false
  for (const [name, value] of declarations) {
    const match =
      /^border(?:-(top|right|bottom|left))?(?:-(style|width))?$/.exec(name)
    if (!match) continue
    const lower = value.toLowerCase()
    const on = BORDER_OFF.test(lower)
      ? false
      : BORDER_STYLES.test(lower)
        ? true
        : null
    if (on === null) continue
    seen = true
    for (const side of match[1] ? [match[1] as Side] : SIDES) state[side] = on
  }
  if (!seen && !tableBordered) return undefined
  return SIDES.every((side) => state[side]) ? undefined : state
}

const VERTICAL: Record<string, Cell['verticalAlign']> = {
  top: 'top',
  middle: 'center',
  center: 'center',
  bottom: 'bottom',
}

const clampSpan = (value: string | null, max: number) => {
  const parsed = Number.parseInt(value ?? '1', 10)
  return Number.isNaN(parsed) ? 1 : Math.max(1, Math.min(max, parsed))
}

/**
 * Keeps a cell's text readable: a low-contrast text color is dropped first,
 * then the fill.
 */
function ensureReadable(cell: Cell, minContrast: number) {
  const low = (color: string | undefined, background: string) =>
    contrastRatio(color ?? '000000', background) < minContrast
  const runs = cell.paragraphs.flatMap((paragraph) => paragraph.runs)
  if (cell.shading) {
    const shading = cell.shading
    for (const run of runs)
      if (run.color && low(run.color, shading) && !low(undefined, shading))
        delete run.color
    if (runs.some((run) => low(run.color, shading))) delete cell.shading
  }
  if (!cell.shading)
    for (const run of runs) if (low(run.color, 'FFFFFF')) delete run.color
}

function readTable(
  table: HTMLTableElement,
  classes: ClassStyles,
  options: PasteOptions,
): Table | null {
  const tableBordered = !['', '0'].includes(
    (table.getAttribute('border') ?? '').trim(),
  )
  const widths = new Map<Cell, number>()
  const rows: Cell[][] = []
  // A table over the limits is not cropped: `contentLimitIssue` reports it.
  for (const row of Array.from(table.rows)) {
    const cells: Cell[] = []
    for (const element of Array.from(row.cells)) {
      const declarations = declarationsOf(element, classes)
      if (isHidden(declarations)) continue
      const header = element.tagName.toLowerCase() === 'th'
      const collector = new Collector(classes, false, false, options)
      const format = formatOf(element, declarations, {}, options)
      const props: BlockProps = {
        align: alignOf(element, declarations) ?? (header ? 'center' : 'left'),
        indent: 0,
      }
      for (const child of Array.from(element.childNodes))
        collector.walk(child, format, props)
      const colSpan = clampSpan(
        element.getAttribute('colspan'),
        options.limits.columns,
      )
      const rowSpan = clampSpan(
        element.getAttribute('rowspan'),
        options.limits.rows,
      )
      const shading =
        backgroundColor(declarations) ??
        parseColor(element.getAttribute('bgcolor'))
      const verticalAlign =
        VERTICAL[
          (
            lastValue(declarations, 'vertical-align') ??
            element.getAttribute('valign') ??
            ''
          ).toLowerCase()
        ]
      const borders = readBorders(declarations, tableBordered)
      const cell: Cell = {
        paragraphs: collector.finish() as Paragraph[],
        ...(colSpan > 1 ? { colSpan } : {}),
        ...(rowSpan > 1 ? { rowSpan } : {}),
        ...(shading && shading !== 'FFFFFF' ? { shading } : {}),
        ...(verticalAlign && verticalAlign !== 'top' ? { verticalAlign } : {}),
        ...(borders ? { borders } : {}),
      }
      ensureReadable(cell, options.minContrast)
      const width =
        lengthToPt(lastValue(declarations, 'width')) ??
        lengthToPt(element.getAttribute('width'))
      if (width !== null && width > 0) widths.set(cell, width * 20)
      cells.push(cell)
    }
    rows.push(cells)
  }
  if (rows.every((row) => row.length === 0)) return null
  return {
    type: 'table',
    columnWidths: columnWidths(rows, widths, options.pageWidth),
    rows,
  }
}

/** Grid column widths in twips: from the cell widths, equal where unknown. */
function columnWidths(
  rows: Cell[][],
  cellWidths: Map<Cell, number>,
  pageWidth: number,
): number[] {
  const known = new Map<number, number>()
  const spanning: { column: number; colSpan: number; width: number }[] = []
  const columns = walkGrid(rows, (cell, column, colSpan) => {
    const width = cellWidths.get(cell)
    if (width === undefined) return
    if (colSpan === 1) {
      if (!known.has(column)) known.set(column, width)
    } else spanning.push({ column, colSpan, width })
  })
  // A merged cell's width is split equally among its unknown columns.
  for (const { column, colSpan, width } of spanning) {
    const missing: number[] = []
    let rest = width
    for (let index = column; index < column + colSpan; index += 1)
      if (known.has(index)) rest -= known.get(index) ?? 0
      else missing.push(index)
    if (missing.length > 0 && rest > 0)
      for (const index of missing) known.set(index, rest / missing.length)
  }
  const values = [...known.values()]
  const fallback =
    values.length > 0
      ? values.reduce((sum, width) => sum + width, 0) / values.length
      : pageWidth / Math.max(1, columns)
  const widths = Array.from(
    { length: columns },
    (_, index) => known.get(index) ?? fallback,
  )
  const total = widths.reduce((sum, width) => sum + width, 0)
  const factor = total > pageWidth ? pageWidth / total : 1
  return widths.map((width) => Math.max(1, Math.floor(width * factor)))
}

export interface HtmlToContentOptions extends PasteOptionsInput {
  /** Alignment of a top-level paragraph that states none. Default `left`. */
  defaultAlign?: Align
  /** Keep empty top-level `<p>` elements (for reading an editor's state). */
  keepEmpty?: boolean
  /**
   * Parser for an HTML string. Defaults to the global `DOMParser`; pass one
   * from jsdom or linkedom to run outside a browser.
   */
  domParser?: { parseFromString(html: string, type: 'text/html'): Document }
}

/**
 * Converts HTML to the stored structure. `source` is either an HTML string
 * (clipboard `text/html`) or an element whose children are read (an editor's
 * root). A string is parsed in an inert document and never touches the page.
 */
export function htmlToContent(
  source: string | Element,
  options: HtmlToContentOptions = {},
): PasteContent {
  const resolved = resolveOptions(options)
  let root: Element
  let classes: ClassStyles = new Map()
  if (typeof source === 'string') {
    const parser = options.domParser ?? new DOMParser()
    const doc = parser.parseFromString(source, 'text/html')
    classes = readClassStyles(doc)
    root = doc.body
  } else root = source
  const collector = new Collector(
    classes,
    true,
    options.keepEmpty ?? false,
    resolved,
  )
  const props: BlockProps = { align: options.defaultAlign ?? 'left', indent: 0 }
  for (const child of Array.from(root.childNodes))
    collector.walk(child, {}, props)
  const blocks = collector.finish()
  // Top-level paragraphs sit on a white page.
  for (const block of blocks)
    if (block.type === 'paragraph')
      for (const run of block.runs)
        if (
          run.color &&
          contrastRatio(run.color, 'FFFFFF') < resolved.minContrast
        )
          delete run.color
  return blocks
}

// The stored structure to DOM nodes for an editor or a preview.
//
// Only `createElement`, fixed style strings and text nodes are used; no value
// from the content is ever interpreted as HTML.

import { walkGrid } from './grid.js'
import { SIDES } from './sides.js'
import type {
  Align,
  Cell,
  Paragraph,
  PasteContent,
  Run,
  Table,
} from './types.js'

function runNodes(run: Run, doc: Document): Node[] {
  const nodes: Node[] = []
  run.text.split('\n').forEach((line, index) => {
    if (index > 0) nodes.push(doc.createElement('br'))
    if (line) nodes.push(doc.createTextNode(line))
  })
  const styles = [
    run.bold ? 'font-weight:bold' : '',
    run.italic ? 'font-style:italic' : '',
    run.underline ? 'text-decoration:underline' : '',
    run.size ? `font-size:${run.size / 2}pt` : '',
    run.color ? `color:#${run.color}` : '',
  ].filter(Boolean)
  if (styles.length === 0) return nodes
  const span = doc.createElement('span')
  span.setAttribute('style', styles.join(';'))
  span.append(...nodes)
  return [span]
}

function paragraphElement(
  paragraph: Paragraph,
  doc: Document,
  fallbackAlign: Align,
): HTMLElement {
  const element = doc.createElement('p')
  const styles = [`text-align:${paragraph.align ?? fallbackAlign}`]
  if (paragraph.indent) styles.push(`margin-left:${paragraph.indent / 20}pt`)
  element.setAttribute('style', styles.join(';'))
  for (const run of paragraph.runs) element.append(...runNodes(run, doc))
  // An empty paragraph carries a line break so the caret can be placed in it.
  if (paragraph.runs.length === 0) element.append(doc.createElement('br'))
  return element
}

function tableElement(table: Table, doc: Document): HTMLElement {
  const element = doc.createElement('table')
  const body = doc.createElement('tbody')
  const cellWidths = new Map<Cell, number>()
  walkGrid(table.rows, (cell, column, colSpan) =>
    cellWidths.set(
      cell,
      table.columnWidths
        .slice(column, column + colSpan)
        .reduce((sum, width) => sum + width, 0),
    ),
  )
  for (const row of table.rows) {
    const tr = doc.createElement('tr')
    for (const cell of row) {
      const td = doc.createElement('td')
      if (cell.colSpan) td.setAttribute('colspan', String(cell.colSpan))
      if (cell.rowSpan) td.setAttribute('rowspan', String(cell.rowSpan))
      const width = cellWidths.get(cell)
      const styles = [
        width ? `width:${width / 20}pt` : '',
        ...(cell.borders
          ? SIDES.map(
              (side) =>
                `border-${side}:${cell.borders?.[side] ? '1px solid #000' : 'none'}`,
            )
          : ['border:1px solid #000']),
        cell.shading ? `background-color:#${cell.shading}` : '',
        cell.verticalAlign
          ? `vertical-align:${cell.verticalAlign === 'center' ? 'middle' : cell.verticalAlign}`
          : '',
      ].filter(Boolean)
      td.setAttribute('style', styles.join(';'))
      const paragraphs: Paragraph[] =
        cell.paragraphs.length > 0
          ? cell.paragraphs
          : [{ type: 'paragraph', align: 'left', runs: [] }]
      for (const paragraph of paragraphs)
        td.append(paragraphElement(paragraph, doc, 'left'))
      tr.append(td)
    }
    body.append(tr)
  }
  element.append(body)
  return element
}

export interface ContentToFragmentOptions {
  /** Alignment of a top-level paragraph that stores none. Default `left`. */
  defaultAlign?: Align
}

/**
 * Builds the DOM for the content: `<p>`, `<span>`, `<br>` and
 * `<table>/<tbody>/<tr>/<td>` with `style`, `colspan` and `rowspan` only.
 * `htmlToContent` reads this output back to the same content.
 */
export function contentToFragment(
  content: PasteContent,
  doc: Document,
  options: ContentToFragmentOptions = {},
): DocumentFragment {
  const fragment = doc.createDocumentFragment()
  for (const block of content)
    fragment.append(
      block.type === 'paragraph'
        ? paragraphElement(block, doc, options.defaultAlign ?? 'left')
        : tableElement(block, doc),
    )
  return fragment
}

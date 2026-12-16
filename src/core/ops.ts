import { walkGrid } from './grid.js'
import { resolveOptions, type PasteOptionsInput } from './options.js'
import { WHITESPACE, ZERO_WIDTH, tidyRuns } from './text.js'
import type { Align, Paragraph, PasteContent } from './types.js'

const emptyParagraph = (align: Align | undefined): Paragraph => ({
  type: 'paragraph',
  ...(align ? { align } : {}),
  runs: [],
})

/** Plain text to content: one paragraph per line, an empty one per empty line. */
export function plainTextToContent(
  text: string,
  align: Align = 'left',
): PasteContent {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(ZERO_WIDTH, '')
    .split('\n')
    .map((line): Paragraph => {
      const clean = line.replace(WHITESPACE, ' ').trim()
      return { type: 'paragraph', align, runs: clean ? [{ text: clean }] : [] }
    })
}

/** Drops empty top-level paragraphs (the content to send to a server). */
export function stripEmptyParagraphs(content: PasteContent): PasteContent {
  return content.filter(
    (block) => block.type === 'table' || block.runs.length > 0,
  )
}

/** Every paragraph of the content, table cells included, in order. */
export function contentParagraphs(content: PasteContent): Paragraph[] {
  return content.flatMap((block) =>
    block.type === 'paragraph'
      ? [block]
      : block.rows.flatMap((row) => row.flatMap((cell) => cell.paragraphs)),
  )
}

const paragraphText = (paragraph: Paragraph) =>
  paragraph.runs
    .map((run) => run.text)
    .join('')
    .replace(/\n/g, ' ')

/**
 * The content as plain text: one line per paragraph, one line per table row
 * with its cells joined by `" | "`.
 */
export function contentPlainText(content: PasteContent): string {
  const lines: string[] = []
  for (const block of content) {
    if (block.type === 'paragraph') lines.push(paragraphText(block))
    else
      for (const row of block.rows)
        lines.push(
          row
            .map((cell) => cell.paragraphs.map(paragraphText).join(' ').trim())
            .join(' | '),
        )
  }
  return lines.join('\n')
}

/** Whether the content has any text to print. */
export function contentHasText(content: PasteContent): boolean {
  return contentPlainText(content).replace(/[\s|]/g, '') !== ''
}

export interface ContentLimitIssue {
  code: 'too-many-blocks' | 'table-too-large'
  message: string
}

/**
 * Reports content over the limits the server will reject, so the user can be
 * told before saving. A large table is never cropped silently (a row must not
 * disappear from an official document); saving is blocked instead.
 */
export function contentLimitIssue(
  content: PasteContent,
  options?: PasteOptionsInput,
): ContentLimitIssue | null {
  const { limits } = resolveOptions(options)
  if (content.length > limits.blocks)
    return {
      code: 'too-many-blocks',
      message: `The text can have at most ${limits.blocks} paragraphs and tables.`,
    }
  for (const block of content) {
    if (block.type !== 'table') continue
    if (
      block.rows.length > limits.rows ||
      walkGrid(block.rows) > limits.columns
    )
      return {
        code: 'table-too-large',
        message: `A table can have at most ${limits.rows} rows and ${limits.columns} columns; split the table and paste it in parts.`,
      }
  }
  return null
}

/**
 * Joins hard-wrapped lines: text from a PDF or an e-mail arrives with every
 * line as its own paragraph. Consecutive non-empty paragraphs become one
 * (joined by a space); an empty paragraph or a table is a boundary. One empty
 * paragraph is kept as the boundary, so applying it twice changes nothing.
 */
export function joinWrappedParagraphs(content: PasteContent): PasteContent {
  const out: PasteContent = []
  let group: Paragraph | null = null
  let separator = false
  for (const block of content) {
    if (block.type === 'table') {
      group = null
      separator = false
      out.push(block)
      continue
    }
    if (block.runs.length === 0) {
      if (group) separator = true
      group = null
      continue
    }
    if (group) {
      group.runs = tidyRuns([...group.runs, { text: ' ' }, ...block.runs])
      continue
    }
    if (separator) out.push(emptyParagraph(block.align))
    separator = false
    group = { ...block, runs: tidyRuns(block.runs) }
    out.push(group)
  }
  return out
}

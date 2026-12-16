// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_OPTIONS,
  contentSchema,
  contrastRatio,
  parseContent,
  type PasteContent,
  type Table,
} from '../src/server/index.js'

/**
 * Validation of the structure received from a client. The client is not
 * trusted; these rules are the only gate through which clipboard content can
 * enter a system. The suite runs without a DOM.
 */

const char = (code: number) => String.fromCharCode(code)
const p = (text: string, extra: Record<string, unknown> = {}) => ({
  type: 'paragraph' as const,
  runs: [{ text, ...extra }],
})
const cell = (text: string, extra: Record<string, unknown> = {}) => ({
  paragraphs: text ? [p(text)] : [],
  ...extra,
})
const ok = (raw: unknown) => {
  const parsed = parseContent(raw)
  if (!parsed.ok) throw new Error(parsed.message)
  return parsed
}
const failure = (raw: unknown) => {
  const parsed = parseContent(raw)
  return parsed.ok ? null : parsed.code
}

describe('schema', () => {
  it('runs without a DOM', () => {
    expect(typeof document).toBe('undefined')
  })

  it('rejects unknown fields (no HTML, link or font can enter)', () => {
    for (const raw of [
      [{ type: 'paragraph', runs: [{ text: 'a', html: '<b>a</b>' }] }],
      [{ type: 'paragraph', runs: [{ text: 'a', font: 'Wingdings' }] }],
      [{ type: 'paragraph', runs: [{ text: 'a' }], style: 'x' }],
      [{ type: 'image', src: 'http://example.com/a.png' }],
      [{ type: 'paragraph', runs: [{ text: 'a', href: 'javascript:1' }] }],
      { type: 'paragraph', runs: [] },
      'text',
      null,
    ])
      expect(failure(raw)).toBe('invalid')
  })

  it('accepts only six-digit hex colors and sizes from 7 to 28 pt', () => {
    expect(failure([p('a', { color: 'red' })])).toBe('invalid-color')
    expect(failure([p('a', { color: '#FF0000' })])).toBe('invalid-color')
    expect(failure([p('a', { color: 'expression(1)' })])).toBe('invalid-color')
    expect(failure([p('a', { size: 2 })])).toBe('size-too-small')
    expect(failure([p('a', { size: 400 })])).toBe('size-too-large')
    expect(ok([p('a', { size: 24, color: 'c00000' })]).content).toEqual([
      { type: 'paragraph', runs: [{ text: 'a', size: 24, color: 'C00000' }] },
    ])
  })

  it('enforces count limits: blocks, columns, body size', () => {
    expect(failure(Array.from({ length: 301 }, () => p('a')))).toBe('invalid')
    const wide: Table = {
      type: 'table',
      columnWidths: [],
      rows: [Array.from({ length: 11 }, () => cell('a', { colSpan: 2 }))],
    }
    expect(failure([wide])).toBe('too-many-columns')
    expect(
      failure(Array.from({ length: 20 }, () => p('x'.repeat(19_000)))),
    ).toBe('too-large')
  })

  it('limits the derived text to 20 000 characters; rejects empty content', () => {
    expect(failure([p('x'.repeat(15_000)), p('y'.repeat(6_000))])).toBe(
      'text-too-long',
    )
    expect(failure([])).toBe('empty')
    expect(failure([p('  '), p(char(0x200b))])).toBe('empty')
    expect(
      failure([{ type: 'table', columnWidths: [100], rows: [[cell('')]] }]),
    ).toBe('empty')
  })

  it('exposes the Zod schema', () => {
    expect(contentSchema.safeParse([p('a')]).success).toBe(true)
    expect(contentSchema.safeParse([p('a', { html: 'x' })]).success).toBe(false)
  })
})

describe('options', () => {
  it('accepts empty content with `allowEmpty`', () => {
    expect(parseContent([p('  ')], { allowEmpty: true })).toEqual({
      ok: true,
      content: [],
      text: '',
    })
  })

  it('uses custom limits and messages', () => {
    const parsed = parseContent([p('abcdef')], {
      limits: { text: 5 },
      messages: { 'text-too-long': 'Metin çok uzun.' },
    })
    expect(parsed).toEqual({
      ok: false,
      code: 'text-too-long',
      message: 'Metin çok uzun.',
    })
    expect(parseContent([p('a', { size: 60 })]).ok).toBe(false)
    expect(parseContent([p('a', { size: 60 })], { limits: { sizeMax: 72 } }).ok)
      .toBe(true)
  })

  it('names the limit in the default message', () => {
    const parsed = parseContent([p('abcdef')], { limits: { text: 5 } })
    expect(parsed.ok ? '' : parsed.message).toBe(
      'The text can be at most 5 characters.',
    )
  })
})

describe('text normalization', () => {
  it('turns non-breaking spaces and tabs into spaces; removes zero-width and control characters', () => {
    const raw = `Board${char(0x00a0)}decision\tx${char(0x200b)}y${char(0x0b)}z${char(0x01)}`
    expect(ok([p(raw)]).text).toBe('Board decision xyz')
  })

  it('merges neighbouring runs of the same format; a split placeholder is whole again', () => {
    const { content, text } = ok([
      {
        type: 'paragraph',
        runs: [
          { text: 'Accepted ' },
          { text: '{vo' },
          { text: 'te}' },
          { text: ' by ', bold: true },
          { text: 'the board', bold: true },
        ],
      },
    ])
    expect(content).toEqual([
      {
        type: 'paragraph',
        runs: [
          { text: 'Accepted {vote}' },
          { text: ' by the board', bold: true },
        ],
      },
    ])
    expect(text).toBe('Accepted {vote} by the board')
  })

  it('drops empty paragraphs, trims the ends of a paragraph, keeps line breaks', () => {
    const { content, text } = ok([
      p('   '),
      {
        type: 'paragraph',
        align: 'center',
        indent: 720,
        runs: [{ text: '  one\ntwo  ' }],
      },
      { type: 'paragraph', runs: [] },
    ])
    expect(content).toEqual([
      {
        type: 'paragraph',
        align: 'center',
        indent: 720,
        runs: [{ text: 'one\ntwo' }],
      },
    ])
    expect(text).toBe('one two')
  })
})

describe('table grid', () => {
  const table = (rows: unknown[][], columnWidths: number[] = []) =>
    ok([{ type: 'table', columnWidths, rows }]).content[0] as Table

  it('keeps merged cells; an empty cell carries one paragraph', () => {
    const result = table(
      [
        [cell('Heading', { colSpan: 2 }), cell('Side', { rowSpan: 2 })],
        [cell('a'), cell('')],
      ],
      [2000, 2000, 1000],
    )
    expect(result.columnWidths).toEqual([2000, 2000, 1000])
    expect(result.rows.map((row) => row.length)).toEqual([2, 2])
    expect(result.rows[0][0].colSpan).toBe(2)
    expect(result.rows[0][1].rowSpan).toBe(2)
    expect(result.rows[1][1].paragraphs).toEqual([
      { type: 'paragraph', runs: [] },
    ])
  })

  it('completes a short row with empty cells; cuts an overflowing rowSpan', () => {
    const result = table([
      [cell('a'), cell('b'), cell('c', { rowSpan: 9 })],
      [cell('d')],
    ])
    // Column 3 of the second row is held from above: two cells are expected.
    expect(result.rows[1]).toHaveLength(2)
    expect(result.rows[0][2].rowSpan).toBe(2)
    expect(result.columnWidths).toHaveLength(3)
  })

  it('cuts a colSpan that runs into a column held from above', () => {
    const result = table([
      [cell('a'), cell('b', { rowSpan: 2 }), cell('c')],
      [cell('d', { colSpan: 3 }), cell('e')],
    ])
    expect(result.rows[1][0].colSpan).toBeUndefined()
    expect(result.rows[1]).toHaveLength(2)
  })

  it('makes widths equal when they do not match the grid; the total fits the page', () => {
    const equal = table([[cell('a'), cell('b')]], [500])
    expect(equal.columnWidths).toEqual([4819, 4819])
    const wide = table([[cell('a'), cell('b')]], [15_000, 5000])
    expect(wide.columnWidths[0] + wide.columnWidths[1]).toBeLessThanOrEqual(
      DEFAULT_OPTIONS.pageWidth,
    )
    expect(wide.columnWidths[0]).toBeGreaterThan(wide.columnWidths[1] * 2.9)
  })

  it('drops a table with no rows; text has one line per row, cells joined by " | "', () => {
    const { content, text } = ok([
      p('List:'),
      { type: 'table', columnWidths: [], rows: [] },
      {
        type: 'table',
        columnWidths: [],
        rows: [
          [cell('Name'), cell('Grade')],
          [cell('Abdullah Han'), cell('90')],
        ],
      },
    ] satisfies PasteContent)
    expect(content).toHaveLength(2)
    expect(text).toBe('List:\nName | Grade\nAbdullah Han | 90')
  })
})

describe('hidden content', () => {
  it('rejects near-white text on the white page', () => {
    expect(failure([p('hidden', { color: 'FFFFFF' })])).toBe('hidden-text')
    expect(failure([p('hidden', { color: 'F2F2F2' })])).toBe('hidden-text')
    expect(failure([p('red', { color: 'C00000' })])).toBeNull()
  })

  it('measures contrast against the cell fill', () => {
    const table = (shading: string, color?: string) => [
      {
        type: 'table',
        columnWidths: [1000],
        rows: [
          [
            {
              paragraphs: [p('Heading', color ? { color } : {})],
              shading,
            },
          ],
        ],
      },
    ]
    // A white heading on a dark fill is legitimate.
    expect(failure(table('1F3864', 'FFFFFF'))).toBeNull()
    // Black text (no color stored) on a dark fill is unreadable.
    expect(failure(table('000000'))).toBe('hidden-text')
    expect(failure(table('1F3864', '1F3864'))).toBe('hidden-text')
  })

  it('computes the contrast ratio', () => {
    expect(contrastRatio('000000', 'FFFFFF')).toBeCloseTo(21, 5)
    expect(contrastRatio('FFFFFF', 'FFFFFF')).toBe(1)
  })
})

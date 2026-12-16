import { describe, expect, it } from 'vitest'
import {
  contentHasText,
  contentLimitIssue,
  contentPlainText,
  contentToFragment,
  htmlToContent,
  joinWrappedParagraphs,
  lengthToPt,
  parseColor,
  plainTextToContent,
  stripEmptyParagraphs,
  type Paragraph,
  type PasteContent,
  type Table,
} from '../src/core/index.js'
import {
  HOSTILE_HTML,
  WORD_PARAGRAPHS,
  WORD_TABLE,
} from './fixtures/wordClipboard.js'

const paste = (html: string) => htmlToContent(html)

/** Writes the content to an editor's DOM and reads it back. */
function roundTrip(content: PasteContent): PasteContent {
  const root = document.createElement('div')
  root.append(contentToFragment(content, document))
  return htmlToContent(root, { keepEmpty: true })
}

describe('CSS values', () => {
  it('converts lengths to points', () => {
    expect(lengthToPt('36.0pt')).toBe(36)
    expect(lengthToPt('96px')).toBe(72)
    expect(lengthToPt('1in')).toBe(72)
    expect(lengthToPt('302')).toBe(226.5)
    expect(lengthToPt('50%')).toBeNull()
    expect(lengthToPt('auto')).toBeNull()
  })

  it('converts colors to RRGGBB; ignores system colors and transparency', () => {
    expect(parseColor('#c00000')).toBe('C00000')
    expect(parseColor('#abc')).toBe('AABBCC')
    expect(parseColor('rgb(192, 0, 0)')).toBe('C00000')
    expect(parseColor('rgba(0, 0, 0, 0)')).toBeNull()
    expect(parseColor('red')).toBe('FF0000')
    expect(parseColor('windowtext')).toBeNull()
    expect(parseColor('expression(alert(1))')).toBeNull()
  })
})

describe('Word clipboard: paragraphs', () => {
  const content = paste(WORD_PARAGRAPHS) as Paragraph[]

  it('drops the empty paragraph; splits bold, underlined and italic runs', () => {
    expect(content).toHaveLength(4)
    expect(content[0]).toEqual({
      type: 'paragraph',
      align: 'justify',
      runs: [
        { text: 'Enstitümüz ' },
        { text: 'Yazılım Mühendisliği', bold: true },
        { text: ' Anabilim Dalı öğrencisi ' },
        { text: 'Abdullah Han', underline: true },
        { text: '’ın talebinin ' },
        { text: 'uygun olduğuna', italic: true },
        { text: ' oy birliği ile karar verildi.' },
      ],
    })
  })

  it('reads alignment, size and color, also from a class rule', () => {
    expect(content[1]).toEqual({
      type: 'paragraph',
      align: 'center',
      runs: [
        { text: 'EK LİSTE', bold: true, size: 28, color: 'FF0000' },
        // The `span.Vurgu` rule: bold and dark red; the size comes from the
        // paragraph's class.
        { text: ' önemli', bold: true, size: 24, color: 'C00000' },
      ],
    })
  })

  it('keeps the list marker as text; a hanging indent becomes a left indent', () => {
    expect(content[2]).toEqual({
      type: 'paragraph',
      align: 'left',
      indent: 360,
      runs: [{ text: '1. Birinci madde' }],
    })
  })

  it('keeps line breaks and skips hidden elements', () => {
    expect(content[3].runs).toEqual([{ text: '2. İkinci\nmadde' }])
    expect(JSON.stringify(content)).not.toContain('gizli')
  })

  it('lets no font, class or Word declaration into the content', () => {
    const json = JSON.stringify(content)
    for (const leaked of ['Times', 'Mso', 'mso-', 'font', 'style', 'class'])
      expect(json).not.toContain(leaked)
  })

  it('omits the size that equals `defaultSize`', () => {
    const [first] = htmlToContent(WORD_PARAGRAPHS, {
      defaultSize: 28,
    }) as Paragraph[]
    expect(first.runs[0]).toEqual({ text: 'Enstitümüz ', size: 22 })
    const heading = (
      htmlToContent(WORD_PARAGRAPHS, { defaultSize: 28 }) as Paragraph[]
    )[1]
    expect(heading.runs[0]).toEqual({
      text: 'EK LİSTE',
      bold: true,
      color: 'FF0000',
    })
  })
})

describe('Word clipboard: table', () => {
  const content = paste(WORD_TABLE)
  const table = content[1] as Table

  it('keeps paragraph and table in order; drops the trailing empty paragraph', () => {
    expect(content.map((block) => block.type)).toEqual(['paragraph', 'table'])
    expect(contentPlainText(content)).toBe(
      'Aşağıdaki liste kabul edildi.\nÖğrenci | Sonuç\nAbdullah Han | Yazılım Mühendisliği',
    )
  })

  it('reads merged cells and column widths', () => {
    expect(table.columnWidths).toEqual([2265, 2265, 2265])
    expect(table.rows.map((row) => row.length)).toEqual([2, 2])
    expect(table.rows[0][0]).toMatchObject({ colSpan: 2, shading: 'D9D9D9' })
    expect(table.rows[0][0].paragraphs).toEqual([
      {
        type: 'paragraph',
        align: 'center',
        runs: [{ text: 'Öğrenci', bold: true }],
      },
    ])
    expect(table.rows[0][1].rowSpan).toBe(2)
  })

  it('reads borders in declaration order (border, then border-left:none)', () => {
    // A cell with all four sides drawn stores no `borders`.
    expect(table.rows[0][0].borders).toBeUndefined()
    expect(table.rows[0][1].borders).toEqual({
      top: true,
      right: true,
      bottom: true,
      left: false,
    })
    expect(table.rows[1][0].borders).toEqual({
      top: false,
      right: true,
      bottom: true,
      left: true,
    })
    expect(table.rows[1][1].borders).toEqual({
      top: false,
      right: true,
      bottom: true,
      left: false,
    })
  })

  it('keeps white text on a dark fill; several paragraphs in one cell', () => {
    const cell = table.rows[1][1]
    expect(cell.shading).toBe('000000')
    expect(cell.paragraphs.map((p) => p.runs)).toEqual([
      [{ text: 'Yazılım', color: 'FFFFFF' }],
      [{ text: 'Mühendisliği', color: 'FFFFFF' }],
    ])
  })

  it('round-trips through the editor DOM unchanged', () => {
    expect(roundTrip(content)).toEqual(content)
    const paragraphs = paste(WORD_PARAGRAPHS)
    expect(roundTrip(paragraphs)).toEqual(paragraphs)
  })
})

describe('security', () => {
  const content = paste(HOSTILE_HTML)
  const json = JSON.stringify(content)

  it('drops scripts, handlers, addresses and embedded content; keeps text only', () => {
    for (const leaked of [
      'script',
      'pwned',
      'alert',
      'javascript',
      'http',
      'onerror',
      'onclick',
      'iframe',
      'img',
      'url(',
      'position',
      'Wingdings',
      'görünmez',
    ])
      expect(json).not.toContain(leaked)
    expect(contentPlainText(content)).toBe(
      'bağlantı metni\nbeyaz yazı\nminik yazı\nkonumlu\nsiyah zeminde siyah',
    )
  })

  it('parsing runs nothing from the clipboard', () => {
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined()
  })

  it('makes invisible text visible: white color dropped, tiny size raised to 7 pt, unreadable fill removed', () => {
    const [, white, tiny, , table] = content as [
      Paragraph,
      Paragraph,
      Paragraph,
      Paragraph,
      Table,
    ]
    expect(white.runs).toEqual([{ text: 'beyaz yazı' }])
    expect(tiny.runs).toEqual([{ text: 'minik yazı', size: 14 }])
    expect(table.rows[0][0].shading).toBeUndefined()
  })

  it('builds the editor DOM from allowed elements and styles only', () => {
    const root = document.createElement('div')
    root.append(contentToFragment(content, document))
    const tags = new Set(
      Array.from(root.querySelectorAll('*')).map((el) => el.tagName),
    )
    for (const tag of tags)
      expect(['P', 'SPAN', 'BR', 'TABLE', 'TBODY', 'TR', 'TD']).toContain(tag)
    for (const element of Array.from(root.querySelectorAll('*')))
      for (const attribute of Array.from(element.attributes))
        expect(['style', 'colspan', 'rowspan']).toContain(attribute.name)
    expect(root.innerHTML).not.toMatch(/url\(|expression|javascript|http/i)
  })

  it('keeps HTML markup in text as text', () => {
    const tricky: PasteContent = [
      {
        type: 'paragraph',
        align: 'left',
        runs: [{ text: '<img src=x onerror=alert(1)> & "quotes"' }],
      },
    ]
    const root = document.createElement('div')
    root.append(contentToFragment(tricky, document))
    expect(root.querySelector('img')).toBeNull()
    expect(roundTrip(tricky)).toEqual(tricky)
  })
})

describe('other sources', () => {
  it('turns an HTML list into marked, indented paragraphs', () => {
    const content = paste(
      '<ol start="3"><li>three</li><li><b>four</b></li></ol><ul><li>item</li></ul>',
    )
    expect(content).toEqual([
      {
        type: 'paragraph',
        align: 'left',
        indent: 720,
        runs: [{ text: '3. three' }],
      },
      {
        type: 'paragraph',
        align: 'left',
        indent: 720,
        runs: [{ text: '4. ' }, { text: 'four', bold: true }],
      },
      {
        type: 'paragraph',
        align: 'left',
        indent: 720,
        runs: [{ text: '• item' }],
      },
    ])
  })

  it('brings the text of a nested table down into the cell as paragraphs', () => {
    const [table] = paste(
      '<table><tr><td>outer<table><tr><td>inner 1</td><td>inner 2</td></tr></table></td></tr></table>',
    ) as [Table]
    expect(table.rows).toHaveLength(1)
    expect(table.rows[0][0].paragraphs.map((p) => p.runs[0].text)).toEqual([
      'outer',
      'inner 1',
      'inner 2',
    ])
  })

  it('stores no borders for a table without border information; equal widths', () => {
    const [table] = paste(
      '<table><tr><th>Name</th><td>Grade</td></tr></table>',
    ) as [Table]
    expect(table.rows[0][0].borders).toBeUndefined()
    expect(table.columnWidths).toEqual([4819, 4819])
    // A header cell is bold and centred.
    expect(table.rows[0][0].paragraphs[0]).toEqual({
      type: 'paragraph',
      align: 'center',
      runs: [{ text: 'Name', bold: true }],
    })
  })

  it('fits a table wider than the page to the page', () => {
    const html =
      '<table><tr><td style="width:600pt">a</td><td style="width:200pt">b</td></tr></table>'
    const [table] = paste(html) as [Table]
    expect(table.columnWidths[0] + table.columnWidths[1]).toBeLessThanOrEqual(
      9638,
    )
    expect(table.columnWidths[0]).toBeGreaterThan(table.columnWidths[1] * 2.9)
    const [narrow] = htmlToContent(html, { pageWidth: 4000 }) as [Table]
    expect(narrow.columnWidths[0] + narrow.columnWidths[1]).toBeLessThanOrEqual(
      4000,
    )
  })

  it('uses `defaultAlign` for a paragraph that states no alignment', () => {
    expect(htmlToContent('<p>a</p>', { defaultAlign: 'justify' })).toEqual([
      { type: 'paragraph', align: 'justify', runs: [{ text: 'a' }] },
    ])
  })
})

describe('plain text and joining lines', () => {
  it('makes each line a paragraph and each empty line an empty paragraph', () => {
    const content = plainTextToContent('one\r\n\r\n  two  ')
    expect(content.map((block) => (block as Paragraph).runs)).toEqual([
      [{ text: 'one' }],
      [],
      [{ text: 'two' }],
    ])
    expect(stripEmptyParagraphs(content)).toHaveLength(2)
    expect(contentHasText(plainTextToContent(' \n '))).toBe(false)
  })

  it('joins hard-wrapped lines; an empty line is a boundary; twice changes nothing', () => {
    const content = plainTextToContent(
      'The academic calendar\nwas accepted\n\nSecond paragraph.',
    )
    const joined = joinWrappedParagraphs(content)
    expect(contentPlainText(stripEmptyParagraphs(joined))).toBe(
      'The academic calendar was accepted\nSecond paragraph.',
    )
    expect(joinWrappedParagraphs(joined)).toEqual(joined)
    expect(roundTrip(joined)).toEqual(joined)
  })

  it('keeps formatting when joining; a table is a boundary', () => {
    const table: Table = {
      type: 'table',
      columnWidths: [1000],
      rows: [
        [
          {
            paragraphs: [
              { type: 'paragraph', align: 'left', runs: [{ text: 't' }] },
            ],
          },
        ],
      ],
    }
    const joined = joinWrappedParagraphs([
      { type: 'paragraph', align: 'left', runs: [{ text: 'a', bold: true }] },
      { type: 'paragraph', align: 'left', runs: [{ text: 'b' }] },
      table,
      { type: 'paragraph', align: 'left', runs: [{ text: 'c' }] },
    ])
    expect(joined).toEqual([
      {
        type: 'paragraph',
        align: 'left',
        runs: [{ text: 'a', bold: true }, { text: ' b' }],
      },
      table,
      { type: 'paragraph', align: 'left', runs: [{ text: 'c' }] },
    ])
  })
})

describe('limits', () => {
  const tableHtml = (rows: number, columns: number) =>
    `<table>${`<tr>${'<td>x</td>'.repeat(columns)}</tr>`.repeat(rows)}</table>`

  it('does not crop a large table; reports an issue that blocks saving', () => {
    const tall = paste(tableHtml(201, 2))
    expect((tall[0] as Table).rows).toHaveLength(201)
    expect(contentLimitIssue(tall)).toMatchObject({
      code: 'table-too-large',
      message: expect.stringMatching(/at most 200 rows and 20 columns/),
    })

    const wide = paste(tableHtml(1, 21))
    expect((wide[0] as Table).rows[0]).toHaveLength(21)
    expect(contentLimitIssue(wide)?.code).toBe('table-too-large')

    expect(contentLimitIssue(paste(tableHtml(200, 20)))).toBeNull()
    expect(
      contentLimitIssue(paste(tableHtml(3, 2)), { limits: { rows: 2 } })?.code,
    ).toBe('table-too-large')
  })

  it('reports too many blocks', () => {
    expect(
      contentLimitIssue(plainTextToContent('a\n'.repeat(300) + 'a')),
    ).toMatchObject({
      code: 'too-many-blocks',
      message: expect.stringMatching(/at most 300/),
    })
  })
})

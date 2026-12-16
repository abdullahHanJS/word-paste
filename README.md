# word-paste

Paste from Word and Excel **without losing formatting**, and **without ever
inserting clipboard HTML into your page**.

`word-paste` turns the HTML that Word, Excel, Outlook or a web page puts on the
clipboard into a small JSON structure: runs, paragraphs and tables with merged
cells. Your editor is rebuilt from that structure, your server validates that
structure, and that structure is what you store. The clipboard HTML itself is
thrown away.

[Türkçe](README.tr.md)

![Pasting Word content: the editor on the left, the stored JSON on the right](docs/demo.png)

## Why

The usual ways to accept a paste from Word are both bad:

- **Take the HTML and sanitize it.** You now store and render markup written by
  someone else's software. Every sanitizer bypass is an XSS in your app, and
  Word's HTML (`mso-*` styles, conditional comments, `<o:p>`) is a mess to
  print or convert later.
- **Take plain text.** Safe, but the bold heading, the indent and the whole
  table are gone, and your users retype them.

`word-paste` takes a third way: it reads the HTML in an inert document, keeps
only what a printed document needs, and gives you data instead of markup.

What survives a paste:

| Kept | Dropped |
| --- | --- |
| bold, italic, underline | font family |
| font size, text color | images, embedded objects |
| alignment, left indent, hanging indent | link addresses (the link text stays) |
| numbered and bulleted lists (marker as text) | scripts, event handlers, `<style>`, classes |
| line breaks | hidden elements (`display:none`, `mso-hide`) |
| tables: merged cells (`colspan`/`rowspan`), column widths, per-side borders, cell fill, vertical alignment | positioning, backgrounds with `url()` |

Formatting given through Word's and Excel's `<style>` class rules
(`p.MsoNormal`, `td.xl65`) is read too, not only inline styles.

## Install

The package is published on GitHub:

```sh
npm install github:abdullahHanJS/word-paste
# or
bun add github:abdullahHanJS/word-paste
```

It has three entry points. The core has no dependencies; the other two use
peer dependencies you install only if you use them.

| Import | Runs in | Needs |
| --- | --- | --- |
| `word-paste` | browser | nothing |
| `word-paste/server` | Node, Bun (no DOM needed) | `zod` ^4 |
| `word-paste/react` | browser | `react` >= 18 |

## Usage

### 1. In the browser: clipboard to structure

```ts
import { htmlToContent, contentToFragment } from 'word-paste'

editor.addEventListener('paste', (event) => {
  // Stop the browser from inserting the clipboard HTML itself.
  event.preventDefault()
  const html = event.clipboardData.getData('text/html')

  const content = htmlToContent(html)
  // [{ type: 'paragraph', align: 'justify', runs: [{ text: 'Hello ' }, { text: 'world', bold: true }] },
  //  { type: 'table', columnWidths: [2265, 2265], rows: [[{ paragraphs: [...] , colSpan: 2 }], ...] }]

  // Build DOM from the structure (createElement and text nodes only).
  editor.append(contentToFragment(content, document))
})
```

Reading an editor's current state uses the same parser, so what you read is
always valid structure:

```ts
const content = htmlToContent(editorElement, { keepEmpty: true })
```

### 2. On the server: validate before you store

Never trust the client: your route can be called directly with any JSON.

```ts
import { parseContent } from 'word-paste/server'

app.post('/notes', async (request) => {
  const parsed = parseContent(request.body.content)
  if (!parsed.ok) return reply(400, { code: parsed.code, message: parsed.message })

  await db.notes.insert({
    content: parsed.content, // normalized, safe to store
    text: parsed.text, // plain text, for search and lists
  })
})
```

`parseContent` checks a strict Zod schema (an unknown field such as `html`,
`href` or `font` is **rejected**, not ignored), normalizes the text (control
characters that would corrupt a DOCX/XML file are removed), repairs the table
grid (overlapping spans are cut, short rows are completed), fits column widths
to the page, and rejects text hidden by low contrast (white on white).

Error codes: `invalid`, `too-large`, `invalid-color`, `size-too-small`,
`size-too-large`, `too-many-columns`, `hidden-text`, `empty`, `text-too-long`.
Messages are English by default; pass your own:

```ts
parseContent(raw, { messages: { empty: 'Metin boş bırakılamaz.' } })
```

The schema is exported as `contentSchema` (and `createContentSchema(limits)`)
if you want to embed it in a larger Zod schema.

### 3. A ready-made React editor

```tsx
import { WordPasteEditor } from 'word-paste/react'
import { stripEmptyParagraphs, type PasteContent } from 'word-paste'
import 'word-paste/style.css' // optional

function NoteForm() {
  const [content, setContent] = useState<PasteContent>([])
  return (
    <>
      <WordPasteEditor initialContent={content} onChange={setContent} />
      <button onClick={() => save(stripEmptyParagraphs(content))}>Save</button>
    </>
  )
}
```

It is a `contentEditable` area with a toolbar (bold, italic, underline,
alignment, "join lines" for text copied from a PDF). Paste is intercepted, drop
is disabled, and its state is read from the DOM with `htmlToContent`.

| Prop | |
| --- | --- |
| `initialContent` | first content; later changes do not rebuild the editor |
| `onChange(content)` | after every change, empty paragraphs included |
| `defaultAlign` | alignment of paragraphs that state none (`left`) |
| `options` | limits and page settings, see below |
| `labels` | toolbar and ARIA texts, for translation |
| `toolbar` / `toolbarExtra` | hide the toolbar, or add your own buttons |
| `invalid`, `className`, `style`, `id`, `aria-describedby` | |
| `ref` | `getContent()`, `setContent(content)`, `focus()` |

The editor edits cell text but does not add or remove rows and columns: a
table whose shape must change is pasted again.

## The structure

```ts
type PasteContent = (Paragraph | Table)[]

interface Paragraph {
  type: 'paragraph'
  align?: 'left' | 'center' | 'right' | 'justify'
  indent?: number // twips (1/20 pt)
  runs: Run[]
}

interface Run {
  text: string // '\n' is a line break
  bold?: true
  italic?: true
  underline?: true
  size?: number // half-points; omitted when equal to the default size
  color?: string // 'RRGGBB'; omitted for black
}

interface Table {
  type: 'table'
  columnWidths: number[] // twips, one per grid column
  rows: Cell[][] // as in HTML: a merged cell appears only where it starts
}

interface Cell {
  paragraphs: Paragraph[]
  colSpan?: number
  rowSpan?: number
  shading?: string // 'RRGGBB'
  verticalAlign?: 'top' | 'center' | 'bottom'
  borders?: { top: boolean; right: boolean; bottom: boolean; left: boolean } // omitted = all four
}
```

Units are Word's (half-points and twips), so the structure maps one-to-one
onto DOCX generators such as [`docx`](https://github.com/dolanmiu/docx), and
just as easily onto HTML or PDF.

## Helpers

All from `word-paste`:

| | |
| --- | --- |
| `htmlToContent(source, options?)` | HTML string or element to structure |
| `contentToFragment(content, document, options?)` | structure to DOM |
| `plainTextToContent(text, align?)` | one paragraph per line |
| `contentPlainText(content)` | plain text; table rows as `a \| b` |
| `contentHasText(content)` | is there anything to print |
| `stripEmptyParagraphs(content)` | drop the editor's empty paragraphs before sending |
| `joinWrappedParagraphs(content)` | join hard-wrapped lines (PDF, e-mail); idempotent |
| `contentLimitIssue(content, options?)` | `{ code, message }` if the server would reject it for size |
| `contentParagraphs(content)` | every paragraph, table cells included |
| `walkGrid(rows, visit?)` | visit cells with their grid column; returns the column count |
| `contrastRatio(a, b)`, `parseColor(css)`, `lengthToPt(css)`, `tidyRuns(runs)` | building blocks |

## Options

The same options go to `htmlToContent`, `contentLimitIssue`, `parseContent`
and the editor's `options` prop. Use the same values on both sides.

```ts
const options = {
  pageWidth: 9638, // twips; tables are scaled to fit. Default: A4 with 2 cm margins
  defaultSize: 22, // half-points (11 pt); runs of this size store no `size`
  minContrast: 2.5, // WCAG ratio below which text counts as hidden
  listIndent: 720, // twips added to an HTML list item
  limits: {
    blocks: 300, // top-level paragraphs and tables
    rows: 200,
    columns: 20,
    cellParagraphs: 50,
    runs: 200, // per paragraph
    runText: 20_000, // characters per run
    sizeMin: 14, // 7 pt; smaller sizes are raised to it
    sizeMax: 56, // 28 pt
    indentMax: 5760, // 4 inches
    json: 300_000, // length of the content as JSON
    text: 20_000, // length of the derived plain text
  },
}
```

`htmlToContent` also takes `defaultAlign`, `keepEmpty` and `domParser` (pass a
jsdom or linkedom parser to convert HTML outside a browser).

## Security model

1. **The clipboard HTML never touches your page.** A string is parsed with
   `DOMParser` into a separate document, where scripts do not run and
   resources are not fetched, and only text and a fixed set of formatting
   values are read out of it.
2. **The editor is built from data.** `contentToFragment` uses only
   `createElement`, text nodes and style strings assembled from validated
   numbers and hex colors. It emits `<p>`, `<span>`, `<br>`, `<table>`,
   `<tbody>`, `<tr>`, `<td>` with `style`, `colspan`, `rowspan` and nothing
   else. Text such as `<img onerror=…>` stays text.
3. **The server validates again.** The schema is strict, colors must be six
   hex digits, sizes and counts are bounded.
4. **Hidden text is refused.** Text whose color is nearly its background
   (white on white, a tiny font) is made visible in the browser and rejected
   on the server, so a document cannot carry text its approver never saw.

Do not render stored content with `innerHTML`; use `contentToFragment` or map
the structure to your own components.

## Development

```sh
bun install
bun run test       # vitest + jsdom
bun run typecheck
bun run build      # tsc to dist/ (committed, so GitHub installs need no build)
bun run demo       # http://127.0.0.1:4173/
```

## Origin

Extracted from a document management system used by a university graduate
institute, where board decisions pasted from Word had to be printed exactly as
written.

## License

[MIT](LICENSE) © Abdullah Han, Arif Can Güneş, Metehan Şenyer

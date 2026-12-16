import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type ClipboardEvent,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  contentHasText,
  joinWrappedParagraphs,
  plainTextToContent,
} from '../core/ops.js'
import type { PasteOptionsInput } from '../core/options.js'
import { htmlToContent } from '../core/parse.js'
import { contentToFragment } from '../core/render.js'
import type { Align, Block, PasteContent } from '../core/types.js'
import {
  caretToEnd,
  command,
  ensureTrailingParagraph,
  insertBlocks,
} from './insert.js'

export interface WordPasteEditorLabels {
  /** Accessible name of the editable area. */
  editor: string
  toolbar: string
  bold: string
  italic: string
  underline: string
  alignLeft: string
  alignCenter: string
  alignRight: string
  alignJustify: string
  joinLines: string
  joinLinesHint: string
}

export const DEFAULT_LABELS: WordPasteEditorLabels = {
  editor: 'Text',
  toolbar: 'Text formatting',
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  alignLeft: 'Align left',
  alignCenter: 'Center',
  alignRight: 'Align right',
  alignJustify: 'Justify',
  joinLines: 'Join lines',
  joinLinesHint:
    'Joins text from a PDF or an e-mail whose every line became a paragraph',
}

export interface WordPasteEditorHandle {
  /** The current content, empty paragraphs included. */
  getContent(): PasteContent
  /** Replaces the content and reports it through `onChange`. */
  setContent(content: PasteContent): void
  focus(): void
}

export interface WordPasteEditorProps {
  id?: string
  /** The first content. A later change does not rebuild the editor. */
  initialContent?: PasteContent
  /**
   * The current content after every change, empty paragraphs included. Pass
   * it through `stripEmptyParagraphs` before sending it to a server.
   */
  onChange?: (content: PasteContent) => void
  /** Alignment of paragraphs that state none. Default `left`. */
  defaultAlign?: Align
  /** Parser limits and page settings. */
  options?: PasteOptionsInput
  labels?: Partial<WordPasteEditorLabels>
  /** `false` hides the toolbar. */
  toolbar?: boolean
  /** Extra toolbar content, placed at the end. */
  toolbarExtra?: ReactNode
  invalid?: boolean
  className?: string
  style?: CSSProperties
  'aria-describedby'?: string
}

const hasRuns = (block: Block) =>
  block.type === 'table' || block.runs.length > 0

const LINES: Record<string, [number, number][]> = {
  justifyLeft: [
    [3, 21],
    [3, 15],
    [3, 21],
    [3, 15],
  ],
  justifyCenter: [
    [3, 21],
    [6, 18],
    [3, 21],
    [6, 18],
  ],
  justifyRight: [
    [3, 21],
    [9, 21],
    [3, 21],
    [9, 21],
  ],
  justifyFull: [
    [3, 21],
    [3, 21],
    [3, 21],
    [3, 21],
  ],
}

/** Four lines whose ends show the alignment. */
function AlignIcon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {LINES[name].map(([from, to], index) => (
        <line key={index} x1={from} x2={to} y1={5 + index * 5} y2={5 + index * 5} />
      ))}
    </svg>
  )
}

const TOOLS = [
  { name: 'bold', label: 'bold', glyph: 'B' },
  { name: 'italic', label: 'italic', glyph: 'I' },
  { name: 'underline', label: 'underline', glyph: 'U' },
  { name: 'justifyLeft', label: 'alignLeft' },
  { name: 'justifyCenter', label: 'alignCenter' },
  { name: 'justifyRight', label: 'alignRight' },
  { name: 'justifyFull', label: 'alignJustify' },
] as const

/**
 * A small rich-text editor that accepts content pasted from Word and Excel
 * with its formatting: bold, italic, underline, size, color, alignment,
 * indent, lists and tables with merged cells.
 *
 * The pasted HTML is never inserted into the page: `htmlToContent` reduces it
 * to `PasteContent` and the editor's DOM is built from that structure. The
 * editor's state is its DOM; on every change it is read back with the same
 * parser and reported through `onChange`. Rows and columns cannot be added to
 * a table: cell text is edited, and a table whose shape must change is pasted
 * again.
 */
export const WordPasteEditor = forwardRef<
  WordPasteEditorHandle,
  WordPasteEditorProps
>(function WordPasteEditor(
  {
    id,
    initialContent,
    onChange,
    defaultAlign = 'left',
    options,
    labels,
    toolbar = true,
    toolbarExtra,
    invalid,
    className,
    style,
    'aria-describedby': describedBy,
  },
  ref,
) {
  const root = useRef<HTMLDivElement>(null)
  const initial = useRef(initialContent)
  const text = { ...DEFAULT_LABELS, ...labels }

  const empty = (): PasteContent => [
    { type: 'paragraph', align: defaultAlign, runs: [] },
  ]

  const build = (content: PasteContent) => {
    const element = root.current
    if (!element) return
    element.replaceChildren(
      contentToFragment(content.length > 0 ? content : empty(), document, {
        defaultAlign,
      }),
    )
    ensureTrailingParagraph(element, defaultAlign)
  }

  useEffect(() => {
    build(initial.current ?? [])
    // New paragraphs should be `<p>`, not `<div>`.
    command('defaultParagraphSeparator', 'p')
    // The editor is built once; later prop changes do not rebuild it.
  }, [])

  const read = (): PasteContent =>
    root.current
      ? htmlToContent(root.current, { ...options, defaultAlign, keepEmpty: true })
      : []
  const emit = () => onChange?.(read())

  const write = (content: PasteContent) => {
    const element = root.current
    if (!element) return
    build(content)
    // The old selection points at removed nodes; the caret goes to the end.
    caretToEnd(element.lastElementChild ?? element)
    emit()
  }

  useImperativeHandle(ref, () => ({
    getContent: read,
    setContent: write,
    focus: () => root.current?.focus(),
  }))

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    // The browser's own paste would insert foreign HTML into the page.
    event.preventDefault()
    const element = root.current
    if (!element) return
    const html = event.clipboardData.getData('text/html')
    const plain = event.clipboardData.getData('text/plain')
    let pasted = html ? htmlToContent(html, { ...options, defaultAlign }) : []
    if (!contentHasText(pasted))
      pasted = plainTextToContent(plain, defaultAlign).filter(
        (block, index, all) =>
          // Leading and trailing empty lines of plain text are dropped.
          hasRuns(block) ||
          (all.slice(0, index).some(hasRuns) &&
            all.slice(index + 1).some(hasRuns)),
      )
    if (pasted.length === 0) return
    insertBlocks(element, pasted, !contentHasText(read()), defaultAlign)
    emit()
  }

  const run = (name: string) => {
    root.current?.focus()
    command(name)
    emit()
  }

  return (
    <div
      className={['wp-editor', className].filter(Boolean).join(' ')}
      data-invalid={invalid || undefined}
      style={style}
    >
      {toolbar && (
        <div role="toolbar" aria-label={text.toolbar} className="wp-toolbar">
          {TOOLS.map((tool) => (
            <button
              key={tool.name}
              type="button"
              className="wp-button"
              data-command={tool.name}
              aria-label={text[tool.label]}
              title={text[tool.label]}
              // The button must not take focus: the selection stays in the editor.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => run(tool.name)}
            >
              {'glyph' in tool ? (
                <span aria-hidden="true">{tool.glyph}</span>
              ) : (
                <AlignIcon name={tool.name} />
              )}
            </button>
          ))}
          <span className="wp-toolbar-end">
            <button
              type="button"
              className="wp-button wp-button-text"
              data-command="joinLines"
              title={text.joinLinesHint}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => write(joinWrappedParagraphs(read()))}
            >
              {text.joinLines}
            </button>
            {toolbarExtra}
          </span>
        </div>
      )}
      <div
        id={id}
        ref={root}
        role="textbox"
        aria-multiline="true"
        aria-label={text.editor}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        onInput={emit}
        onPaste={handlePaste}
        // Dropped content would be inserted without going through the parser.
        onDrop={(event) => event.preventDefault()}
        className="wp-content"
      />
    </div>
  )
})

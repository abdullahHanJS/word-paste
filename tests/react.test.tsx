import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  contentPlainText,
  stripEmptyParagraphs,
  type PasteContent,
  type Table,
} from '../src/core/index.js'
import {
  WordPasteEditor,
  type WordPasteEditorHandle,
} from '../src/react/index.js'
import { HOSTILE_HTML, WORD_TABLE } from './fixtures/wordClipboard.js'

afterEach(cleanup)

const clipboard = (data: Record<string, string>) => ({
  clipboardData: { getData: (type: string) => data[type] ?? '' },
})

const lastContent = (onChange: ReturnType<typeof vi.fn>) =>
  stripEmptyParagraphs(onChange.mock.calls.at(-1)?.[0] as PasteContent)

describe('WordPasteEditor', () => {
  it('pastes Word HTML as structure: formatting and the table survive', () => {
    const onChange = vi.fn()
    render(<WordPasteEditor onChange={onChange} />)
    const editor = screen.getByRole('textbox')

    fireEvent.paste(editor, clipboard({ 'text/html': WORD_TABLE }))

    const content = lastContent(onChange)
    expect(content.map((block) => block.type)).toEqual(['paragraph', 'table'])
    const table = content[1] as Table
    expect(table.rows[0][0]).toMatchObject({ colSpan: 2, shading: 'D9D9D9' })
    expect(table.rows[0][1].rowSpan).toBe(2)
    // The editor shows it as a real table with the merged cells.
    expect(editor.querySelector('td[colspan="2"]')?.textContent).toBe('Öğrenci')
    expect(editor.querySelector('td[rowspan="2"]')?.textContent).toBe('Sonuç')
    // A paragraph is added after a trailing table so the caret can go below it.
    expect(editor.lastElementChild?.tagName).toBe('P')
  })

  it('never puts clipboard HTML into the page', () => {
    const onChange = vi.fn()
    render(<WordPasteEditor onChange={onChange} />)
    const editor = screen.getByRole('textbox')

    fireEvent.paste(editor, clipboard({ 'text/html': HOSTILE_HTML }))

    expect(editor.querySelector('script,img,iframe,a')).toBeNull()
    expect(editor.innerHTML).not.toMatch(/onerror|onclick|javascript|http/i)
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined()
    expect(contentPlainText(lastContent(onChange))).toContain('bağlantı metni')
  })

  it('falls back to plain text and drops its leading and trailing empty lines', () => {
    const onChange = vi.fn()
    render(<WordPasteEditor onChange={onChange} defaultAlign="justify" />)

    fireEvent.paste(
      screen.getByRole('textbox'),
      clipboard({ 'text/plain': '\n\none\n\ntwo\n' }),
    )

    expect(onChange.mock.calls.at(-1)?.[0]).toEqual([
      { type: 'paragraph', align: 'justify', runs: [{ text: 'one' }] },
      { type: 'paragraph', align: 'justify', runs: [] },
      { type: 'paragraph', align: 'justify', runs: [{ text: 'two' }] },
    ])
  })

  it('shows the initial content and joins wrapped lines from the toolbar', () => {
    const onChange = vi.fn()
    const initial: PasteContent = [
      { type: 'paragraph', align: 'left', runs: [{ text: 'a', bold: true }] },
      { type: 'paragraph', align: 'left', runs: [{ text: 'b' }] },
    ]
    render(<WordPasteEditor initialContent={initial} onChange={onChange} />)
    expect(screen.getByRole('textbox').querySelectorAll('p')).toHaveLength(2)

    fireEvent.click(screen.getByText('Join lines'))

    expect(onChange.mock.calls.at(-1)?.[0]).toEqual([
      {
        type: 'paragraph',
        align: 'left',
        runs: [{ text: 'a', bold: true }, { text: ' b' }],
      },
    ])
  })

  it('exposes getContent and setContent; labels can be translated', () => {
    const ref = createRef<WordPasteEditorHandle>()
    const onChange = vi.fn()
    render(
      <WordPasteEditor
        ref={ref}
        onChange={onChange}
        labels={{ bold: 'Kalın', editor: 'Metin' }}
      />,
    )
    expect(screen.getByRole('button', { name: 'Kalın' })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Metin' })).toBeTruthy()

    const content: PasteContent = [
      { type: 'paragraph', align: 'center', runs: [{ text: 'x', size: 28 }] },
    ]
    ref.current?.setContent(content)
    expect(ref.current?.getContent()).toEqual(content)
    expect(onChange).toHaveBeenLastCalledWith(content)
  })

  it('hides the toolbar with toolbar={false}', () => {
    render(<WordPasteEditor toolbar={false} />)
    expect(screen.queryByRole('toolbar')).toBeNull()
  })
})

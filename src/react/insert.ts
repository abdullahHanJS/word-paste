import { contentToFragment } from '../core/render.js'
import type { Align, PasteContent } from '../core/types.js'

/** A browser editing command; `false` where unsupported (test environments). */
export function command(name: string, value?: string): boolean {
  try {
    return typeof document.execCommand === 'function'
      ? document.execCommand(name, false, value)
      : false
  } catch {
    return false
  }
}

/** The selection's range when it lies inside the editor. */
export function selectionIn(root: HTMLElement): Range | null {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  return root.contains(range.commonAncestorContainer) ? range : null
}

/** The ancestor of `node` that is a direct child of `root`. */
function topLevelBlock(root: HTMLElement, node: Node): ChildNode | null {
  let current: Node | null = node
  while (current && current.parentNode !== root) current = current.parentNode
  return current as ChildNode | null
}

/** Puts the caret at the end of the node's contents. */
export function caretToEnd(node: Node) {
  const caret = document.createRange()
  caret.selectNodeContents(node)
  caret.collapse(false)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(caret)
}

/**
 * When the editor ends with a table, appends an empty paragraph after it;
 * otherwise the caret cannot be placed below the table. Returns the paragraph
 * it added.
 */
export function ensureTrailingParagraph(
  root: HTMLElement,
  align: Align,
): HTMLElement | null {
  if (root.lastElementChild?.tagName !== 'TABLE') return null
  root.append(
    contentToFragment([{ type: 'paragraph', align, runs: [] }], document),
  )
  return root.lastElementChild as HTMLElement
}

/**
 * Inserts pasted blocks at the caret. Inside a table cell they go into the
 * cell; elsewhere the paragraph under the caret is split and the blocks are
 * added at the top level. In an empty editor they replace the content.
 */
export function insertBlocks(
  root: HTMLElement,
  content: PasteContent,
  empty: boolean,
  align: Align,
) {
  const fragment = contentToFragment(content, document, { defaultAlign: align })
  const last = fragment.lastChild
  const range = selectionIn(root)
  if (empty || !range) {
    if (empty) root.replaceChildren(fragment)
    else root.append(fragment)
  } else {
    range.deleteContents()
    const container =
      range.startContainer.nodeType === 1
        ? (range.startContainer as Element)
        : range.startContainer.parentElement
    const cell = container?.closest('td,th')
    if (cell && root.contains(cell)) range.insertNode(fragment)
    else {
      const block = topLevelBlock(root, range.startContainer)
      if (!block) range.insertNode(fragment)
      else if (block.nodeType !== 1) block.after(fragment)
      else {
        // The part of the paragraph after the caret moves to a new paragraph.
        const tail = document.createRange()
        tail.setStart(range.startContainer, range.startOffset)
        tail.setEndAfter(block.lastChild ?? block)
        const rest = tail.extractContents()
        const element = block as HTMLElement
        const after = element.cloneNode(false) as HTMLElement
        after.append(rest)
        element.after(fragment)
        if ((after.textContent ?? '').trim() !== '' && last)
          (last as ChildNode).after(after)
        if ((element.textContent ?? '').trim() === '') element.remove()
      }
    }
  }
  const tail = ensureTrailingParagraph(root, align)
  if (tail && last === tail.previousSibling) caretToEnd(tail)
  else if (last && last.isConnected) caretToEnd(last)
}

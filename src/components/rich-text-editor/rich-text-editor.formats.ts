// The formats of the selection, and the change of a format. The toolbar, the menu at the selection, and the keyboard use
// the same functions.
import { $createCodeNode, $isCodeNode, type CodeNode } from '@lexical/code'
import { $insertList, $isListItemNode, $isListNode, $removeList, type ListItemNode } from '@lexical/list'
import { $createQuoteNode, $isQuoteNode } from '@lexical/rich-text'
import { $setBlocksType } from '@lexical/selection'
import { $createLineBreakNode, $createParagraphNode, $getRoot, $getSelection, $isElementNode, $isLineBreakNode, $isRangeSelection, $isTextNode, $setTextFormat, type ElementNode, type LexicalNode, type RangeSelection, type TextNode } from 'lexical'
import type { ProseMark } from '../prose'
import { $itemOf, FORMAT_OF, listTypeOf } from './rich-text-editor.nodes'
import { BLOCKS, isMark, MARKS, type RichTextEditorBlock, type RichTextEditorFormat } from './rich-text-editor.types'

export interface FormatState {
  /** The formats that the full selection has. */
  on: readonly RichTextEditorFormat[]
  /** The formats that are not available at the selection (rich-text-editor/not-available). */
  blocked: readonly RichTextEditorFormat[]
}

export const NO_FORMATS: FormatState = { on: [], blocked: [] }

/** The text nodes with a selected character. */
function $selectedTexts(selection: RangeSelection): TextNode[] {
  const nodes = selection.getNodes().filter($isTextNode)
  const [start, end] = selection.isBackward() ? [selection.focus, selection.anchor] : [selection.anchor, selection.focus]
  return nodes.filter((node) => {
    const key = node.getKey()
    const from = start.type === 'text' && start.key === key ? start.offset : 0
    const to = end.type === 'text' && end.key === key ? end.offset : node.getTextContentSize()
    return to > from
  })
}

/** The block around a node: an item of a list, or a block of the text. */
function $blockOf(node: LexicalNode): ElementNode | null {
  const item = $itemOf(node)
  if (item) return item
  const top = node.getTopLevelElement()
  return $isElementNode(top) ? top : null
}

function $selectedBlocks(selection: RangeSelection): ElementNode[] {
  const blocks = new Map<string, ElementNode>()
  const nodes = selection.isCollapsed() ? [selection.anchor.getNode()] : [selection.anchor.getNode(), ...selection.getNodes(), selection.focus.getNode()]
  for (const node of nodes) {
    // A list, and an item that has only a list, are not a block of the selection: their items are.
    if ($isElementNode(node) && ($isListNode(node) || node.getChildren().some($isListNode))) continue
    const block = $blockOf(node)
    if (block && !$isListNode(block)) blocks.set(block.getKey(), block)
  }
  return [...blocks.values()]
}

/** The items of a list in the selection. */
export function $selectedItems(): ListItemNode[] {
  const selection = $getSelection()
  return $isRangeSelection(selection) ? $selectedBlocks(selection).filter($isListItemNode) : []
}

function $formatOfBlock(block: ElementNode): RichTextEditorBlock | null {
  if ($isQuoteNode(block)) return 'quote'
  if ($isCodeNode(block)) return 'codeBlock'
  const parent = block.getParent()
  return $isListNode(parent) ? listTypeOf(parent) : null
}

const NOT_WITH_CODE: readonly RichTextEditorFormat[] = MARKS.filter((mark) => mark !== 'code')

/** rich-text-editor/toolbar-state: the formats of the selection. */
export function $formats(): FormatState {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return NO_FORMATS
  const blocks = $selectedBlocks(selection).map($formatOfBlock)
  const block = BLOCKS.filter((format) => blocks.length > 0 && blocks.every((own) => own === format))
  // rich-text-editor/code-block: in a code block, the text formats are not available.
  if (block.includes('codeBlock')) return { on: block, blocked: MARKS }
  const texts = $selectedTexts(selection).filter((node) => !$isCodeNode(node.getParent()))
  const has = (mark: ProseMark): boolean => {
    if (texts.length === 0) return selection.hasFormat(FORMAT_OF[mark])
    // Inline code takes no other format. Thus it does not count for the three others.
    const own = mark === 'code' ? texts : texts.filter((node) => !node.hasFormat('code'))
    return own.length > 0 && own.every((node) => node.hasFormat(FORMAT_OF[mark]))
  }
  const marks = MARKS.filter(has)
  return { on: [...marks, ...block], blocked: marks.includes('code') ? NOT_WITH_CODE : [] }
}

function $setMark(selection: RangeSelection, mark: ProseMark, on: boolean): void {
  // rich-text-editor/inline-code: inline code removes the other text formats.
  $setTextFormat(selection, mark === 'code' && on ? { code: true, bold: false, italic: false, strikethrough: false } : { [FORMAT_OF[mark]]: on })
}

/** The code blocks of the selection that touch each other become one block, with a line for each one. */
function $joinCode(): void {
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return
  const blocks = $selectedBlocks(selection).filter($isCodeNode)
  for (const block of blocks.reverse()) {
    const before = block.getPreviousSibling()
    if (!$isCodeNode(before) || !blocks.some((other) => other.is(before))) continue
    before.append($createLineBreakNode(), ...block.getChildren())
    block.remove()
  }
}

/** Each line of a code block becomes a paragraph. */
function $splitCode(code: CodeNode): void {
  let paragraph = $createParagraphNode()
  code.insertBefore(paragraph)
  for (const node of code.getChildren()) {
    if ($isLineBreakNode(node)) {
      const next = $createParagraphNode()
      paragraph.insertAfter(next)
      paragraph = next
    } else paragraph.append(node)
  }
  code.remove()
}

function $setBlock(selection: RangeSelection, format: RichTextEditorBlock, on: boolean): void {
  const blocks = $selectedBlocks(selection)
  const inList = blocks.some((block) => $isListNode(block.getParent()))
  if (format === 'bullets' || format === 'numbers') {
    if (!on) return $removeList()
    for (const block of blocks) if ($isCodeNode(block)) $splitCode(block)
    return $insertList(format === 'numbers' ? 'number' : 'bullet')
  }
  if (inList) $removeList()
  $setBlocksType<ElementNode>($getSelection(), () => (!on ? $createParagraphNode() : format === 'quote' ? $createQuoteNode() : $createCodeNode()))
  // Lexical makes a new selection for the new blocks.
  if (on && format === 'codeBlock') $joinCode()
}

/**
 * Sets the format of the selection, or removes it if the full selection has it. With no selection, the end of the text gets
 * it. The result is the new state of the format, or null if the format is not available.
 */
export function $toggleFormat(format: RichTextEditorFormat): boolean | null {
  if (!$isRangeSelection($getSelection())) $getRoot().selectEnd()
  const selection = $getSelection()
  if (!$isRangeSelection(selection)) return null
  const { on, blocked } = $formats()
  if (blocked.includes(format)) return null
  const next = !on.includes(format)
  if (isMark(format)) $setMark(selection, format, next)
  else $setBlock(selection, format, next)
  return next
}

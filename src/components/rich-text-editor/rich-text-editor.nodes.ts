// The change between the text of Lexical and the model of prose. The model can hold only the eight formats. Thus each
// text that goes in and each text that comes out has only these formats (rich-text-editor/allowlist).
import { $createCodeNode, $isCodeNode, CodeNode } from '@lexical/code'
import { $createListItemNode, $createListNode, $isListItemNode, $isListNode, ListItemNode, ListNode, type ListType } from '@lexical/list'
import { $createQuoteNode, $isQuoteNode, QuoteNode } from '@lexical/rich-text'
import { $createLineBreakNode, $createParagraphNode, $createTextNode, $getRoot, $isElementNode, $isLineBreakNode, $isTextNode, type ElementNode, type LexicalNode, type TextFormatType } from 'lexical'
import type { ProseBlock, ProseItem, ProseList, ProseListType, ProseMark, ProseRun, ProseSublist } from '../prose'

/** The nodes of the editor. Lexical adds the paragraph, the text, and the line break. */
export const NODES = [QuoteNode, ListNode, ListItemNode, CodeNode]

/** The names of the text formats in Lexical. */
export const FORMAT_OF: Record<ProseMark, TextFormatType> = { bold: 'bold', italic: 'italic', strike: 'strikethrough', code: 'code' }
const MARK_NAMES = Object.keys(FORMAT_OF) as ProseMark[]

const LIST_OF: Record<ProseListType, ListType> = { bullets: 'bullet', numbers: 'number' }
export const listTypeOf = (list: ListNode): ProseListType => (list.getListType() === 'number' ? 'numbers' : 'bullets')

/** The nodes of a line of text. The character \n becomes a line break. */
export function $inlineNodes(runs: readonly ProseRun[]): LexicalNode[] {
  return runs.flatMap(({ text, marks }) =>
    text.split('\n').flatMap((part, i) => {
      const nodes: LexicalNode[] = i > 0 ? [$createLineBreakNode()] : []
      if (part) {
        const node = $createTextNode(part)
        for (const mark of marks) node.toggleFormat(FORMAT_OF[mark])
        nodes.push(node)
      }
      return nodes
    }),
  )
}

function $listNode(list: ProseList | ProseSublist): ListNode {
  const node = $createListNode(LIST_OF[list.type], list.type === 'numbers' ? (list.start ?? 1) : 1)
  for (const item of list.items as readonly ProseItem[]) {
    node.append($createListItemNode().append(...$inlineNodes(item.runs)))
    // Lexical puts a list of the second level in an item of its own.
    if (item.list) node.append($createListItemNode().append($listNode(item.list)))
  }
  return node
}

/** The nodes of the blocks of a text. */
export function $blockNodes(blocks: readonly ProseBlock[]): ElementNode[] {
  return blocks.map((block) => {
    switch (block.type) {
      case 'paragraph':
        return $createParagraphNode().append(...$inlineNodes(block.runs))
      case 'quote':
        return $createQuoteNode().append(...$inlineNodes(block.runs))
      case 'code':
        return $createCodeNode().append(...$inlineNodes([{ text: block.text, marks: [] }]))
      default:
        return $listNode(block)
    }
  })
}

const $marksOf = (node: LexicalNode): ProseMark[] => ($isTextNode(node) ? MARK_NAMES.filter((mark) => node.hasFormat(FORMAT_OF[mark])) : [])

/** The runs of an element, with no text of a list in it. */
function $runsOf(element: ElementNode): ProseRun[] {
  return element.getChildren().flatMap((node): ProseRun[] => {
    if ($isLineBreakNode(node)) return [{ text: '\n', marks: [] }]
    if ($isListNode(node)) return []
    if ($isElementNode(node)) return $runsOf(node)
    return [{ text: node.getTextContent(), marks: $marksOf(node) }]
  })
}

/** The items of a list. An item that has only a list gives this list to the item before it. */
function $itemsOf(list: ListNode, level: number): ProseItem[] {
  const items: ProseItem[] = []
  for (const child of list.getChildren()) {
    if (!$isElementNode(child)) continue
    const lists = child.getChildren().filter($isListNode)
    if (lists.length === 0 || child.getChildrenSize() > lists.length) items.push({ runs: $runsOf(child) })
    for (const inner of lists) {
      const own = $itemsOf(inner, level + 1)
      const last = items.at(-1)
      if (level > 1 || !last) items.push(...own)
      else items[items.length - 1] = { runs: last.runs, list: last.list ? { ...last.list, items: [...last.list.items, ...own] } : $sublist(inner, own) }
    }
  }
  return items
}

const $sublist = (list: ListNode, items: ProseItem[]): ProseSublist => ({ type: listTypeOf(list), start: list.getStart(), items })

/** The blocks of the text in the editor. */
export function $readBlocks(): ProseBlock[] {
  return $getRoot()
    .getChildren()
    .filter($isElementNode)
    .map((node): ProseBlock => {
      if ($isListNode(node)) return { type: listTypeOf(node), start: node.getStart(), items: $itemsOf(node, 1) }
      if ($isCodeNode(node)) return { type: 'code', text: node.getTextContent() }
      return { type: $isQuoteNode(node) ? 'quote' : 'paragraph', runs: $runsOf(node) }
    })
}

/** The item of a list that contains the node. */
export function $itemOf(node: LexicalNode | null): ListItemNode | null {
  let current = node
  while (current && !$isListItemNode(current)) current = current.getParent()
  return $isListItemNode(current) ? current : null
}

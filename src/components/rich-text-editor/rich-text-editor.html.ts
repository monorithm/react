// The text of the clipboard as blocks of the model (rich-text-editor/paste). The browser reads the HTML in a document that
// is not on the page: it runs no script and loads no image (rich-text-editor/no-image). The reader makes new blocks from the
// text, thus no element and no attribute of the clipboard goes into the editor.
import type { ProseBlock, ProseItem, ProseList, ProseListType, ProseMark, ProseRun, ProseSublist } from '../prose'
import { cleanBlocks } from '../prose/prose.read'

interface Context {
  marks: readonly ProseMark[]
  /** The spaces and the line breaks of the text stay. */
  pre: boolean
  /** In a cell of a table, a block does not make a new paragraph. */
  cell: boolean
}

const TAGS: Record<string, ProseMark> = { b: 'bold', strong: 'bold', i: 'italic', em: 'italic', cite: 'italic', s: 'strike', strike: 'strike', del: 'strike', code: 'code', kbd: 'code', samp: 'code', tt: 'code' }
/** The elements with no text for the reader. */
const NO_TEXT = new Set('audio button canvas embed head iframe img input link math meta noscript object option picture script select style svg template textarea title video'.split(' '))
const BLOCK_TAGS = new Set('address article aside caption center dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr legend li main nav p section summary table tr'.split(' '))

const isText = (node: Node): node is Text => node.nodeType === 3
const isElement = (node: Node): node is HTMLElement => node.nodeType === 1
const tagOf = (element: Element): string => element.tagName.toLowerCase()
const isList = (element: Element): boolean => /^[uo]l$/.test(tagOf(element))
const isPre = (element: HTMLElement): boolean => /^(?:pre|break-spaces)/.test(element.style.whiteSpace)

/**
 * The marks of an element: from its name, and from its style. A style can also remove a mark. Two styles tell nothing about a
 * mark. Safari copies a style with the name of a variable, which has no value here. And in a script with no italic form, an
 * emphasis and a part in that language are upright (text/emphasis): the rule in tokens.css that makes them upright also sets
 * --mono-lang-upright. An upright emphasis of a page with other styles is not an emphasis for its reader.
 */
function marksOf(element: HTMLElement, marks: readonly ProseMark[]): readonly ProseMark[] {
  const own = new Set(marks)
  const set = (mark: ProseMark, on: boolean) => void (on ? own.add(mark) : own.delete(mark))
  const byTag = TAGS[tagOf(element)]
  if (byTag) own.add(byTag)
  const { fontWeight, fontStyle, textDecoration, textDecorationLine } = element.style
  if (fontWeight && !fontWeight.startsWith('var(')) set('bold', /^bold/.test(fontWeight) || Number(fontWeight) >= 600)
  if (/^(?:italic|oblique)/.test(fontStyle)) own.add('italic')
  else if (fontStyle && !fontStyle.startsWith('var(') && !element.style.getPropertyValue('--mono-lang-upright')) own.delete('italic')
  if (/line-through/.test(`${textDecoration} ${textDecorationLine}`)) own.add('strike')
  return own.has('code') ? ['code'] : [...own]
}

/** The text of a code block: each line break and each block in it is a new line. */
function codeOf(element: Element): string {
  let text = ''
  // Between two blocks: the next text starts a new line.
  let isBetween = false
  const add = (value: string): void => {
    if (value) text += isBetween ? `\n${value}` : value
    if (value) isBetween = false
  }
  const walk = (node: Node): void => {
    if (isText(node)) return add(node.data)
    if (!isElement(node)) return
    const tag = tagOf(node)
    if (tag === 'br') return add('\n')
    if (NO_TEXT.has(tag)) return
    const edge = (): void => {
      if (BLOCK_TAGS.has(tag) && text !== '' && !text.endsWith('\n')) isBetween = true
    }
    edge()
    node.childNodes.forEach(walk)
    edge()
  }
  element.childNodes.forEach(walk)
  return text.replace(/\n$/, '')
}

/** One line of text from blocks: each block starts a new line. */
const linesOfBlocks = (blocks: readonly ProseBlock[]): ProseRun[] =>
  blocks.flatMap((block, i): ProseRun[] => {
    const runs = block.type === 'code' ? [{ text: block.text, marks: [] }] : 'runs' in block ? block.runs : []
    return i > 0 && runs.length > 0 ? [{ text: '\n', marks: [] }, ...runs] : [...runs]
  })

const isListBlock = (block: ProseBlock): block is ProseList => block.type === 'bullets' || block.type === 'numbers'

/** Gives a list to the last item as its second level. The deeper levels go into the second level (rich-text-editor/list-levels). */
function addList(items: ProseItem[], list: ProseList): void {
  const last = items.at(-1)
  if (!last) return void items.push(...list.items)
  const own = list.items.flatMap((item) => [{ runs: item.runs }, ...(item.list?.items ?? [])])
  const second: ProseSublist = last.list ? { ...last.list, items: [...last.list.items, ...own] } : { type: list.type, start: list.start, items: own }
  items[items.length - 1] = { runs: last.runs, list: second }
}

function listOf(element: HTMLElement, context: Context): ProseList {
  const items: ProseItem[] = []
  for (const child of element.children) {
    if (!isElement(child)) continue
    // Some apps put the second level directly in the list, and not in an item.
    const blocks = isList(child) ? [listOf(child, context)] : blocksOf(child.childNodes, { ...context, marks: marksOf(child, context.marks) })
    const text = linesOfBlocks(blocks.filter((block) => !isListBlock(block)))
    if (text.length > 0) items.push({ runs: text })
    for (const list of blocks) if (isListBlock(list)) addList(items, list)
  }
  return tagOf(element) === 'ol' ? { type: 'numbers', start: Number(element.getAttribute('start')) || 1, items } : { type: 'bullets', items }
}

/** An item of a list from Word: a paragraph with the level of the list in its style. */
const WORD_ITEM = /mso-list:\s*l\d+\s+level(\d)/i
const WORD_SIGN = /mso-list:\s*ignore/i

function addWordItem(blocks: ProseBlock[], element: HTMLElement, runs: readonly ProseRun[], joins: boolean): void {
  const level = Number(WORD_ITEM.exec(element.getAttribute('style') ?? '')?.[1] ?? 1)
  const sign = [...element.querySelectorAll('span')].find((span) => WORD_SIGN.test(span.getAttribute('style') ?? ''))?.textContent ?? ''
  const type: ProseListType = /^\s*[\da-z]+[.)]/i.test(sign) ? 'numbers' : 'bullets'
  const before = blocks.at(-1)
  const list: ProseList = { type, items: [{ runs }] }
  if (!joins || !before || !isListBlock(before) || (level === 1 && before.type !== type)) blocks.push(list)
  else {
    const items = [...before.items]
    if (level > 1) addList(items, list)
    else items.push({ runs })
    blocks[blocks.length - 1] = { ...before, items }
  }
}

function blocksOf(nodes: NodeListOf<ChildNode>, context: Context): ProseBlock[] {
  const blocks: ProseBlock[] = []
  let runs: ProseRun[] = []
  let afterWordItem = false
  /** The end of a paragraph. */
  const close = (): void => {
    if (runs.some((run) => run.text.trim())) {
      blocks.push({ type: 'paragraph', runs })
      afterWordItem = false
    }
    runs = []
  }
  const add = (text: string, { marks, pre }: Context): void => {
    if (pre) return void runs.push({ text, marks })
    const value = text.replace(/[ \t\r\n\f]+/g, ' ')
    // Two texts with a space between them have one space, also when the two have it.
    runs.push({ text: /(?:^|[ \n])$/.test(runs.at(-1)?.text ?? '') ? value.replace(/^ /, '') : value, marks })
  }
  const walk = (node: Node, around: Context): void => {
    if (isText(node)) return add(node.data, around)
    if (!isElement(node)) return
    const tag = tagOf(node)
    const style = node.getAttribute('style') ?? ''
    if (NO_TEXT.has(tag) || node.style.display === 'none' || WORD_SIGN.test(style)) return
    if (tag === 'br') return void runs.push({ text: around.cell ? ' ' : '\n', marks: [] })
    const own: Context = { marks: marksOf(node, around.marks), pre: node.style.whiteSpace ? isPre(node) : around.pre, cell: around.cell || tag === 'td' || tag === 'th' }
    const isBlock = BLOCK_TAGS.has(tag)
    if (!around.cell) {
      if (tag === 'pre' || (isBlock && isPre(node) && /mono|courier|menlo|consolas/i.test(node.style.fontFamily))) {
        close()
        const text = codeOf(node)
        // One line from a code editor is a text.
        blocks.push(tag === 'pre' || text.includes('\n') ? { type: 'code', text } : { type: 'paragraph', runs: [{ text, marks: [] }] })
        return
      }
      if (isList(node)) {
        close()
        blocks.push(listOf(node, own))
        return
      }
      if (tag === 'blockquote') {
        close()
        blocks.push(...blocksOf(node.childNodes, own).map((block): ProseBlock => (block.type === 'paragraph' ? { type: 'quote', runs: block.runs } : block)))
        return
      }
      if (WORD_ITEM.test(style)) {
        close()
        addWordItem(blocks, node, linesOfBlocks(blocksOf(node.childNodes, own)), afterWordItem)
        afterWordItem = true
        return
      }
      if (isBlock) close()
    }
    node.childNodes.forEach((child) => walk(child, own))
    if (own.cell && (isBlock || !around.cell)) add(' ', { ...own, marks: [], pre: false })
    else if (isBlock) close()
  }
  nodes.forEach((node) => walk(node, context))
  close()
  return blocks
}

/** The blocks of a text in HTML. All the formats that the editor does not know become plain text. */
export function readHtml(html: string): ProseBlock[] {
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  return cleanBlocks(blocksOf(body.childNodes, { marks: [], pre: false, cell: false }))
}

/** The blocks of a plain text. An empty line starts a new paragraph. Marks of Markdown stay as text. */
export function readText(text: string): ProseBlock[] {
  return cleanBlocks(
    text
      .replace(/\r\n?/g, '\n')
      .split(/\n[ \t]*\n\s*/)
      .map((part) => ({ type: 'paragraph', runs: [{ text: part, marks: [] }] })),
  )
}

// The tests of the Rich text editor. Each name starts with the id of a clause of ir/contracts/rich-text-editor.json. The
// browser test (test/browser/rich-text-editor.browser.test.tsx) has the clauses that jsdom cannot compute.
import fs from 'node:fs'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { $getRoot, $isTextNode, CONTROLLED_TEXT_INSERTION_COMMAND, FORMAT_ELEMENT_COMMAND, FORMAT_TEXT_COMMAND, type LexicalEditor, REDO_COMMAND, SELECT_ALL_COMMAND, UNDO_COMMAND } from 'lexical'
import { createRef, StrictMode, useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { cleanProse, parseProse, Prose, proseLength, writeProse } from '../prose'
import { RichTextEditor, type RichTextEditorProps } from '.'
import { readHtml, readText } from './rich-text-editor.html'
import { formatOfKey, shownKeys, spokenKeys } from './rich-text-editor.keys'

const contract = loadContract('rich-text-editor')
const sources = ['src/components/rich-text-editor/rich-text-editor.test.tsx', 'test/browser/rich-text-editor.browser.test.tsx']
  .map((f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''))
  .join('\n')

/** The media queries that match. jsdom has none. */
let matching: string[] = []
const wide = ['(hover: hover)', '(pointer: fine)']
const phone = ['(width < 768px)']

beforeAll(() => {
  // Lexical looks at the type of these events. jsdom does not have them.
  Object.assign(globalThis, { ClipboardEvent: class ClipboardEvent extends Event {}, DragEvent: class DragEvent extends MouseEvent {} })
  // jsdom has no layout. Lexical reads the place of the caret.
  const rect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0, toJSON: () => '' })
  Object.assign(Range.prototype, { getBoundingClientRect: rect, getClientRects: () => [] })
})
beforeEach(() => {
  matching = wide
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: matching.includes(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const text = (name = 'Description') => screen.getByRole('textbox', { name })
const editor = (element: Element = text()) => (element as Element & { __lexicalEditor: LexicalEditor }).__lexicalEditor
const tool = (name: string) => within(screen.getByRole('toolbar', { name: 'Formats' })).getByRole('button', { name })
const spoken = () => document.querySelector('[data-part="announcer"]')?.textContent
const pressed = () => screen.queryAllByRole('button', { pressed: true }).map((b) => b.getAttribute('aria-label'))

/** One key, as the browser sends it to the text. */
const key = (name: string, init: Partial<KeyboardEventInit> = {}, element = text()) => act(async () => void fireEvent.keyDown(element, { key: name, code: name, ...init }))
/** Types a text, one change for each character. */
async function type(value: string, element = text()) {
  for (const char of value) {
    if (char === '\n') await key('Enter', {}, element)
    else await act(async () => void editor(element).dispatchCommand(CONTROLLED_TEXT_INSERTION_COMMAND, char))
  }
}
const change = (run: () => void, element = text()) => act(async () => editor(element).update(run, { discrete: true }))
/** Moves the focus to the end of the text. The user of user-event moves the caret to the start at each focus. */
const enter = (element = text()) =>
  act(async () => {
    element.focus()
    editor(element).update(() => void $getRoot().selectEnd(), { discrete: true })
  })
const selectAll = (element = text()) => act(async () => void editor(element).dispatchCommand(SELECT_ALL_COMMAND, new KeyboardEvent('keydown')))
/** Selects a part of the text, for example a word. */
const select = (part: string) =>
  change(() => {
    for (const node of $getRoot().getAllTextNodes()) {
      const at = node.getTextContent().indexOf(part)
      if (at >= 0) return void node.select(at, at + part.length)
    }
    throw new Error(`No text ${part}`)
  })
/** A paste or a drop. jsdom has no DataTransfer. */
const transfer = (data: Record<string, string>, files: string[] = []) => ({ getData: (kind: string) => data[kind] ?? '', types: [...Object.keys(data), ...(files.length > 0 ? ['Files'] : [])], files })
const paste = (data: Record<string, string>, files?: string[], element = text()) => act(async () => void fireEvent.paste(element, { clipboardData: transfer(data, files) }))

/** The editor with its value outside of it, and with the focus in the text. */
async function open(props: Partial<RichTextEditorProps> = {}) {
  const values: string[] = []
  const details: unknown[] = []
  const moments: MomentEvent[] = []
  const result = render(
    <MomentProvider onMoment={(moment) => moments.push(moment)}>
      <RichTextEditor
        label="Description"
        locale="en-GB"
        {...props}
        onValueChange={(value, detail) => {
          values.push(value)
          details.push(detail)
          props.onValueChange?.(value, detail)
        }}
      />
    </MomentProvider>,
  )
  if (!props.disabled && !props.readOnly && matching !== phone) await enter()
  return { ...result, moments, details, values, value: () => values.at(-1), user: userEvent.setup() }
}

const every = `One **bold** and *it* and ~~old~~ and \`code\`.

- a
- b
  1. c
  2. d

3. e
4. f

> q

\`\`\`
x  y
  z
\`\`\``

describe('Rich text editor', () => {
  it('has a test for each clause that is a MUST or a NEVER', () => {
    const missing = contract.clauses.filter((c) => /^(MUST|NEVER)$/.test(c.level) && !sources.includes(`${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  describe('the text', () => {
    it('rich-text-editor/formats: each of the eight buttons sets its format and removes it again', async () => {
      const expected = { Bold: '**word**', Italic: '*word*', Strikethrough: '~~word~~', 'Inline code': '`word`', 'Bulleted list': '- word', 'Numbered list': '1. word', Quote: '> word', 'Code block': '```\nword\n```' }
      const { user, value } = await open({ defaultValue: 'word' })
      const buttons = within(screen.getByRole('toolbar', { name: 'Formats' })).getAllByRole('button')
      expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Undo', 'Redo', ...Object.keys(expected)])
      for (const [name, markdown] of Object.entries(expected)) {
        await selectAll()
        await user.click(tool(name))
        expect(value()).toBe(markdown)
        await user.click(tool(name))
        expect(value()).toBe('word')
      }
    })

    it('rich-text-editor/markdown: a saved text with each format does not change, and the first change saves it all', async () => {
      const { values, container } = await open({ defaultValue: every })
      expect(values).toEqual([])
      expect([...container.querySelectorAll('strong, em, .mono-prose-strike, code, ul, ol, blockquote')].length).toBeGreaterThan(7)
      await change(() => void $getRoot().getAllTextNodes()[0]?.select(0, 0))
      await type('!')
      expect(values).toEqual([`!${every}`])
    })

    it('rich-text-editor/markdown: 100 texts go through the editor with no change in their meaning', async () => {
      // A small generator with a fixed start: the test gives the same texts each time.
      let seed = 7
      const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n
      const words = ['a', 'b *c* d', '**e**', '~~f~~ g', '`h_i`', '***j***', 'k\\\nl', '\\# m', '1\\. n', '\\- o', 'p\\*q', 'snake_case', '\u00e9\u{1F600}']
      const word = () => words[random(words.length)] ?? 'a'
      const item = (mark: () => string) => () => `${mark()} ${word().replace('\n', '\n  ')}${random(3) === 0 ? `\n${' '.repeat(mark().length + 1)}- ${word().replace(/\\\n/, ' ')}` : ''}`
      const list = (make: () => string) => Array.from({ length: 1 + random(3) }, make).join('\n')
      const block = () => [() => `${word()} ${word()}`, () => list(item(() => '-')), () => list(item(() => '1.')), () => `> ${word().replace('\n', '\n> ')}`, () => '```\n  x\n\ny\n```'][random(5)]?.() ?? ''
      // One editor for all the texts: the app gives it the next text each time.
      let saved = ''
      let before = ''
      const field = (markdown: string) => <RichTextEditor label="Copy" value={markdown} onValueChange={(value) => void (saved = value)} />
      const { rerender } = render(field(''))
      const box = text('Copy')
      for (let i = 0; i < 100; i += 1) {
        const markdown = Array.from({ length: 1 + random(4) }, block).join('\n\n')
        // With the same text, the value of the app does not change, thus the editor keeps what the user typed.
        if (markdown === before) continue
        before = markdown
        rerender(field(markdown))
        await enter(box)
        await type('x', box)
        // The last block has one more character. All the others are the same.
        expect(parseProse(saved).slice(0, -1), markdown).toEqual(parseProse(markdown).slice(0, -1))
        expect(proseLength(saved), markdown).toBe(proseLength(markdown) + 1)
        expect(cleanProse(saved), markdown).toBe(saved)
      }
    }, 30_000)

    it('rich-text-editor/look: the text has the styles of prose, and each format has the element or the class of prose', async () => {
      await open({ defaultValue: every })
      const box = text()
      expect(box.dataset.mono).toBe('prose')
      const look = (part: string) => [...box.querySelectorAll('*')].filter((e) => e.textContent === part && e.children.length === 0).map((e) => e.closest('strong, em, .mono-prose-strike, code, li, blockquote')?.tagName)
      expect(['bold', 'it', 'code', 'c', 'q'].map((part) => look(part)[0])).toEqual(['STRONG', 'EM', 'CODE', 'LI', 'BLOCKQUOTE'])
      expect(box.querySelector('.mono-prose-strike')?.textContent).toBe('old')
      expect(box.querySelector('.mono-prose-code-block')?.textContent).toContain('x  y')
      expect(box.querySelector('.mono-prose-nested > ol')?.children).toHaveLength(2)
    })

    it('rich-text-editor/look: a saved list with long numbers has the same indent in the editor and in the text for the reader', async () => {
      const markdown = '2026. a\n2027. b\n\nc\n\n1. d\n\ne\n\n98. f\n99. g'
      await open({ defaultValue: markdown })
      const { container } = render(<Prose markdown={markdown} />)
      const spaces = (root: Element) => [...root.querySelectorAll('ol')].map((list) => list.style.getPropertyValue('--prose-number-space'))
      expect(spaces(text())).toEqual(['5ch', '0px', '3ch'])
      expect(spaces(container)).toEqual(['5ch', '', '3ch'])
    })

    it('rich-text-editor/allowlist: a different format from the app, from a command, or from the clipboard becomes plain text', async () => {
      const { value, container } = await open({ defaultValue: '# Title [a](b) <u>c</u>\n\nword' })
      expect(text().textContent).toContain('# Title [a](b) <u>c</u>')
      await select('word')
      await act(async () => {
        for (const format of ['underline', 'highlight', 'subscript', 'superscript', 'uppercase'] as const) editor().dispatchCommand(FORMAT_TEXT_COMMAND, format)
        editor().dispatchCommand(FORMAT_ELEMENT_COMMAND, 'center')
      })
      await change(() => {
        const node = $getRoot().getLastDescendant()
        if (!$isTextNode(node)) return
        node.setFormat('underline').setStyle('color: red')
        node.getTopLevelElement()?.setFormat('right').setDirection('rtl')
      })
      expect(text().innerHTML).not.toMatch(/underline|color|right|rtl|center/)
      await paste({ 'text/html': '<h2 style="color:red">New</h2><p><u>under</u> <sup>2</sup> <mark>m</mark></p>' })
      expect(value()).toBe('\\# Title \\[a](b) \\<u>c\\</u>\n\nNew\n\nunder 2 m')
      expect(container.querySelector('h2, u, sup, mark, a')).toBeNull()
    })

    it('rich-text-editor/inline-code: it removes the three other formats, and they are not available in it', async () => {
      const { user, value } = await open({ defaultValue: '**a** *b* ~~c~~' })
      await selectAll()
      await user.click(tool('Inline code'))
      expect(value()).toBe('`a b c`')
      for (const name of ['Bold', 'Italic', 'Strikethrough']) expect(tool(name).getAttribute('aria-disabled')).toBe('true')
      await user.click(tool('Bold'))
      await key('b', { ctrlKey: true })
      expect(value()).toBe('`a b c`')
      await user.click(tool('Inline code'))
      expect(value()).toBe('a b c')
      expect(tool('Bold').getAttribute('aria-disabled')).not.toBe('true')
    })

    it('rich-text-editor/code-block: no text format, typed marks stay, and Enter after two empty lines goes out', async () => {
      const { user, value } = await open()
      await type('```\n  **a** - b')
      for (const name of ['Bold', 'Italic', 'Strikethrough', 'Inline code']) expect(tool(name).getAttribute('aria-disabled')).toBe('true')
      await user.click(tool('Bold'))
      expect(value()).toBe('```\n  **a** - b\n```')
      // A new line starts with the spaces of the line before it.
      await type('\nc')
      expect(value()).toBe('```\n  **a** - b\n  c\n```')
      await paste({ 'text/plain': '\n\t> d', 'text/html': '<b>no</b>' })
      expect(value()).toBe('```\n  **a** - b\n  c\n\t> d\n```')
      await type('\n\n\nout')
      expect(value()).toBe('```\n  **a** - b\n  c\n\t> d\n```\n\nout')
      await act(async () => void editor().dispatchCommand(UNDO_COMMAND, undefined))
      await act(async () => void editor().dispatchCommand(UNDO_COMMAND, undefined))
      expect(value()).toContain('\t> d\n')
    })

    it('rich-text-editor/code-block: more than one block becomes one code block, and each of its lines becomes an item', async () => {
      const { user, value } = await open({ defaultValue: '- a\n- **b**\n\nc' })
      await selectAll()
      await user.click(tool('Code block'))
      expect(value()).toBe('```\na\nb\nc\n```')
      await user.click(tool('Numbered list'))
      expect(value()).toBe('1. a\n2. b\n3. c')
    })

    it('rich-text-editor/list-levels: Tab and typed marks make the second level, there is no third level, and Shift and Tab go back', async () => {
      const { value } = await open()
      await type('- a')
      await key('Tab')
      expect(value(), 'the first item has no item before it').toBe('- a')
      await type('\nb')
      await key('Tab')
      expect(value()).toBe('- a\n  - b')
      await key('Tab')
      expect(value()).toBe('- a\n  - b')
      await key('Tab', { shiftKey: true })
      expect(value()).toBe('- a\n- b')
      await type('\n1. c')
      expect(value()).toBe('- a\n- b\n  1. c')
      await paste({ 'text/html': '<ul><li>1<ul><li>2<ul><li>3</li></ul></li></ul></li></ul>' })
      expect(value()).not.toMatch(/ {4}/)
    })

    it('rich-text-editor/list-levels: outside of a list, Tab moves the focus', async () => {
      await open({ defaultValue: 'a' })
      let kept = true
      await act(async () => void (kept = fireEvent.keyDown(text(), { key: 'Tab', code: 'Tab' })))
      expect(kept).toBe(true)
    })

    it('rich-text-editor/typing: the typed marks make the format, and they go away', async () => {
      const marks: Record<string, string> = {
        '**a**': '**a**', '__a__': '**a**', '*a*': '*a*', '_a_': '*a*', '***a***': '***a***', '~~a~~': '~~a~~', '`a`': '`a`',
        '- a': '- a', '* a': '- a', '1. a': '1. a', '7. a': '7. a', '> a': '> a', '```\na': '```\na\n```',
        // These marks are not a format of the editor, or they are in a word.
        '2026. a': '2026\\. a', '# a': '\\# a', '[a](b)': '\\[a](b)', 'a_b_c': 'a_b_c', '- [ ] a': '- \\[ ] a', '---': '\\---', '==a==': '==a==',
      }
      for (const [typed, markdown] of Object.entries(marks)) {
        const { value, unmount } = await open()
        await type(typed)
        expect(value(), typed).toBe(cleanProse(markdown))
        unmount()
      }
    })

    it('rich-text-editor/history: undo keeps 50 changes, and a typed format is one change', async () => {
      const { value, values } = await open()
      await type('**a**')
      await act(async () => void editor().dispatchCommand(UNDO_COMMAND, undefined))
      expect(value()).toBe('\\*\\*a\\*\\*')
      await act(async () => void editor().dispatchCommand(REDO_COMMAND, undefined))
      expect(value()).toBe('**a**')
      // Each paste is one change.
      for (let i = 0; i < 60; i += 1) await paste({ 'text/html': `<p>${i}</p><p></p>` })
      const count = values.length
      for (let i = 0; i < 70; i += 1) await act(async () => void editor().dispatchCommand(UNDO_COMMAND, undefined))
      expect(values.length - count).toBe(50)
      expect(tool('Undo').getAttribute('aria-disabled')).toBe('true')
    })

    it('rich-text-editor/history: a new text of the app removes the history, and the same text back from the app does not', async () => {
      function Outside() {
        const [value, setValue] = useState('a')
        return (
          <>
            <RichTextEditor label="Description" value={value} onValueChange={setValue} />
            <button type="button" onClick={() => setValue('**new**')}>
              Replace
            </button>
          </>
        )
      }
      render(<Outside />)
      await enter()
      await type('b')
      expect(text().textContent).toBe('ab')
      expect(tool('Undo').getAttribute('aria-disabled')).not.toBe('true')
      await userEvent.click(screen.getByRole('button', { name: 'Replace' }))
      expect(text().querySelector('strong')?.textContent).toBe('new')
      expect(tool('Undo').getAttribute('aria-disabled')).toBe('true')
    })

    it('rich-text-editor/history: a value that the app gives back late does not remove the characters after it', async () => {
      const sent: string[] = []
      const field = (value: string) => <RichTextEditor label="Description" value={value} onValueChange={(next) => sent.push(next)} />
      const { rerender } = render(field(''))
      await enter()
      await type('abc')
      expect(sent).toEqual(['a', 'ab', 'abc'])
      for (const late of sent) {
        rerender(field(late))
        expect(text().textContent).toBe('abc')
      }
      rerender(field('a'))
      expect(text().textContent).toBe('a')
    })
  })

  describe('the clipboard', () => {
    const read = (html: string) => writeProse(readHtml(html))

    it('rich-text-editor/paste: the known formats of a page stay, and all others become text', () => {
      const cases: Record<string, string> = {
        '<h1>Title</h1><p>a <strong>b</strong> <a href="https://example.com">c</a></p>': 'Title\n\na **b** c',
        '<div>a</div><div>b<br>c</div>': 'a\n\nb\\\nc',
        '<p>a\n   b</p>\n\n<p> c </p>': 'a b\n\nc',
        '<table><tr><th>Size</th><th>Price</th></tr><tr><td><p>S</p></td><td>4</td></tr></table>': 'Size Price\n\nS 4',
        '<ol start="3"><li><p>a</p><p>b</p></li><li>c<ol><li>d<ol><li>e</li></ol></li></ol></li></ol>': '3. a\\\n   b\n4. c\n   1. d\n   2. e',
        '<ul><li>a</li><ul><li>b</li></ul></ul>': '- a\n  - b',
        '<blockquote><p>a</p><p>b</p></blockquote>': '> a\n\n> b',
        '<pre><code>a\n  <span>b</span></code></pre>': '```\na\n  b\n```',
        '<span style="font-weight:700">a</span> <span style="font-style:italic">b</span> <span style="text-decoration:line-through">c</span>': '**a** *b* ~~c~~',
        '<b style="font-weight:normal"><p><span style="font-weight:400">a</span></p></b>': 'a',
        '<dl><dt>a</dt><dd>b</dd></dl>': 'a\n\nb',
        '<p style="display:none">no</p><p>yes</p>': 'yes',
        '': '',
      }
      for (const [html, markdown] of Object.entries(cases)) expect(read(html), html).toBe(markdown)
    })

    it('rich-text-editor/paste: a copied bold or italic word keeps its format when its style does not tell the format', () => {
      // Safari copies the name of a variable. In a script with no italic form, an emphasis is upright, and a property tells it.
      expect(read('<em style="font-style: var(--a, italic)">a</em> <strong style="font-weight: var(--b)">b</strong>')).toBe('*a* **b**')
      expect(read('a <em style="--mono-lang-upright: 1; font-style: normal; font-weight: 500">b</em> <strong><i style="--mono-lang-upright: 1; font-style: normal">c</i></strong>')).toBe('a *b* ***c***')
      expect(read('<em>a <span lang="ar" style="--mono-lang-upright: 1; font-style: normal">b</span></em>')).toBe('*a b*')
    })

    it('rich-text-editor/paste: a word that a different page shows upright does not become italic', () => {
      // Many pages use em and cite for a word that is only bold or has a color.
      expect(read('A <em style="font-style: normal; font-weight: 700">leather</em> bag')).toBe('A **leather** bag')
      expect(read('A <em style="font-style: normal; color: red">red</em> bag')).toBe('A red bag')
      expect(read('Read <cite style="font-style: inherit">A. Smith, <i>The bag</i>, 2020</cite> first')).toBe('Read A. Smith, *The bag*, 2020 first')
      expect(read('<em lang="ja" style="font-style: normal">a</em> <em>b <span lang="ar" style="font-style: normal">c</span></em>')).toBe('a *b* c')
      expect(read('<em>a <span style="font-style: normal">b</span></em>')).toBe('*a* b')
    })

    it('rich-text-editor/paste: a list from a text processor becomes a list', () => {
      const item = (level: number, sign: string, value: string) =>
        `<p class=MsoListParagraph style='margin-left:.5in;mso-list:l0 level${level} lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>${sign}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span></span><![endif]><b>${value}</b><o:p></o:p></p>`
      expect(read(`<p>Before</p>${item(1, '\u00b7', 'a')}${item(2, 'o', 'b')}${item(1, '\u00b7', 'c')}<p>After</p>`)).toBe('Before\n\n- **a**\n  - **b**\n- **c**\n\nAfter')
      expect(read(item(1, '1.', 'a') + item(1, '2.', 'b'))).toBe('1. **a**\n2. **b**')
    })

    it('rich-text-editor/paste: the lines of a code editor become a code block', () => {
      const line = (value: string) => `<div><span style="color:#000">${value}</span></div>`
      const code = (inner: string) => `<div style="font-family: Menlo, monospace; white-space: pre;">${inner}</div>`
      expect(read(code(line('if (a) {') + line('  b') + '<br>' + line('}')))).toBe('```\nif (a) {\n  b\n\n}\n```')
      expect(read(code(line('one_line')))).toBe('one_line')
    })

    it('rich-text-editor/paste: marks in a plain text stay as text, and an empty line starts a paragraph', async () => {
      expect(writeProse(readText('**a**\r\n- b\n\n \nc'))).toBe('\\*\\*a\\*\\*\\\n\\- b\n\nc')
      const { value } = await open()
      await paste({ 'text/plain': '1. a\n\n**b**' })
      expect(value()).toBe('1\\. a\n\n\\*\\*b\\*\\*')
    })

    it('rich-text-editor/paste: a word takes the format at the caret, and in a list each line becomes an item', async () => {
      const { value } = await open({ defaultValue: '**ab**' })
      await change(() => void $getRoot().getAllTextNodes()[0]?.select(1, 1))
      await paste({ 'text/plain': 'x' })
      expect(value()).toBe('**axb**')
      await change(() => void $getRoot().selectEnd())
      await key('8', { ctrlKey: true, shiftKey: true, code: 'Digit8' })
      await type('\n')
      await paste({ 'text/plain': 'c\nd' })
      expect(value()).toBe('- **axb**\n- c\n- d')
    })

    it('rich-text-editor/paste: a copy in the editor and a paste give the same text', async () => {
      const { value } = await open({ defaultValue: every })
      await selectAll()
      const data: Record<string, string> = {}
      await act(async () => void fireEvent.copy(text(), { clipboardData: { ...transfer({}), setData: (kind: string, copied: string) => void (data[kind] = copied) } }))
      expect(read(data['text/html'] ?? '')).toBe(every)
      await paste(data)
      expect(text().textContent).toContain('One bold')
      expect(value() ?? every).toBe(every)
    })

    it('rich-text-editor/no-image: an image, a file, and active content never go into the text', async () => {
      const { value, container, values } = await open()
      await paste({}, ['photo.png'])
      expect(values).toEqual([])
      const created = vi.spyOn(window, 'Image')
      await paste({ 'text/html': '<p onclick="x()">a<img src="https://example.com/a.png" onerror="x()"></p><script>x()</script><style>p{}</style><iframe src="https://example.com"></iframe><svg><text>s</text></svg><input value="i"><button>go</button>' })
      expect(value()).toBe('a')
      expect(created).not.toHaveBeenCalled()
      expect(container.querySelector('img, script, style, iframe, input:not([type="hidden"]), [onclick]')).toBeNull()
      let kept = true
      await act(async () => void (kept = fireEvent.drop(text(), { dataTransfer: transfer({}, ['photo.png']) })))
      expect(kept, 'the browser does not open the file').toBe(false)
      expect(value()).toBe('a')
    })
  })

  describe('the keyboard', () => {
    it('rich-text-editor/keys: Control with the letter or the figure sets the format', async () => {
      const { value } = await open({ defaultValue: 'a' })
      const press = async (letter: string, code: string, init: KeyboardEventInit = {}) => {
        await selectAll()
        await key(letter, { code, ctrlKey: true, ...init })
        const after = value()
        await key(letter, { code, ctrlKey: true, ...init })
        expect(value()).toBe('a')
        return after
      }
      expect(await press('b', 'KeyB')).toBe('**a**')
      expect(await press('i', 'KeyI')).toBe('*a*')
      expect(await press('e', 'KeyE')).toBe('`a`')
      expect(await press('S', 'KeyS', { shiftKey: true })).toBe('~~a~~')
      expect(await press('*', 'Digit8', { shiftKey: true })).toBe('- a')
      expect(await press('&', 'Digit7', { shiftKey: true })).toBe('1. a')
      expect(await press('B', 'KeyB', { shiftKey: true })).toBe('> a')
      expect(await press('c', 'KeyC', { altKey: true })).toBe('```\na\n```')
    })

    it('rich-text-editor/keys: the letter comes from the layout of the keyboard, and AltGr types a letter', () => {
      const format = (init: KeyboardEventInit) => formatOfKey(new KeyboardEvent('keydown', { ctrlKey: true, ...init }))
      // Dvorak: the letter B is at the place of N. A Russian layout has no Latin letter.
      expect(format({ key: 'b', code: 'KeyN' })).toBe('bold')
      expect(format({ key: 'x', code: 'KeyB' })).toBeUndefined()
      expect(format({ key: '\u0438', code: 'KeyB' })).toBe('bold')
      expect(format({ key: '\u0107', code: 'KeyC', altKey: true, modifierAltGraph: true })).toBeUndefined()
      expect(format({ key: 'b', code: 'KeyB', metaKey: true })).toBeUndefined()
      expect([shownKeys('strike'), shownKeys('codeBlock'), spokenKeys('strike'), shownKeys('redo')]).toEqual(['Ctrl Shift S', 'Ctrl Alt C', 'Control+Shift+S', 'Ctrl Y'])
    })

    it('rich-text-editor/escape: Escape goes to the toolbar, and Tab then goes to the next control', async () => {
      const outside = vi.fn()
      const user = userEvent.setup()
      render(
        <div onKeyDown={outside}>
          <RichTextEditor label="Description" defaultValue="- a" />
          <button type="button">Next</button>
        </div>,
      )
      await enter()
      expect(text().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent).join()).toMatch(/Press Escape/)
      await key('Escape')
      expect(document.activeElement).toBe(tool('Undo'))
      expect(outside).not.toHaveBeenCalled()
      await user.tab()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }))
      await user.tab({ shift: true })
      expect(document.activeElement).toBe(text())
    })

    it('rich-text-editor/toolbar-keys: one stop of Tab, the arrow keys go between the buttons, and a press goes back to the text', async () => {
      const { user, value } = await open({ defaultValue: 'one two' })
      await select('two')
      await key('Escape')
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(document.activeElement).toBe(tool('Bold'))
      expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toHaveLength(1)
      // Firefox makes a box that scrolls a stop of the Tab key, if it has no other value.
      expect(screen.getByRole('toolbar').getAttribute('tabindex')).toBe('-1')
      await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
      expect(document.activeElement).toBe(tool('Code block'))
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{Enter}')
      expect(document.activeElement).toBe(text())
      expect(value()).toBe('one **two**')
    })
  })

  describe('the toolbar', () => {
    it('rich-text-editor/toolbar: the history, the text formats, and the block formats, with a line between the groups', async () => {
      await open()
      const parts = [...screen.getByRole('toolbar', { name: 'Formats' }).children].map((e) => (e.getAttribute('role') === 'separator' ? '|' : e.getAttribute('aria-label')))
      expect(parts.join(' ')).toBe('Undo Redo | Bold Italic Strikethrough Inline code | Bulleted list Numbered list Quote Code block')
    })

    it('rich-text-editor/toolbar-state: a button is on when the full selection has its format', async () => {
      await open({ defaultValue: '**a** b\n\n- *c*\n  1. d\n\n> e' })
      const state = async (part: string) => {
        await select(part)
        return pressed()
      }
      expect(await state('a')).toEqual(['Bold'])
      expect(await state(' b')).toEqual([])
      expect(await state('c')).toEqual(['Italic', 'Bulleted list'])
      expect(await state('d')).toEqual(['Numbered list'])
      expect(await state('e')).toEqual(['Quote'])
      await selectAll()
      expect(pressed()).toEqual([])
      expect(tool('Bold').getAttribute('aria-pressed')).toBe('false')
    })

    it('rich-text-editor/not-available: a button that is not available stays in the sequence of the arrow keys', async () => {
      const { user, moments, values } = await open()
      await key('Escape')
      const undo = tool('Undo')
      expect(document.activeElement).toBe(undo)
      expect(undo.getAttribute('aria-disabled')).toBe('true')
      expect(undo.hasAttribute('disabled')).toBe(false)
      await user.keyboard('{Enter}')
      await user.click(tool('Redo'))
      expect([moments, values]).toEqual([[], []])
    })

    it('rich-text-editor/tooltip: with a pointer, a button gives its key; on a touch device, it does not', async () => {
      const { unmount } = await open()
      expect(tool('Bold').getAttribute('aria-keyshortcuts')).toBe('Control+B')
      await key('Escape')
      const user = userEvent.setup()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect((await screen.findByRole('tooltip')).textContent).toBe('Bold Ctrl B')
      unmount()
      matching = []
      await open()
      expect(tool('Bold').hasAttribute('aria-keyshortcuts')).toBe(false)
    })
  })

  describe('the field', () => {
    it('rich-text-editor/name: the label is the name, a press on it goes to the text, and the help is the description', async () => {
      const ref = createRef<HTMLElement>()
      const user = userEvent.setup()
      render(
        <>
          <p id="more">More</p>
          <RichTextEditor ref={ref} id="own" data-test="1" className="mt-1" label="Description" optional required help="Tell the size." aria-describedby="more" />
        </>,
      )
      const box = screen.getByRole('textbox', { name: 'Description (optional)' })
      expect([box.getAttribute('aria-multiline'), box.getAttribute('aria-required'), box.id, box.dataset.test]).toEqual(['true', 'true', 'own', '1'])
      expect(ref.current).toBe(box)
      expect(box.closest('[data-mono="rich-text-editor"]')?.classList.contains('mt-1')).toBe(true)
      // The toolbar is in a group with the name of the field.
      expect(screen.getByRole('group', { name: 'Description (optional)' }).contains(screen.getByRole('toolbar'))).toBe(true)
      expect(box.getAttribute('aria-describedby')?.split(' ').slice(0, 2).map((id) => document.getElementById(id)?.textContent)).toEqual(['More', 'Tell the size.'])
      await user.click(screen.getByText('Description'))
      expect(document.activeElement).toBe(box)
    })

    it('rich-text-editor/announce: assistive technology tells the new state of a format', async () => {
      const { user } = await open()
      const region = document.querySelector('[data-part="announcer"]')
      expect([region?.getAttribute('aria-live'), region?.textContent]).toEqual(['polite', ''])
      await user.click(tool('Bold'))
      expect(spoken()).toBe('Bold on')
      await key('b', { ctrlKey: true, code: 'KeyB' })
      expect(spoken()).toBe('Bold off')
      await type('- a')
      expect(spoken()).toBe('Bulleted list on')
      await type('\n\n')
      expect(spoken()).toBe('Bulleted list off')
      // Undo and a paste do not tell a format.
      await act(async () => void editor().dispatchCommand(UNDO_COMMAND, undefined))
      expect(spoken()).toBe('Bulleted list off')
    })

    it('rich-text-editor/count: the characters that the reader sees, with the limit', async () => {
      const count = () => document.querySelector('[data-part="count"]')?.textContent
      const { unmount } = await open({ defaultValue: '**ab** \u{1F469}\u200d\u{1F4BB}\n\n- c' })
      expect(count()).toBe('5 characters')
      unmount()
      const { details } = await open({ limit: 1200 })
      expect(count()).toBe('0 of 1,200 characters')
      await type('*a*')
      expect(count()).toBe('1 of 1,200 characters')
      expect(details.at(-1)).toEqual({ count: 1, overLimit: false })
    })

    it('rich-text-editor/limit: above the limit, the count is red, the text is not valid, and assistive technology tells it one time', async () => {
      const { details } = await open({ limit: 3 })
      await type('abc')
      expect(text().hasAttribute('aria-invalid')).toBe(false)
      await type('d')
      expect(text().getAttribute('aria-invalid')).toBe('true')
      expect(document.querySelector('[data-part="count"]')?.className).toContain('text-mono-danger-text')
      expect(spoken()).toBe('1 character over the limit')
      await type('ef')
      expect(spoken()).toBe('1 character over the limit')
      expect(details.at(-1)).toEqual({ count: 6, overLimit: true })
    })

    it('rich-text-editor/limit: the error waits for the end of the typing, its number follows the text, and it goes when the text is short', async () => {
      const { moments, container } = await open({ limit: 3, help: 'Help' })
      const error = () => container.querySelector('[data-part="error"]')?.textContent ?? null
      const leave = () => act(async () => text().blur())
      await type('abcde')
      expect([error(), screen.queryByText('Help') !== null]).toEqual([null, true])
      expect(container.querySelector('[data-invalid]')).toBeNull()
      await leave()
      expect([error(), screen.queryByText('Help')]).toEqual(['2 characters over the limit', null])
      expect(text().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent)[0]).toBe('2 characters over the limit')
      expect(container.querySelector('[data-part="box"]')?.hasAttribute('data-invalid')).toBe(true)
      expect(moments.map((m) => m.moment)).toEqual(['error'])
      await enter()
      await type('f')
      expect(error()).toBe('3 characters over the limit')
      await change(() => void $getRoot().clear())
      expect([error(), screen.queryByText('Help') !== null]).toEqual([null, true])
      expect(text().hasAttribute('aria-invalid')).toBe(false)
      // The user is still in the text: a new error waits again.
      await type('abcd')
      expect(error()).toBeNull()
      expect(moments.map((m) => m.moment)).toEqual(['error'])
    })

    it('rich-text-editor/limit: a saved text over the limit has its error from the start, with no moment, and an error of the app comes first', async () => {
      const moments: MomentEvent[] = []
      const field = (props: Partial<RichTextEditorProps> = {}) => (
        <StrictMode>
          <MomentProvider onMoment={(moment) => moments.push(moment)}>
            <RichTextEditor label="Description" help="Help" limit={1200} defaultValue={'a'.repeat(2400)} locale="en-GB" {...props} />
          </MomentProvider>
        </StrictMode>
      )
      const { container, rerender } = render(field())
      const error = () => container.querySelector('[data-part="error"]')?.textContent ?? null
      expect(error()).toBe('1,200 characters over the limit')
      rerender(field({ error: 'Too long for the shop.' }))
      expect(error()).toBe('Too long for the shop.')
      rerender(field({ disabled: true, disabledReason: 'Publish first.' }))
      expect(error()).toBeNull()
      rerender(field({ readOnly: true }))
      expect(error()).toBeNull()
      rerender(field({ limit: 2400 }))
      expect([error(), text().hasAttribute('aria-invalid')]).toEqual([null, false])
      await act(async () => {})
      expect(moments).toEqual([])
      // The page of a server has the same error, and the browser keeps it.
      expect(renderToString(field())).toContain('1,200 characters over the limit')
      const page = document.body.appendChild(document.createElement('div'))
      page.innerHTML = renderToString(field())
      const problems: unknown[] = []
      const { unmount } = render(field(), { container: page, hydrate: true, onRecoverableError: (problem) => problems.push(problem) })
      await act(async () => {})
      expect(page.querySelector('[data-part="error"]')?.textContent).toBe('1,200 characters over the limit')
      expect([problems, moments]).toEqual([[], []])
      unmount()
      page.remove()
    })

    it('rich-text-editor/no-cut: the user can type and paste more than the limit', async () => {
      const { value } = await open({ limit: 2 })
      await type('abcd')
      await paste({ 'text/plain': 'efgh' })
      expect(value()).toBe('abcdefgh')
    })

    it('rich-text-editor/error: a new error waits for the end of the typing, and it replaces the help', async () => {
      const moments: MomentEvent[] = []
      const field = (error?: string) => (
        <MomentProvider onMoment={(moment) => moments.push(moment)}>
          <RichTextEditor label="Description" help="Help" error={error} />
          <button type="button">Next</button>
        </MomentProvider>
      )
      const { rerender } = render(field())
      await enter()
      rerender(field('Too short.'))
      expect(screen.queryByText('Too short.')).toBeNull()
      await act(async () => screen.getByRole('button', { name: 'Next' }).focus())
      expect(screen.getByText('Too short.')).toBeTruthy()
      expect(screen.queryByText('Help')).toBeNull()
      expect(moments.map((m) => m.moment)).toEqual(['error'])
      expect(text().getAttribute('aria-invalid')).toBe('true')
      expect(text().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent)[0]).toBe('Too short.')
      expect(document.querySelector('[data-part="box"]')?.hasAttribute('data-invalid')).toBe(true)
      // The error goes at once.
      await enter()
      rerender(field())
      expect(screen.queryByText('Too short.')).toBeNull()
    })

    it('rich-text-editor/press: an error at the blur waits for the end of the press, and the message to the app does not', async () => {
      function Field({ calls }: { calls: string[] }) {
        const [error, setError] = useState<string>()
        return (
          <>
            <RichTextEditor label="Description" error={error} onFocus={() => calls.push('focus')} onBlur={() => (calls.push('blur'), setError('Too short.'))} />
            <button type="button">Next</button>
          </>
        )
      }
      for (const device of [wide, phone]) {
        matching = device
        const calls: string[] = []
        const { unmount } = render(<Field calls={calls} />)
        const next = screen.getByRole('button', { name: 'Next' })
        await act(async () => document.querySelector<HTMLElement>('[data-part="text"], [data-part="open"]')?.focus())
        await act(async () => (fireEvent.mouseDown(next), next.focus()))
        expect([calls, screen.queryByText('Too short.')]).toEqual([['focus', 'blur'], null])
        await act(async () => (fireEvent.mouseUp(next), await new Promise((done) => setTimeout(done, 5))))
        expect(screen.getByText('Too short.')).toBeTruthy()
        unmount()
      }
    })

    it('rich-text-editor/press: an error that the app changes at the blur waits for the end of the press, in the two layouts', async () => {
      for (const device of [wide, phone]) {
        matching = device
        await expectSteadyError((props) => <RichTextEditor label="Description" {...props} />)
      }
    })

    it('rich-text-editor/press: when the focus comes back before the end of the press, the error waits for the next blur', async () => {
      const calls: string[] = []
      const { container } = await open({ limit: 2, onFocus: () => calls.push('focus'), onBlur: () => calls.push('blur') })
      const error = () => container.querySelector('[data-part="error"]')?.textContent ?? null
      await type('abc')
      await act(async () => (fireEvent.mouseDown(document.body), text().blur()))
      await enter()
      await act(async () => (fireEvent.mouseUp(document.body), await new Promise((done) => setTimeout(done, 5))))
      expect([calls, error()]).toEqual([['focus', 'blur', 'focus'], null])
      await act(async () => text().blur())
      expect(error()).toBe('1 character over the limit')
    })

    it('rich-text-editor/disabled: the user cannot change the text, and the cause replaces the help', async () => {
      const { container, moments } = await open({ disabled: true, disabledReason: 'Publish first.', help: 'Help', error: 'No', name: 'text', defaultValue: 'a' })
      const box = text()
      expect([box.getAttribute('contenteditable'), box.getAttribute('aria-disabled'), box.tabIndex]).toEqual(['false', 'true', -1])
      expect(container.querySelector('[data-part="toolbar"]')?.hasAttribute('inert')).toBe(true)
      expect(container.querySelector('[data-part="box"]')?.hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByText('Publish first.')).toBeTruthy()
      expect([screen.queryByText('Help'), screen.queryByText('No')]).toEqual([null, null])
      expect(container.querySelector('input[name="text"]')).toBeNull()
      expect(moments).toEqual([])
    })

    it('rich-text-editor/disabled: a field that becomes disabled keeps its focus, its text, and its history', async () => {
      const field = (disabled: boolean) => <RichTextEditor label="Description" disabled={disabled} />
      const { rerender } = render(field(false))
      await enter()
      await type('ab')
      await act(async () => tool('Bold').focus())
      rerender(field(true))
      expect(document.activeElement).toBe(text())
      rerender(field(false))
      expect(text().textContent).toBe('ab')
      expect(tool('Undo').getAttribute('aria-disabled')).not.toBe('true')
    })

    it('rich-text-editor/read-only: no toolbar, and the focus can go to the text', async () => {
      const { values, container, user } = await open({ readOnly: true, defaultValue: 'a **b**' })
      expect(screen.queryByRole('toolbar')).toBeNull()
      expect(container.querySelector('[data-part="footer"]')).toBeNull()
      const box = text()
      expect([box.getAttribute('contenteditable'), box.getAttribute('aria-readonly')]).toEqual(['false', 'true'])
      await user.tab()
      expect(document.activeElement).toBe(box)
      await key('b', { ctrlKey: true, code: 'KeyB' })
      expect(values).toEqual([])
    })

    it('rich-text-editor/form: the form sends the Markdown, and a reset brings back the first text with no history', async () => {
      const values: string[] = []
      const { container } = render(
        <form>
          <RichTextEditor label="Description" name="text" defaultValue="**a**" onValueChange={(value) => values.push(value)} />
        </form>,
      )
      const form = container.querySelector('form') as HTMLFormElement
      const data = () => new FormData(form).get('text')
      expect(data()).toBe('**a**')
      await enter()
      await type('b')
      expect(data()).toBe('**ab**')
      // The field changes in the next task, after the browser resets its own controls.
      await act(async () => void (form.reset(), await new Promise((done) => setTimeout(done, 5))))
      expect(data()).toBe('**a**')
      expect(text().textContent).toBe('a')
      expect(values.at(-1)).toBe('**a**')
      expect(tool('Undo').getAttribute('aria-disabled')).toBe('true')
    })

    it('rich-text-editor/form: onFocus and onBlur tell when the focus comes into the field and leaves it', async () => {
      const calls: string[] = []
      const { user } = await open({ onFocus: () => calls.push('focus'), onBlur: () => calls.push('blur') })
      await key('Escape')
      await user.keyboard('{ArrowRight}')
      expect(calls).toEqual(['focus'])
      await user.tab()
      expect(calls).toEqual(['focus', 'blur'])
    })
  })

  describe('a phone', () => {
    const edit = () => screen.getByRole('button', { name: 'Edit Description' })
    const dialog = () => screen.queryByRole('dialog', { name: 'Description' })
    const inScreen = (name: string) => within(dialog() as HTMLElement).getByRole('button', { name })
    beforeEach(() => {
      matching = phone
    })

    it('rich-text-editor/screen: a tap on the text opens the editor with Cancel, the label, and Done', async () => {
      const { user, moments, container } = await open({ defaultValue: 'a **b**', help: 'Help' })
      expect(container.querySelector('[data-part="preview"] strong')?.textContent).toBe('b')
      expect([screen.queryByRole('textbox'), screen.queryByRole('toolbar')]).toEqual([null, null])
      expect(edit().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent)).toEqual(['Help'])
      await user.click(edit())
      const parts = [...(dialog()?.querySelectorAll('[data-part="header"] > *') ?? [])].map((e) => e.textContent)
      expect(parts).toEqual(['Cancel', 'Description', 'Done'])
      const names = [...(dialog()?.querySelector('[data-part="toolbar"]')?.children ?? [])].map((e) => e.getAttribute('aria-label') ?? '|')
      expect(names).toEqual(['Bold', 'Italic', 'Strikethrough', 'Inline code', '|', 'Bulleted list', 'Numbered list', 'Quote', 'Code block', '|', 'Undo', 'Redo'])
      // Firefox makes a box that scrolls a stop of the Tab key, if it has no other value.
      for (const part of ['scroller', 'toolbar']) expect(dialog()?.querySelector(`[data-part="${part}"]`)?.getAttribute('tabindex'), part).toBe('-1')
      await user.click(inScreen('Cancel'))
      expect(moments.map((m) => m.moment)).toEqual(['open', 'close'])
    })

    it('rich-text-editor/name: the text of the full-screen editor has the description of the field, and it tells what Escape does', async () => {
      const described = () => text().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent)
      const { user, rerender } = await open({ help: 'Help', 'aria-describedby': 'more', limit: 5 })
      const more = document.body.appendChild(Object.assign(document.createElement('p'), { id: 'more', textContent: 'More' }))
      await user.click(edit())
      // A screen reader reads the text at the open only. Thus it tells the two effects of Escape (rich-text-editor/draft).
      expect(described()).toEqual(['More', 'Help', '0 of 5 characters', 'After a change, Escape goes to the formats, and Tab then goes to the next control. With no change, Escape closes the editor.'])
      expect(text().getAttribute('aria-invalid')).toBeNull()
      await user.click(inScreen('Cancel'))
      rerender(<RichTextEditor label="Description" help="Help" error="Write a description." />)
      await user.click(edit())
      expect([described()?.[0], text().getAttribute('aria-invalid')]).toEqual(['Write a description.', 'true'])
      more.remove()
    })

    it('rich-text-editor/draft: Done gives the text to the field, and Cancel keeps the text of before', async () => {
      const { user, values, details, container } = await open({ defaultValue: 'a', limit: 2 })
      await user.click(edit())
      await enter()
      await type('bc')
      expect(values).toEqual([])
      await user.click(inScreen('Cancel'))
      expect([dialog(), values, container.querySelector('[data-part="preview"]')?.textContent]).toEqual([null, [], 'a'])
      await user.click(edit())
      expect(text().textContent).toBe('a')
      await enter()
      await type('bc')
      await user.click(inScreen('Done'))
      expect([values, details]).toEqual([['abc'], [{ count: 3, overLimit: true }]])
      expect(container.querySelector('[data-part="preview"]')?.textContent).toBe('abc')
      // Done with no change does not tell the app.
      await user.click(edit())
      await user.click(inScreen('Done'))
      expect(values).toEqual(['abc'])
    })

    it('rich-text-editor/draft: Escape and Back close the editor only when the draft has no change', async () => {
      const { user } = await open({ defaultValue: 'a' })
      const back = () => act(async () => void (window.history.back(), await new Promise((done) => setTimeout(done, 50))))
      await user.click(edit())
      await key('Escape')
      expect(dialog()).toBeNull()
      await user.click(edit())
      await type('b')
      await key('Escape')
      expect(document.activeElement).toBe(inScreen('Bold'))
      await user.keyboard('{Escape}')
      await back()
      expect(dialog()).not.toBeNull()
      await user.click(inScreen('Cancel'))
      expect(dialog()).toBeNull()
      await act(async () => new Promise((done) => setTimeout(done, 50)))
      await user.click(edit())
      await back()
      expect(dialog()).toBeNull()
    })

    it('rich-text-editor/screen-focus: the focus goes to the text, and back to the field at the close', async () => {
      const calls: string[] = []
      const { user, container } = await open({ onFocus: () => calls.push('focus'), onBlur: () => calls.push('blur') })
      await user.click(edit())
      await waitFor(() => expect(document.activeElement).toBe(text()))
      expect(container.closest('[aria-hidden="true"], [inert]') ?? container.querySelector('[aria-hidden="true"], [inert]')).not.toBeNull()
      await user.click(inScreen('Done'))
      expect(document.activeElement).toBe(edit())
      expect(calls.filter((call) => call === 'blur')).toEqual([])
    })

    it('rich-text-editor/limit: on a phone, a field with an error or with a text over its limit is not valid, thus a form stops', () => {
      const field = (limit: number, error?: string) => <RichTextEditor label="Description" limit={limit} error={error} defaultValue="**abcd**" />
      const { rerender } = render(field(3))
      expect(edit().getAttribute('aria-invalid')).toBe('true')
      rerender(field(4))
      expect(edit().hasAttribute('aria-invalid')).toBe(false)
      rerender(field(4, 'Too short.'))
      expect(edit().getAttribute('aria-invalid')).toBe('true')
    })

    it('rich-text-editor/limit: on a phone, the error is about the text of the field, and the draft has its own state', async () => {
      const { user, container, moments } = await open({ limit: 3, defaultValue: 'abcde' })
      const error = () => container.querySelector('[data-part="error"]')?.textContent ?? null
      expect(error()).toBe('2 characters over the limit')
      await user.click(edit())
      await waitFor(() => expect(document.activeElement).toBe(text()))
      const described = () => text().getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')
      expect(text().getAttribute('aria-invalid')).toBe('true')
      expect(described()).toContain('5 of 3')
      expect(described()).not.toContain('over the limit')
      await change(() => void $getRoot().clear())
      await type('ab')
      expect(text().hasAttribute('aria-invalid')).toBe(false)
      await user.click(inScreen('Done'))
      expect([error(), edit().hasAttribute('aria-invalid')]).toEqual([null, false])
      // The count of the field is the count of the new text.
      expect(container.querySelector('[data-part="count"]')?.textContent).toBe('2 of 3 characters')
      expect(moments.map((m) => m.moment).filter((moment) => moment === 'error')).toEqual([])
    })

    it('rich-text-editor/screen-focus: at the two ends, Tab goes to the other end at once', async () => {
      const { user } = await open()
      const phoneField = edit()
      await user.click(phoneField)
      await waitFor(() => expect(document.activeElement).toBe(text()))
      // With its default setting, Safari goes past a native button with no tabindex.
      for (const button of [phoneField, inScreen('Cancel'), inScreen('Done')]) expect(button.getAttribute('tabindex')).toBe('0')
      act(() => inScreen('Cancel').focus())
      await user.tab({ shift: true })
      expect(document.activeElement).toBe(tool('Bold'))
      await user.tab()
      expect(document.activeElement).toBe(inScreen('Cancel'))
    })
  })

  describe('the moments', () => {
    it('rich-text-editor/moment: a press on a format emits select, and undo and redo emit press', async () => {
      const { user, moments } = await open({ defaultValue: 'a' })
      await selectAll()
      for (const name of ['Bold', 'Bold', 'Quote', 'Undo', 'Redo']) await user.click(tool(name))
      expect(moments.map((m) => [m.moment, m.variant])).toEqual([['select', 'on'], ['select', 'off'], ['select', 'on'], ['press', undefined], ['press', undefined]])
    })

    it('rich-text-editor/moment-typing: a key, a typed mark, a shortcut, and a selection emit no moment', async () => {
      const { moments } = await open()
      await type('**a** b\n- c')
      await key('b', { ctrlKey: true, code: 'KeyB' })
      await selectAll()
      await act(async () => void editor().dispatchCommand(UNDO_COMMAND, undefined))
      expect(moments).toEqual([])
    })

    it('rich-text-editor/no-direct-feedback: no haptic and no sound starts', async () => {
      const feedback = watchFeedback()
      const { user } = await open()
      await type('a')
      for (const name of ['Bold', 'Undo']) await user.click(tool(name))
      feedback.expectNone()
    })
  })

  it('has no accessibility violation in each state', async () => {
    const { container } = await open({ defaultValue: every, help: 'Help', limit: 10 })
    expect(await violations(container)).toEqual([])
    cleanup()
    for (const props of [{ disabled: true }, { readOnly: true }, { error: 'Wrong' }]) {
      const state = await open({ defaultValue: every, ...props })
      expect(await violations(state.container)).toEqual([])
      cleanup()
    }
    matching = phone
    const { user } = await open({ defaultValue: every })
    await user.click(screen.getByRole('button', { name: 'Edit Description' }))
    expect(await violations(document.body)).toEqual([])
  })

  it('shows the text on the server, and the hydration gives no error', async () => {
    const field = <RichTextEditor label="Description" name="text" defaultValue={every} />
    const html = renderToString(field)
    expect(html).toContain('<strong>bold</strong>')
    const root = document.createElement('div')
    document.body.append(root)
    root.innerHTML = html
    const errors: unknown[] = []
    const app = await act(async () => hydrateRoot(root, field, { onRecoverableError: (error) => errors.push(error) }))
    expect(errors).toEqual([])
    expect(within(root).getByRole('textbox', { name: 'Description' }).textContent).toContain('One bold')
    await act(async () => app.unmount())
    root.remove()
  })

  it('uses the texts of the app', async () => {
    await open({ limit: 5, messages: { undo: 'Zur\u00fcck', formats: { bold: 'Fett' }, count: (count, limit) => `${count}/${limit}` } })
    expect(tool('Fett')).toBeTruthy()
    expect(tool('Zur\u00fcck')).toBeTruthy()
    expect(tool('Italic')).toBeTruthy()
    expect(document.querySelector('[data-part="count"]')?.textContent).toBe('0/5')
  })
})

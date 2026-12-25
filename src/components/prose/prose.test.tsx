// The tests of the Prose. Each name starts with the id of a clause of ir/contracts/prose.json. The browser test
// (test/browser/prose.browser.test.tsx) measures the clauses that jsdom cannot compute.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { cleanProse, parseProse, Prose, type ProseBlock, proseLength, type ProseMark, type ProseRun, writeProse } from '.'
import { cleanBlocks } from './prose.read'

const contract = loadContract('prose')
const sources = ['src/components/prose/prose.test.tsx', 'test/browser/prose.browser.test.tsx']
  .map((f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''))
  .join('\n')

/** The HTML of a saved text, with no container and no attributes. */
const html = (markdown: string): string => {
  const { container, unmount } = render(<Prose markdown={markdown} />)
  const text = (container.firstElementChild as HTMLElement).innerHTML.replace(/<(\w+) [^>]*>/g, '<$1>')
  unmount()
  return text
}
const run = (text: string, ...marks: ProseMark[]): ProseRun => ({ text, marks })
const paragraph = (...runs: ProseRun[]): ProseBlock => ({ type: 'paragraph', runs })

/** A generator of numbers that gives the same sequence in each run of the tests. */
function numbers(seed: number) {
  let state = seed
  const next = () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
  for (let i = 0; i < 5; i++) next()
  const below = (n: number) => Math.floor(next() * n)
  return { next, below, pick: <T,>(from: readonly T[]): T => from[below(from.length)] as T }
}

/** The parts of a text that a reader of Markdown can read in a wrong way. */
const PARTS = [
  'a', 'b', 'Z', '1', ' ', '  ', '*', '**', '***', '_', '__', '~', '~~', '`', '``', '```', '\\', '<', '<b>', '>', '&', '&amp;', '&#97;', '[', ']', '[a](b)', '![',
  '#', '# ', '- ', '-', '---', '+ ', '1. ', '2) ', '=', '|', '|-|', ':-', '"', "'", '.', ',', 'http://x.y', 'snake_case',
  '\u201c', '\u201d', '\u4e2d', '\u{1f600}', '\u00e9', 'e\u0301', '\u00a0', '\t', '\u0645',
]

/** A text with difficult parts and with formats that start and end at each place, also in a word. */
function difficult(seed: number): ProseBlock[] {
  const { next, below, pick } = numbers(seed)
  const text = (parts: number) => Array.from({ length: below(parts) + 1 }, () => (next() < 0.06 ? '\n' : pick(PARTS))).join('')
  const marks = (): ProseMark[] => (next() < 0.15 ? ['code'] : (['bold', 'italic', 'strike'] as const).filter(() => next() < 0.35))
  const runs = () => Array.from({ length: below(5) }, () => ({ text: text(4), marks: marks() }))
  const list = () => ({ type: pick(['bullets', 'numbers'] as const), ...(next() < 0.3 ? { start: below(20) } : {}) })
  const items = <T extends object>(more: () => T) => Array.from({ length: below(4) + 1 }, () => ({ runs: runs(), ...more() }))
  return Array.from({ length: below(4) + 1 }, (): ProseBlock => {
    const kind = next()
    if (kind < 0.4) return { type: 'paragraph', runs: runs() }
    if (kind < 0.55) return { type: 'quote', runs: runs() }
    if (kind < 0.7) return { type: 'code', text: text(12) }
    return { ...list(), items: items(() => (next() < 0.4 ? { list: { ...list(), items: items(() => ({})) } } : {})) }
  })
}

describe('Prose', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('prose/formats: each of the eight formats has its element, and axe finds no violation', async () => {
    expect(html('**a** *b* ~~c~~ `d`')).toBe('<p><strong>a</strong> <em>b</em> <s>c</s> <code>d</code></p>')
    expect(html('***a*** b***c***')).toBe('<p><strong><em>a</em></strong> b<strong><em>c</em></strong></p>')
    expect(html('- a\n- b\n  - c')).toBe('<ul><li>a</li><li>b<ul><li>c</li></ul></li></ul>')
    expect(html('1. a\n2. b')).toBe('<ol><li>a</li><li>b</li></ol>')
    expect(html('> a')).toBe('<blockquote>a</blockquote>')
    expect(html('```\na\n  *b*\n```')).toBe('<pre><code>a\n  *b*</code></pre>')
    expect(html('one\ntwo\n\nthree\\\nfour')).toBe('<p>one two</p><p>three<br>four</p>')
    const { container } = render(<Prose markdown={'**a**\n\n- b\n\n3. c\n4. d\n\n> e\n\n```\nf\n```'} />)
    expect(container.querySelector('ol')?.start).toBe(3)
    expect(await violations(container)).toEqual([])
  })

  it('prose/allowlist: HTML, a link, an image, a heading, a table, and a rule stay as text', () => {
    const marks = [
      '<script>alert(1)</script>',
      '<img src="x" onerror="alert(1)">',
      '[a](javascript:alert(1))',
      '![a](https://example.com/a.png)',
      '<https://example.com>',
      '# Title',
      '---',
      '| a | b |',
    ]
    for (const mark of marks) {
      const { container, unmount } = render(<Prose markdown={mark} />)
      expect(container.textContent).toBe(mark)
      expect([...container.querySelectorAll('[data-mono="prose"] *')].map((e) => e.tagName)).toEqual(['P'])
      unmount()
    }
    // A number of a character gives a character, not a mark and not HTML.
    expect(html('&#60;b&#62;')).toBe('<p>&lt;b&gt;</p>')
    expect(html('&#42;a&#42;')).toBe('<p>*a*</p>')
  })

  it('prose/markdown: the writer uses the marks that people know, and a text that looks like a mark gets a backslash', () => {
    const text: ProseBlock[] = [
      paragraph(run('Made of '), run('reed', 'bold'), run(' in the '), run('north', 'italic'), run('.')),
      { type: 'bullets', items: [{ runs: [run('A strap')], list: { type: 'numbers', items: [{ runs: [run('Long')] }] } }, { runs: [run('A box')] }] },
      { type: 'quote', runs: [run('One\nTwo')] },
      { type: 'code', text: 'SKU  1' },
    ]
    const markdown = 'Made of **reed** in the *north*.\n\n- A strap\n  1. Long\n- A box\n\n> One\\\n> Two\n\n```\nSKU  1\n```'
    expect(writeProse(text)).toBe(markdown)
    expect(parseProse(markdown)).toEqual(text)
    expect(writeProse([paragraph(run('2 * 3 * 4 and snake_case'))])).toBe('2 \\* 3 \\* 4 and snake_case')
    expect(writeProse([paragraph(run('- a')), paragraph(run('1. b')), paragraph(run('# c'))])).toBe('\\- a\n\n1\\. b\n\n\\# c')
    // A mark cannot start or end at a space.
    expect(writeProse([paragraph(run('a'), run(' b ', 'bold'), run('c'))])).toBe('a **b** c')
    // Two lists with no text between them stay two lists.
    const list: ProseBlock = { type: 'bullets', items: [{ runs: [run('a')] }] }
    expect(parseProse(writeProse([list, list]))).toEqual([list, list])
  })

  it('prose/markdown: 1000 difficult texts have the same formats and the same characters after they are saved and read', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const text = difficult(seed)
      const markdown = writeProse(text)
      expect(parseProse(markdown), markdown).toEqual(cleanBlocks(text))
      expect(cleanProse(markdown)).toBe(markdown)
    }
  })

  it('prose/markdown: a letter next to a mark can hide the mark, thus the writer gives its number', () => {
    const text = [paragraph(run('\u201cNew\u201d', 'bold'), run('and old'))]
    expect(writeProse(text)).toBe('**\u201cNew\u201d**&#97;nd old')
    expect(parseProse(writeProse(text))).toEqual(text)
    const crossed = [paragraph(run('a', 'bold'), run('b', 'bold', 'italic'), run('c', 'italic'))]
    expect(parseProse(writeProse(crossed))).toEqual(crossed)
  })

  it('prose/clean: the result has only the eight formats, and no renderer finds HTML, a link, or a heading in it', () => {
    expect(cleanProse('# Title\n\n[a](https://b.c) <b>d</b> &amp; **e**')).toBe('\\# Title\n\n\\[a](https\\://b.c) \\<b>d\\</b> & **e**')
    expect(cleanProse('www.example.com and me@example.com')).toBe('www\\.example.com and me\\@example.com')
    expect(cleanProse('a\n===\n\n| a |\n| - |')).toBe('a\n\n\\===\n\n\\| a | | - |')
    // A level after the second one goes into the second one.
    expect(cleanProse('- a\n  - b\n    - c\n      - d')).toBe('- a\n  - b\n  - c\n  - d')
    expect(cleanProse('__a__ _b_\r\n* c')).toBe('**a** *b*\n\n- c')
    expect(cleanProse('')).toBe('')
  })

  it('prose/clean: a very long text with difficult marks takes a short time', () => {
    const long = ['*a ', 'a***b', '`a', '- ', '> ', '[', '\\', '&', '~~a '].map((part) => part.repeat(20_000))
    const start = performance.now()
    for (const text of long) cleanProse(text)
    expect(performance.now() - start).toBeLessThan(4000)
  })

  it('prose/count: the count has the characters that the reader sees, and not the marks or the line breaks', () => {
    expect(proseLength('**bold** and `code`')).toBe('bold and code'.length)
    expect(proseLength('- a\n- b\n  - c')).toBe(3)
    expect(proseLength('a\\\nb\n\n```\nc\nd\n```')).toBe(4)
    // One emoji with four parts, and one letter with an accent.
    expect(proseLength('\u{1f468}\u200d\u{1f469}\u200d\u{1f467} e\u0301')).toBe(3)
    expect(proseLength([paragraph(run('abc', 'bold'))])).toBe(3)
  })

  it('the attributes, the class, and the ref of the app arrive at the root', () => {
    const ref = createRef<HTMLDivElement>()
    render(<Prose ref={ref} id="text" data-testid="text" aria-describedby="note" className="mt-4" markdown="a" />)
    const root = screen.getByTestId('text')
    expect(ref.current).toBe(root)
    expect([root.id, root.getAttribute('aria-describedby'), root.classList.contains('mt-4')]).toEqual(['text', 'note', true])
  })

  it('prose/direction: each block takes the direction of its own text, and code goes from left to right', () => {
    const { container } = render(<Prose markdown={'a\n\n- b\n  - c\n\n1. d\n\n> e\n\n```\nf\n```'} />)
    const directions = [...container.querySelectorAll('[dir]')].map((e) => `${e.tagName} ${e.getAttribute('dir')}`)
    expect(directions).toEqual(['P auto', 'UL auto', 'OL auto', 'BLOCKQUOTE auto', 'PRE ltr'])
  })
})

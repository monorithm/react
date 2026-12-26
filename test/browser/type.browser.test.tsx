// @vitest-environment node
// The browser test of the type scale in a real Chrome: the letter spacing of each text style, and the letter spacing, the
// line height, and the font of each script. The language and the density can each be on the outer or on the inner element.
// Each test name starts with the id of a clause of ir/contracts/text.json.
import fs from 'node:fs'
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { commandKey } from '@monorithm/react/components/command-menu/command-menu.variants'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { DocumentRow } from '@monorithm/react/components/document-row'
import { menuShortcut } from '@monorithm/react/components/menu/menu.variants'
import { Prose } from '@monorithm/react/components/prose'
import { Switch } from '@monorithm/react/components/switch'
import { Tabs } from '@monorithm/react/components/tabs'
import { Text, type TextVariant } from '@monorithm/react/components/text'
import { TextField } from '@monorithm/react/components/text-field'
import { tooltipKeys } from '@monorithm/react/components/tooltip/tooltip.variants'
import { type Client, openClient } from './bundle'
import { buildCss, openPage, style } from './harness'

let browser: Browser
let page: Page

/** Each text style: the letter spacing in em, then the font size and the line height for pointer and for touch. */
const STYLES = {
  display: [-0.03, 32, 38, 30, 36],
  'title-1': [-0.01, 24, 29, 28, 34],
  'title-2': [-0.02, 20, 24, 22, 28],
  'title-3': [-0.01, 16, 20, 17, 22],
  'body-strong': [-0.01, 14, 17, 16, 22],
  body: [-0.02, 14, 20, 16, 22],
  small: [-0.01, 13, 16, 14, 20],
  caption: [0, 12, 15, 13, 16],
  micro: [0, 11, 13, 12, 14],
  prose: [-0.02, 14, 22, 16, 24],
  code: [0, 13, 20, 14, 21],
  'accordion-title': [-0.02, 15, 20, 16, 22],
  'command-input': [-0.02, 15, 20, 16, 22],
} as const
type Style = keyof typeof STYLES
const names = Object.keys(STYLES) as Style[]
const densities = ['pointer', 'touch'] as const
type Density = (typeof densities)[number]

// The probes read the custom properties: the package has no component for some styles, for example micro.
const probes = names.map((n) => `<p data-style="${n}" style="font-size:var(--mono-font-size-${n});line-height:var(--mono-line-height-${n});letter-spacing:var(--mono-letter-spacing-${n});font-family:var(--mono-font-family-text)">Text</p>`).join('')
const at = (attrs: string, inner: string) => `<div ${attrs}>${inner}</div>`

/** The measures of each probe in an element: the letter spacing and the line height, in px. */
const measure = (root: string, on = page): Promise<Record<Style, [number, number]>> =>
  on.locator(root).evaluate((el) =>
    Object.fromEntries(
      [...el.querySelectorAll<HTMLElement>('[data-style]')].map((p) => {
        const s = getComputedStyle(p)
        return [p.dataset.style, [Number.parseFloat(s.letterSpacing) || 0, Number.parseFloat(s.lineHeight)]]
      }),
    ),
  ) as Promise<Record<Style, [number, number]>>

type Group = 'latin' | 'plain' | 'arabic' | 'hebrew' | 'cjk'
/** The line heights that the scale of the script gives, for pointer and for touch. Latin and the plain scripts have the tokens. */
const LINES: Record<Exclude<Group, 'latin' | 'plain'>, Record<Style, [number, number]>> = {
  arabic: {
    display: [46, 44], 'title-1': [36, 42], 'title-2': [30, 34], 'title-3': [24, 28], 'body-strong': [22, 28], body: [24, 28], small: [20, 24],
    caption: [18, 20], micro: [16, 18], prose: [28, 30], code: [24, 26], 'accordion-title': [24, 28], 'command-input': [24, 28],
  },
  hebrew: {
    display: [40, 38], 'title-1': [32, 36], 'title-2': [26, 30], 'title-3': [22, 24], 'body-strong': [18, 24], body: [22, 24], small: [18, 22],
    caption: [16, 18], micro: [14, 16], prose: [24, 26], code: [22, 24], 'accordion-title': [22, 24], 'command-input': [22, 24],
  },
  cjk: {
    display: [42, 40], 'title-1': [32, 38], 'title-2': [28, 32], 'title-3': [22, 26], 'body-strong': [20, 26], body: [22, 26], small: [18, 22],
    caption: [18, 18], micro: [16, 16], prose: [26, 28], code: [22, 24], 'accordion-title': [22, 26], 'command-input': [22, 26],
  },
}
const expected = (group: Group, density: Density): Record<Style, [number, number]> =>
  Object.fromEntries(
    names.map((n) => {
      const [em, pointerSize, pointerLine, touchSize, touchLine] = STYLES[n]
      const [size, line] = density === 'pointer' ? [pointerSize, pointerLine] : [touchSize, touchLine]
      const height = group === 'latin' || group === 'plain' ? line : LINES[group][n][density === 'pointer' ? 0 : 1]
      return [n, [group === 'latin' ? expect.closeTo(em * size, 3) : 0, height]]
    }),
  ) as Record<Style, [number, number]>

/** The script of each language tag. */
const TAGS: Record<string, Group> = {
  en: 'latin', de: 'latin', 'EN-gb': 'latin', vi: 'latin', 'sr-Latn': 'latin', 'sr-Latn-RS': 'latin', 'sr-ME': 'latin', 'ar-Latn': 'latin', 'ja-Latn': 'latin', '': 'latin',
  'en-u-nu-arab': 'latin', 'sr-Latn-RS-u-nu-latn': 'latin',
  ru: 'plain', sr: 'plain', 'sr-Cyrl': 'plain', 'sr-RS': 'plain', 'uz-Cyrl': 'plain', 'uz-cyrl-UZ': 'plain', el: 'plain', ta: 'plain', ka: 'plain', hy: 'plain', 'ff-Adlm': 'plain', 'sa-Telu': 'plain', 'ug-Cyrl': 'plain',
  ar: 'arabic', 'ar-EG': 'arabic', 'AR-eg': 'arabic', fa: 'arabic', ur: 'arabic', 'uz-Arab': 'arabic', 'uz-AF': 'arabic', 'pa-Arab': 'arabic', 'ar-EG-u-nu-latn': 'arabic', 'ar-u-ca-gregory-nu-latn': 'arabic',
  hi: 'arabic', 'hi-IN': 'arabic', bn: 'arabic', th: 'arabic',
  he: 'hebrew', yi: 'hebrew',
  ja: 'cjk', 'ja-JP': 'cjk', ko: 'cjk', zh: 'cjk', 'zh-Hans-CN': 'cjk', 'zh-Hant': 'cjk', 'zh-TW': 'cjk',
}
const tags = Object.keys(TAGS)
const OTHER: Record<Density, Density> = { pointer: 'touch', touch: 'pointer' }
const PARTS = { en: 'latin', ar: 'arabic', he: 'hebrew', ja: 'cjk', ru: 'plain' } as const

const word = '\u0627\u0644\u0637\u0644\u0628\u0627\u062a'
const variants: TextVariant[] = ['display', 'title-1', 'title-2', 'title-3', 'body-strong', 'body', 'small', 'caption']
const classes = renderToStaticMarkup(<>{variants.map((v) => <Text key={v} variant={v} data-style={v}>Text</Text>)}</>)
const parts = renderToStaticMarkup(
  <>
    <DocumentRow name="scan.pdf" size={240_000} />
    <Prose markdown="A code `REED10` in a text" />
    <TextField label="Find" type="search" hint="/" />
    <TextField label="Note" variant="multi-line" />
    <Switch label="Alerts" help="A message for each order" />
    <Tabs label="Views" size="tv" tabs={[{ value: 'a', label: 'Files', panel: 'Files' }]} />
    <Text>
      <kbd className={menuShortcut}>E</kbd>
      <kbd className={commandKey}>Esc</kbd>
      <kbd className={tooltipKeys}>K</kbd>
    </Text>
  </>,
)

beforeAll(async () => {
  const body = [
    ...densities.map((d) => at(`id="scale-${d}" data-density="${d}"`, probes)),
    ...densities.flatMap((d) => ['en', 'ar'].map((l) => at(`id="class-${l}-${d}" data-density="${d}" lang="${l}"`, classes))),
    ...densities.flatMap((d) => tags.map((t, i) => at(`id="tag-${d}-${i}" data-density="${d}" lang="${t}"`, probes))),
    ...densities.flatMap((d) =>
      Object.keys(PARTS).flatMap((l) => [
        // The wrong value is on an outer element each time: the inner element must win on its axis only.
        at(`lang="${l === 'en' ? 'ar' : 'en'}" data-density="${OTHER[d]}"`, at(`lang="${l}"`, at(`id="lang-density-${l}-${d}" data-density="${d}"`, probes))),
        at(`lang="${l === 'en' ? 'ar' : 'en'}" data-density="${OTHER[d]}"`, at(`data-density="${d}"`, at(`id="density-lang-${l}-${d}" lang="${l}"`, probes))),
      ]),
    ),
    // Three languages, one in the other.
    at('lang="ar"', at('lang="en"', at('id="deep" lang="ja" data-density="pointer"', probes))),
    ...densities.map((d) => at(`id="parts-${d}" data-density="${d}" style="letter-spacing:1px"`, parts)),
    ...densities.map((d) => at(`id="arabic-${d}" data-density="${d}" lang="ar"`, parts)),
    at(
      'id="inline"',
      renderToStaticMarkup(
        <>
          <Text className="english">
            Orders <span lang="ar">{'\u0627\u0644\u0637\u0644\u0628\u0627\u062a'}</span> <span lang="de">heute</span> <span lang="ru">{'\u0437\u0430\u043a\u0430\u0437'}</span>
          </Text>
          <div lang="ar" className="page">
            <Text className="arabic">
              {'\u0627\u0644\u0637\u0644\u0628\u0627\u062a '}
              <bdi lang="en">Harbor Office</bdi>
            </Text>
            <div lang="en">
              <Text className="latin">Harbor Office</Text>
            </div>
          </div>
        </>,
      ),
    ),
    // Each element that the browser slants, in a language of each script. The emphasis is also in a bold text and in a heading.
    at(
      'id="slant"',
      tags
        .map((tag) => `<div lang="${tag}"><em>a</em><i>a</i><cite>a</cite><dfn>a</dfn><var>a</var><address>a</address><b><em>a</em></b><h2 style="font-weight:600"><i>a</i></h2></div>`)
        .join(''),
    ),
    at('id="parts" lang="en"', '<em>small <span lang="ar">a</span> <span lang="de">a</span></em><p lang="ar">a <em lang="en">a</em> <i class="italic">a</i></p>'),
    at('id="heavy" lang="ja"', ['font-semibold', 'font-bold', 'font-extrabold', 'font-black', 'font-mono-bold', 'font-mono-strong', ''].map((name) => `<p class="${name}">a <em>a</em></p>`).join('')),
    at('id="copy" lang="en"', '<p>one <em>two</em> <i>two</i> <cite>two</cite></p>' + ['ja', 'zh-Hans', 'uz-Arab'].map((lang) => `<div lang="${lang}"><p lang="en">one <em>two</em></p></div>`).join('') + '<p lang="ar-Latn">one <em>two</em></p>' + renderToStaticMarkup(<Prose markdown="one *two*" />)),
    at('class="deep-part" lang="en"', '<em>a <span lang="ar">a <span lang="en">a</span></span></em>'),
    ...['ja', 'uz-Arab'].map((lang) => at(`class="nested" lang="${lang}"`, '<em>a <span lang="en">a <span lang="ko">a</span></span></em>')),
    // The native controls, in a text with a letter spacing. The first two have a text style of their own.
    ...densities.map((d) =>
      at(
        `id="controls-${d}" lang="en" data-density="${d}"`,
        renderToStaticMarkup(
          <div className="text-mono-body">
            <DatePicker label="Start date" locale="ar-EG" defaultValue="2026-10-27" native={false} />
            <DateRangePicker label="Period" locale="ar-EG" defaultValue={{ start: '2026-10-06', end: '2026-10-15' }} container="popover" />
            <section>
              <button type="button" lang="ar">{word}</button>
              <input lang="ar" defaultValue={word} />
              <textarea lang="ar" defaultValue={word} />
              <select lang="ar">
                <optgroup lang="ar" label={word} />
              </select>
              <button type="button" lang="de" id={`german-${d}`}>Heute</button>
              <button type="button" lang="ar" id={`class-${d}`} className="font-mono-code tracking-widest">{word}</button>
            </section>
          </div>,
        ),
      ),
    ),
    '<style>#inline p{font-family:var(--mono-font-family-text)}</style>',
  ].join('')
  ;({ browser, page } = await openPage(body))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

/** The overlays: the code of each one, and the element that opens it. Each one is in an Arabic part of an English page. */
const OVERLAYS: Record<string, { code: string; open?: string; hover?: boolean; narrow?: boolean }> = {
  select: { code: '<Select label={word} native={false} options={options} />', open: '[role=combobox]' },
  combobox: { code: '<Combobox label={word} options={options} container="popover" />', open: '[data-part=open]' },
  'multi-combobox': { code: '<MultiCombobox label={word} options={options} container="popover" />', open: '[data-part=open]' },
  'phone-field': { code: '<PhoneField label={word} locale="ar-EG" container="popover" />' },
  'date-picker': { code: '<DatePicker label={word} native={false} />', open: '[data-part=open]' },
  'date-range-picker': { code: '<DateRangePicker label={word} container="popover" />' },
  dialog: { code: '<Dialog trigger={trigger} title={word} description={word} confirmLabel={word} cancelLabel={word} />' },
  popover: { code: '<Popover trigger={trigger} title={word} description={word}>{word}</Popover>' },
  menu: { code: '<Menu label={word} container="popover" groups={[{ items }]} />' },
  'action-sheet': { code: '<Menu label={word} container="action-sheet" groups={[{ items }]} />' },
  'bottom-sheet': { code: '<BottomSheet trigger={trigger} title={word}>{word}</BottomSheet>' },
  'command-menu': { code: '<CommandMenu trigger={trigger} openKeys="none" groups={[{ label: word, commands: items }]} />' },
  tooltip: { code: '<Tooltip label={word}>{trigger}</Tooltip>', hover: true },
  gallery: { code: '<Gallery title={word} photos={[{ src: photo }, { src: photo }]} messages={{ close: word }} />', open: '[data-part=track] img' },
  'document-viewer': { code: '<DocumentViewer trigger={trigger} name={word} pages={[{ src: photo, alt: word }]} />' },
  'notification-list': { narrow: true, code: '<NotificationBell groups={[{ label: word, items: [{ id: "a", title: word, time: word, dateTime: "2026-11-20" }] }]} onItemOpen={() => {}} />' },
  'rich-text-editor': { narrow: true, code: '<RichTextEditor label={word} />', open: '[data-part=open]' },
  columns: { code: '<ColumnsMenu label={word} columns={[{ id: "a", header: word }]} hidden={[]} onToggle={() => {}} emit={() => {}} />' },
}
const overlayCode = `
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
import { Combobox } from '@monorithm/react/components/combobox'
import { CommandMenu } from '@monorithm/react/components/command-menu'
import { ColumnsMenu } from '@monorithm/react/components/data-table/data-table.columns'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { Dialog } from '@monorithm/react/components/dialog'
import { DocumentViewer } from '@monorithm/react/components/document-viewer'
import { Gallery } from '@monorithm/react/components/gallery'
import { Menu } from '@monorithm/react/components/menu'
import { NotificationBell } from '@monorithm/react/components/notification-list'
import { RichTextEditor } from '@monorithm/react/components/rich-text-editor'
import { MultiCombobox } from '@monorithm/react/components/multi-combobox'
import { PhoneField } from '@monorithm/react/components/phone-field'
import { Popover } from '@monorithm/react/components/popover'
import { Select } from '@monorithm/react/components/select'
import { Tooltip } from '@monorithm/react/components/tooltip'
const word = ${JSON.stringify(word)}
const trigger = <button type="button">{word}</button>
const photo = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="500"/%3E'
const options = [{ value: 'a', label: word }, { value: 'b', label: word + ' 2' }]
const items = [{ id: 'a', label: word, onSelect: () => {} }]
const cells = {
  ${Object.entries(OVERLAYS).map(([id, { code }]) => `'${id}': ${code},`).join('\n  ')}
  english: <Combobox label="Names" container="popover" options={[{ value: 'a', label: word, lang: 'ar' }, { value: 'b', label: 'Harbor Office' }]} />,
  dates: <DateRangePicker label="Period" locale="ar-EG" today="2026-10-28" defaultValue={{ start: '2026-10-06', end: '2026-10-15' }} container="popover" />,
}
`

const em = async (selector: string) => (Number.parseFloat(await style(page, selector, 'letter-spacing')) || 0) / Number.parseFloat(await style(page, selector, 'font-size'))

describe('The type scale in Chrome', () => {
  it('text/letter-spacing: each text style in the two densities; a page with no language is Latin', async () => {
    for (const d of densities) expect(await measure(`#scale-${d}`), d).toEqual(expected('latin', d))
  })

  it.each(densities)('text/letter-spacing: the class of a text style sets the line height and the letter spacing (%s)', async (d) => {
    for (const [l, group] of [['en', 'latin'], ['ar', 'arabic']] as const) {
      const all = expected(group, d)
      expect(await measure(`#class-${l}-${d}`), l).toEqual(Object.fromEntries(variants.map((v) => [v, all[v]])))
    }
  })

  it.each(densities)('text/letter-spacing: a text in the code font has 0, also in a text with a letter spacing (%s)', async (d) => {
    const root = `#parts-${d}`
    for (const part of ['[data-mono=document-row] [data-part=page]', '[data-mono=prose] code', '[data-part=hint]', 'p > kbd:nth-child(1)', 'p > kbd:nth-child(2)', 'p > kbd:nth-child(3)'])
      expect(await style(page, `${root} ${part}`, 'letter-spacing'), part).toMatch(/^(normal|0px)$/)
  })

  it.each(densities)('text/letter-spacing: the parts with a size of their own have the letter spacing of their style (%s)', async (d) => {
    const root = `#parts-${d}`
    expect(await em(`${root} [data-mono=switch] > span > span:nth-child(1)`)).toBeCloseTo(-0.02, 4)
    expect(await em(`${root} [data-mono=switch] [data-part=help]`)).toBeCloseTo(-0.01, 4)
    expect(await em(`${root} [role=tab]`)).toBeCloseTo(-0.01, 4)
    expect(await em(`${root} textarea`)).toBeCloseTo(-0.02, 4)
  })

  it.each(densities)('text/scripts: the language tag selects the letter spacing and the line height of each style (%s)', async (d) => {
    for (const [i, tag] of tags.entries()) expect(await measure(`#tag-${d}-${i}`), `lang="${tag}"`).toEqual(expected(TAGS[tag] as Group, d))
  })

  it('text/scripts: the line heights of the body text are the numbers of the language', async () => {
    const body = async (tag: string) => Promise.all(densities.map(async (d) => (await measure(`#tag-${d}-${tags.indexOf(tag)}`)).body[1]))
    for (const tag of ['en', 'ru', 'el']) expect(await body(tag), tag).toEqual([20, 22])
    for (const tag of ['ar', 'hi', 'bn', 'th']) expect(await body(tag), tag).toEqual([24, 28])
    expect(await body('he')).toEqual([22, 24])
    for (const tag of ['zh', 'ja', 'ko']) expect(await body(tag), tag).toEqual([22, 26])
  })

  it.each(densities)('text/scripts: the language and the density can be on the outer or on the inner element (%s)', async (d) => {
    for (const [l, group] of Object.entries(PARTS)) {
      expect(await measure(`#lang-density-${l}-${d}`), `the density ${d} in lang="${l}"`).toEqual(expected(group, d))
      expect(await measure(`#density-lang-${l}-${d}`), `lang="${l}" in the density ${d}`).toEqual(expected(group, d))
    }
    expect(await measure('#deep')).toEqual(expected('cjk', 'pointer'))
  })

  it('text/scripts: with no density attribute, a coarse pointer gives the line heights of touch, and an element can change them', async () => {
    const css = buildCss()
    const context = await browser.newContext({ hasTouch: true, isMobile: true })
    const phone = await context.newPage()
    try {
      for (const [lang, group] of [['ar', 'arabic'], ['en', 'latin']] as const) {
        await phone.setContent(
          `<!doctype html><html lang="${lang}"><head><style>${css}</style></head><body>${at('id="root"', probes)}${at('id="inner" data-density="pointer"', probes)}${at('id="ja" lang="ja"', probes)}</body></html>`,
        )
        expect(await measure('#root', phone), lang).toEqual(expected(group, 'touch'))
        expect(await measure('#inner', phone), lang).toEqual(expected(group, 'pointer'))
        expect(await measure('#ja', phone), lang).toEqual(expected('cjk', 'touch'))
      }
    } finally {
      await context.close()
    }
  })

  it('text/scripts: Inter is the first font, then the font of the script, then the font of the system', async () => {
    const family = async (tag: string) => (await style(page, `#tag-pointer-${tags.indexOf(tag)} p`, 'font-family')).replaceAll('"', '')
    const fonts = {
      en: 'Inter, system-ui, sans-serif', ru: 'Inter, system-ui, sans-serif', el: 'Inter, system-ui, sans-serif', ta: 'Inter, system-ui, sans-serif',
      'ug-Cyrl': 'Inter, system-ui, sans-serif', 'ar-Latn': 'Inter, system-ui, sans-serif', 'sa-Telu': 'Inter, system-ui, sans-serif',
      ar: 'Inter, Noto Sans Arabic, system-ui, sans-serif', 'uz-Arab': 'Inter, Noto Sans Arabic, system-ui, sans-serif',
      he: 'Inter, Noto Sans Hebrew, system-ui, sans-serif', hi: 'Inter, Noto Sans Devanagari, system-ui, sans-serif',
      bn: 'Inter, Noto Sans Bengali, system-ui, sans-serif', th: 'Inter, Noto Sans Thai, system-ui, sans-serif',
      zh: 'Inter, Noto Sans SC, system-ui, sans-serif', 'zh-Hant': 'Inter, Noto Sans TC, system-ui, sans-serif', 'zh-TW': 'Inter, Noto Sans TC, system-ui, sans-serif',
      ja: 'Inter, Noto Sans JP, system-ui, sans-serif', ko: 'Inter, Noto Sans KR, system-ui, sans-serif',
    }
    for (const [tag, value] of Object.entries(fonts)) expect(await family(tag), tag).toBe(value)
  })

  it('text/scripts: a part of a text with its own language has no letter spacing if its script has none', async () => {
    const spacing = (selector: string) => style(page, `#inline ${selector}`, 'letter-spacing')
    expect(await em('#inline .english')).toBeCloseTo(-0.02, 4)
    expect(await spacing('.english [lang=ar]')).toMatch(/^(normal|0px)$/)
    expect(await spacing('.english [lang=ru]')).toMatch(/^(normal|0px)$/)
    expect(await spacing('.english [lang=de]')).toBe(await spacing('.english'))
    expect(await style(page, '#inline .english [lang=ar]', 'font-family')).toContain('Noto Sans Arabic')
    // A Latin text in an Arabic page has the values of Latin again.
    expect(await spacing('.arabic')).toMatch(/^(normal|0px)$/)
    expect(await style(page, '#inline .arabic', 'line-height')).toBe('24px')
    expect(await em('#inline .latin')).toBeCloseTo(-0.02, 4)
    expect(await style(page, '#inline .latin', 'line-height')).toBe('20px')
  })

  it('text/emphasis: no text is slanted in a script with no italic form, and its emphasis has the strong weight', async () => {
    const look = (selector: string) => page.locator(selector).evaluateAll((all) => all.map((el) => [getComputedStyle(el).fontStyle, getComputedStyle(el).fontWeight].join(' ')))
    // Devanagari, Bengali, and Thai have the line heights of Arabic, and they have an italic form.
    const upright = (tag: string) => ['arabic', 'hebrew', 'cjk'].includes(TAGS[tag] as Group) && !/^(hi|bn|th)\b/.test(tag)
    for (const [i, tag] of tags.entries()) {
      const [form, weight] = upright(tag) ? ['normal', 500] : ['italic', 400]
      expect(await look(`#slant > :nth-child(${i + 1}) :is(em, i, cite, dfn, var, address)`), `lang="${tag}"`).toEqual([weight, weight, 400, 400, 400, 400, 700, 600].map((w) => `${form} ${w}`))
    }
  })

  it('text/emphasis: the language of each part decides, and a class of the app is stronger', async () => {
    const look = (selector: string) => page.locator(selector).evaluateAll((all) => all.map((el) => [getComputedStyle(el).fontStyle, getComputedStyle(el).fontWeight].join(' ')))
    expect(await look('#parts > em, #parts > em > span')).toEqual(['italic 400', 'normal 500', 'italic 400'])
    expect(await look('#parts > p em, #parts > p i')).toEqual(['italic 400', 'italic 500'])
    expect(await look('.nested *')).toEqual([1, 2].flatMap(() => ['normal 500', 'italic 500', 'normal 500']))
    // An English part of an Arabic part of an English emphasis.
    expect(await look('.deep-part *')).toEqual(['italic 400', 'normal 500', 'italic 500'])
  })

  it('text/emphasis: in a text that a class makes bold, the emphasis is not lighter than the text', async () => {
    const weights = await page.locator('#heavy em').evaluateAll((all) => all.map((el) => [el.parentElement as Element, el].map((e) => Number(getComputedStyle(e).fontWeight))))
    expect(weights).toEqual([[600, 600], [700, 700], [800, 800], [900, 900], [600, 600], [500, 500], [400, 500]])
  })

  it('text/emphasis: an app that has a look of its own for an emphasis keeps it, also with a rule before the tokens', async () => {
    const own = await browser.newPage()
    const reset = '@layer theme, base, components, utilities; @layer base { :where(em, i, cite, address) { font-style: normal; font-weight: 600 } }'
    await own.setContent(`<!doctype html><style>${reset}</style><style>${buildCss()}</style>${['en', 'ja'].map((lang) => `<p lang="${lang}"><em>a</em> <i>a</i> <cite>a</cite></p>`).join('')}`)
    expect(await own.locator('p > *').evaluateAll((all) => all.map((el) => [getComputedStyle(el).fontStyle, getComputedStyle(el).fontWeight].join(' ')))).toEqual(Array(6).fill('normal 600'))
    await own.close()
  })

  it('text/emphasis: the app can make the emphasis upright in an English part of a Chinese page, also with a rule in a layer before the base', async () => {
    const own = await browser.newPage()
    const app = '@layer icons, theme, base, components, utilities; @layer icons { .icon { font-style: normal } }'
    const parts = `<p lang="en">a <em>a</em> <i class="icon">a</i></p>${renderToStaticMarkup(<Prose><p lang="en">a <em className="not-italic">a</em> <em style={{ fontStyle: 'normal' }}>a</em></p></Prose>)}`
    const css = buildCss()
    for (const lang of ['zh-Hans', 'zh-Hant-TW', 'ja']) {
      await own.setContent(`<!doctype html><html lang="${lang}"><style>${app}</style><style>${css} .not-italic { font-style: normal }</style>${parts}`)
      expect([lang, ...(await own.locator('em, i').evaluateAll((all) => all.map((el) => getComputedStyle(el).fontStyle)))]).toEqual([lang, 'italic', 'normal', 'normal', 'normal'])
    }
    await own.close()
  })

  it('text/emphasis: a class of the app for one property wins over its class for a component, also when the tokens come first', async () => {
    const own = await browser.newPage()
    // The first line is the first line of Tailwind.
    const app = '@layer theme, base, components, utilities; @layer utilities { .p-4 { padding: 16px } } @layer components { .btn { padding: 1px } }'
    const tokens = fs.readFileSync('src/tokens/tokens.css', 'utf8')
    for (const sheets of [[app, tokens], [tokens, app]]) {
      await own.setContent(`<!doctype html><html lang="en">${sheets.map((css) => `<style>${css}</style>`).join('')}<button class="btn p-4">Save</button>`)
      expect(await style(own, '.btn', 'padding-top')).toBe('16px')
    }
    await own.close()
  })

  it('text/copy: a copied italic word is also italic in a different application, and an English part of a Japanese, Chinese, or Uzbek page too', async () => {
    const command = process.platform === 'darwin' ? 'Meta' : 'Control'
    await page.bringToFront()
    await page.evaluate(() => {
      const range = document.createRange()
      range.selectNodeContents(document.getElementById('copy') as Element)
      getSelection()?.removeAllRanges()
      getSelection()?.addRange(range)
    })
    await page.keyboard.press(`${command}+c`)
    // The other application: an empty text with no CSS.
    const other = await browser.newPage()
    await other.setContent('<div contenteditable style="min-height:40px"></div>')
    await other.locator('div').click()
    await other.keyboard.press(`${command}+v`)
    await other.waitForFunction(() => document.body.textContent?.match(/two/g)?.length === 8)
    const looks = await other.evaluate(() => {
      const [out, walker] = [[] as string[], document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)]
      while (walker.nextNode()) if (walker.currentNode.textContent?.includes('two')) out.push(getComputedStyle(walker.currentNode.parentElement as Element).fontStyle)
      return out
    })
    await other.close()
    expect(looks).toEqual(Array(8).fill('italic'))
  })

  it('text/copy: no rule for an emphasis is on an element in a language with an italic form', async () => {
    // A browser writes each rule of an element into a copied text.
    const found = await page.evaluate(() => {
      const inRules = (list: CSSRuleList): string[] =>
        [...list].flatMap((rule) => (rule instanceof CSSStyleRule && rule.selectorText.includes(':lang(') ? rule.selectorText : 'cssRules' in rule ? inRules((rule as CSSGroupingRule).cssRules) : []))
      const selectors = [...document.styleSheets].flatMap((sheet) => inRules(sheet.cssRules))
      const parts = [...document.querySelectorAll('#slant > *, #copy > :not(div, [lang]), #copy > :is([lang=ja], [lang=zh-Hans]) > p')]
      return parts.filter((part) => [part, ...part.querySelectorAll('*')].some((el) => selectors.some((s) => el.matches(s)))).map((el) => el.getAttribute('lang'))
    })
    expect(found).toEqual(expect.arrayContaining(['ar', 'he', 'zh-Hant', 'ja', 'ko', 'uz-Arab', 'uz-AF']))
    expect(['', null, 'en', 'EN-gb', 'de', 'vi', 'sr-Latn', 'sr', 'ru', 'el', 'ta', 'ka', 'hi', 'bn', 'th'].filter((lang) => found.includes(lang))).toEqual([])
  })

  it('text/scripts: no text of a component in an Arabic page has a letter spacing, and a field of many lines has its line height', async () => {
    for (const d of densities) {
      const spaced = await page.locator(`#arabic-${d}`).evaluate((root) => [...root.querySelectorAll('*')].filter((el) => !['normal', '0px'].includes(getComputedStyle(el).letterSpacing)).map((el) => el.outerHTML.slice(0, 80)))
      expect(spaced).toEqual([])
      expect(await style(page, `#arabic-${d} textarea`, 'line-height')).toBe(d === 'pointer' ? '24px' : '28px')
      // In Latin, the line height of the contract stays: 1.45 times the text.
      expect(Number.parseFloat(await style(page, `#parts-${d} textarea`, 'line-height'))).toBeCloseTo(d === 'pointer' ? 20.3 : 23.2, 1)
      expect(await style(page, `#arabic-${d} [data-mono=switch] [data-part=help]`, 'line-height')).toBe(d === 'pointer' ? '20px' : '24px')
      expect(await style(page, `#parts-${d} [data-mono=switch] [data-part=help]`, 'line-height')).toBe(d === 'pointer' ? '16px' : '20px')
    }
  })

  it.each(densities)('text/scripts: a native control with its own language has the font and the letter spacing of its script (%s)', async (d) => {
    const root = `#controls-${d}`
    for (const control of ['[data-mono=date-picker] input', 'section > button', 'section > input', 'textarea', 'select', 'optgroup']) {
      expect(await style(page, `${root} ${control}`, 'letter-spacing'), control).toMatch(/^(normal|0px)$/)
      expect(await style(page, `${root} ${control}`, 'font-family'), control).toContain('Noto Sans Arabic')
    }
    // A Latin control keeps the values of the text around it, and a class wins.
    expect(await style(page, `#german-${d}`, 'letter-spacing')).toBe(await style(page, `${root} > div`, 'letter-spacing'))
    expect(await style(page, `#class-${d}`, 'font-family')).toContain('JetBrains Mono')
    expect(await em(`#class-${d}`)).toBeCloseTo(0.1, 4)
  })

  it.each(densities)('text/scripts: the dates of a locale have the line height of its script in a Latin page (%s)', async (d) => {
    const root = `#controls-${d}`
    const height = d === 'pointer' ? '24px' : '28px'
    expect(await style(page, `${root} [data-mono=date-picker] input`, 'line-height')).toBe(height)
    expect(await style(page, `${root} [data-mono=date-range-picker] bdi`, 'line-height')).toBe(height)
    expect(await style(page, `${root} [data-mono=date-range-picker] bdi`, 'letter-spacing')).toMatch(/^(normal|0px)$/)
  })
})

describe('The type scale of an overlay in Chrome', () => {
  let client: Client
  beforeAll(async () => {
    const arabic = Object.keys(OVERLAYS).map((id) => [id, 'data-cell lang="ar" dir="rtl" data-density="pointer"'])
    const cells = Object.fromEntries([...arabic, ...['english', 'dates'].map((id) => [id, 'data-cell lang="en" data-density="pointer"'])])
    client = await openClient(cells, overlayCode, '<style>body{font-family:var(--mono-font-family-text)}</style>')
  }, 60_000)
  afterAll(async () => {
    await client?.browser.close()
  })

  /** The texts out of the cells, thus in a portal: the language, the letter spacing, and the font of each one. A key cap has the code font. */
  const texts = (on: Page) =>
    on.evaluate(() => {
      const out: { text: string; lang?: string; spacing: string; arabic: boolean; line: number; size: number }[] = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const el = walker.currentNode.parentElement as HTMLElement
        const root = [...document.body.children].find((child) => child.contains(el))
        if (!walker.currentNode.nodeValue?.trim() || !root || root.matches('[data-cell], script, style') || !el.getClientRects().length) continue
        const s = getComputedStyle(el)
        out.push({ text: walker.currentNode.nodeValue, lang: el.closest<HTMLElement>('[lang]')?.lang, spacing: s.letterSpacing, arabic: /Noto Sans Arabic|JetBrains Mono/.test(s.fontFamily), line: Number.parseFloat(s.lineHeight), size: Number.parseFloat(s.fontSize) })
      }
      return out
    })

  it.each(Object.entries(OVERLAYS))('text/scripts: an overlay from an Arabic part of an English page has the values of Arabic (%s)', async (id, { open, hover, narrow }) => {
    const on = await client.open()
    try {
      if (narrow) await on.setViewportSize({ width: 390, height: 844 })
      await on.evaluate(() => document.documentElement.setAttribute('lang', 'en'))
      const trigger = on.locator(`#${id} ${open ?? 'button'}`).first()
      await (hover ? trigger.hover() : trigger.click())
      await expect.poll(async () => (await texts(on)).length, { timeout: 5000 }).toBeGreaterThan(0)
      const found = await texts(on)
      for (const t of found) expect(t, t.text).toMatchObject({ spacing: expect.stringMatching(/^(normal|0px)$/), arabic: true })
      for (const t of found) expect(t.lang, t.text).toMatch(/^ar/)
      // The line heights of Arabic: 24 px for body and title-3, 20 px for small, and 18 px for caption. The action sheet
      // and the full screen of the editor always have the touch density: 28 px for body and title-3.
      const lines: Record<number, number> = ['action-sheet', 'rich-text-editor'].includes(id) ? { 17: 28, 16: 28, 14: 24 } : { 16: 24, 14: 24, 13: 20, 12: 18 }
      const arabic = found.filter((t) => t.text.includes(word))
      if (arabic.length) expect(arabic.map((t) => [t.size, t.line])).toEqual(arabic.map((t) => [t.size, lines[t.size]]))
    } finally {
      await on.close()
    }
  })

  it('text/scripts: the summary of a period has the line height of the script of its dates, and the field keeps its height', async () => {
    const on = await client.open()
    try {
      await on.click('#dates button')
      await on.waitForSelector('[data-part=summary] bdi')
      expect(await style(on, '[data-part=summary] bdi[lang]', 'line-height')).toBe('18px')
      expect(await style(on, '[data-part=summary] bdi[lang]', 'letter-spacing')).toMatch(/^(normal|0px)$/)
      expect(await style(on, '#dates button', 'height')).toBe('32px')
    } finally {
      await on.close()
    }
  })

  it('text/scripts: an option with its own language has the line height of its script', async () => {
    const on = await client.open()
    try {
      await on.click('#english [data-part=open]')
      await on.waitForSelector('[data-part=name][lang=ar]')
      expect(await style(on, '[data-part=name][lang=ar]', 'line-height')).toBe('24px')
      expect(await style(on, '[data-part=name][lang=ar]', 'letter-spacing')).toMatch(/^(normal|0px)$/)
      expect(await style(on, '[data-part=name]:not([lang])', 'line-height')).toBe('20px')
    } finally {
      await on.close()
    }
  })
})

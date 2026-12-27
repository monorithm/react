// The emitter of @monorithm/react. It reads only the intermediate form (IR) of the language: ir/<version>/ of the
// installed @monorithm/design, at the version of that package. It writes:
//   src/tokens/tokens.css   the CSS custom properties: --mono-<token path>, for each context of the axes and for each script
//   src/tokens/theme.css    the Tailwind 4 theme: the utility names of the tokens, mapped to the custom properties
//   src/tokens/values.ts    the plain values as TypeScript, for an app that reads the tokens
//   src/tokens/numbers.ts   one constant for each time, curve, spring, space, and breakpoint, for the code of the components
//   src/icons/index.ts      one component for each icon, on createIcon
//   src/icons/grid.ts       the grid and the stroke of the icons
//   src/lib/feedback/table.ts    the haptic and the sound of each moment, with their rules
//   src/lib/feedback/sounds.ts   the parameters of the sounds. Only the sound engine loads them
//
//   node emit/emit.ts           write the files
//   node emit/emit.ts --check   fail if the IR does not match the checksums of its manifest, or if a committed file
//                               differs from the output (the drift check of CI)
//
// The axes: an explicit data-theme or data-density attribute wins. With no attribute, the media query of the system
// selects the context: prefers-color-scheme for the theme, pointer: coarse for the density. The first context of an
// axis in axes.json of the IR is the fallback (dark, pointer).
//
// The scripts: the lang attribute selects the script of a text. It changes the letter spacing, the line height, the font,
// and the form of an emphasis. Read scriptCss.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const DESIGN = path.join(ROOT, 'node_modules', '@monorithm', 'design')
/** The language version: the version of the installed @monorithm/design. */
export const LANGUAGE = (JSON.parse(fs.readFileSync(path.join(DESIGN, 'package.json'), 'utf8')) as { version: string }).version
/** The IR of that version. */
export const IR_DIR = path.join(DESIGN, 'ir', LANGUAGE)

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }
interface Entry {
  type: string
  description?: string
  value?: Json
  axes?: string[]
  values?: Record<string, Json>
  extensions?: Record<string, Json>
}

interface IconEntry {
  name: string
  mirror: string
  meaning: string
  path: string
  rtlPath?: string
  cut?: string
  fill?: boolean
}

interface FeedbackEntry {
  moments: Record<string, { haptic: Json; sound: string | null }>
  ring: Json
  haptics: { minGapMs: number; patterns: Record<string, { priority: number; gapMs: number; web: { cycle: number[]; cycles: number } | null }> }
  sounds: {
    fadeMs: number
    voice: Json
    rooms: Record<string, Json>
    sounds: Record<
      string,
      { meaning: string; level: string; priority: number; gapMs: number; once?: boolean; cycleMs?: number; room: string; notes: { t: number; d: number; line?: string }[]; [k: string]: unknown }
    >
  }
}

interface Script {
  id: string
  name: string
  code: string
  languages: string[]
  tags?: string[]
  font: string
  letterSpacing: boolean
  italic: boolean
  lineHeight: { scale: number; pointer: number; touch: number }
}

export interface Scripts {
  round: number
  scripts: Script[]
  other: { codes: string[]; languages: string[]; tags?: string[] }
}

const ir = (file: string): Json => JSON.parse(fs.readFileSync(path.join(IR_DIR, file), 'utf8'))
const cssName = (p: string): string => `--mono-${p.replace(/\./g, '-')}`

/** The position of a damped spring from 0 to 1 at the time t (s), for the stiffness k, the damping c, and the mass m. */
export function springAt(t: number, k: number, c: number, m: number): number {
  const w0 = Math.sqrt(k / m)
  const z = c / (2 * Math.sqrt(k * m))
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z)
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t))
  }
  if (Math.abs(z - 1) < 1e-9) return 1 - Math.exp(-w0 * t) * (1 + w0 * t)
  const r1 = -w0 * (z - Math.sqrt(z * z - 1))
  const r2 = -w0 * (z + Math.sqrt(z * z - 1))
  return 1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2)
}

/** A spring as a CSS linear() curve: 33 samples over the settle time of the token. The last sample is exactly 1. */
export function springLinear(spring: { stiffness: number; damping: number; mass: number }, ms: number): string {
  const n = 32
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const v = i === n ? 1 : springAt(((ms / 1000) * i) / n, spring.stiffness, spring.damping, spring.mass)
    pts.push(Number(v.toFixed(4)).toString())
  }
  return `linear(${pts.join(', ')})`
}

/** The line height of a style in a script: the scale, then up to the next multiple of round. The scale 1 changes nothing. */
export const scaledLine = (lineHeight: number, scale: number, round: number): number =>
  // The small number removes the error of the binary fractions, for example 20 * 1.1 = 22.000000000000004.
  scale === 1 ? lineHeight : Math.ceil((lineHeight * scale) / round - 1e-9) * round

const GENERIC_FAMILIES = new Set(['serif', 'sans-serif', 'monospace', 'system-ui', 'ui-monospace', 'ui-sans-serif'])

/** The CSS form of a plain value. A spring gives two properties: the curve and its duration. */
const round6 = (n: number): string => String(Number(n.toFixed(6)))
const ratio = (name: string): number => (ir('canonical.json') as unknown as Record<string, { value: number }>)[`ratio.${name}`]?.value as number

/**
 * A length of the text: a font size or a line height. It follows the text size that the user sets in the browser, thus it is in
 * rem: 1 rem is 16 px at 100 %. A title follows only a part of the change (ratio.title-growth), and it is never smaller than the
 * body text. The text of a bar with a fixed place stops at a maximum (ratio.bar-text-max). A space and a radius stay in px.
 */
export function textLength(p: string, px: number | string, inBar = false): string {
  const style = p.split('.').slice(1).join('.')
  const growth = /^(title-\d+|display)$/.test(style) ? ratio('title-growth') : 1
  if (inBar && growth < 1) return `max(${px} * min(${round6(1 - growth)}px + ${round6(growth / 16)}rem, ${ratio('bar-text-max')}px), var(${cssName(`${p.split('.')[0]}.body`)}))`
  const times = (n: number, unit: string): string => (typeof px === 'number' ? `${round6(px * n)}${unit}` : `${px} * ${round6(n)}${unit}`)
  if (inBar || style === 'tab-label') return typeof px === 'number' ? `min(${times(1 / 16, 'rem')}, ${times(ratio('bar-text-max'), 'px')})` : `calc(${px} * min(${round6(1 / 16)}rem, ${ratio('bar-text-max')}px))`
  if (growth < 1) {
    const own = typeof px === 'number' ? `${times(1 - growth, 'px')} + ${times(growth / 16, 'rem')}` : `${px} * (${round6(1 - growth)}px + ${round6(growth / 16)}rem)`
    return `max(${own}, var(${cssName(`${p.split('.')[0]}.body`)}))`
  }
  return typeof px === 'number' ? times(1 / 16, 'rem') : `calc(${times(1 / 16, 'rem')})`
}

function css(p: string, e: Entry, value: Json): [string, string][] {
  switch (e.type) {
    case 'color': {
      const c = value as { hex: string; srgb: number[]; alpha: number }
      if (c.alpha === 1) return [[cssName(p), c.hex]]
      const [r, g, b] = c.srgb.map((x) => Math.round(x * 255))
      return [[cssName(p), `rgb(${r} ${g} ${b} / ${c.alpha})`]]
    }
    case 'dimension':
    case 'duration': {
      const d = value as { value: number; unit: string }
      return [[cssName(p), p.startsWith('font-size.') ? textLength(p, d.value) : `${d.value}${d.unit}`]]
    }
    case 'number':
      // DTCG has no em: the letter spacing is a number, a multiple of the font size.
      return [[cssName(p), p.startsWith('letter-spacing.') ? `${value}em` : String(value)]]
    case 'fontWeight':
      return [[cssName(p), String(value)]]
    case 'fontFamily':
      // A generic family, for example monospace or system-ui, has no quotes in CSS.
      return [[cssName(p), (value as string[]).map((f) => (GENERIC_FAMILIES.has(f) ? f : `'${f}'`)).join(', ')]]
    case 'cubicBezier':
      return [[cssName(p), `cubic-bezier(${(value as number[]).join(', ')})`]]
    case 'shadow': {
      // A shadow is one layer or a list of layers. CSS writes the layers with commas, the first layer on top.
      type Layer = Record<string, { value: number; unit: string }> & { color: { srgb: number[]; alpha: number } }
      const layer = (s: Layer): string => {
        const [r, g, b] = s.color.srgb.map((x) => Math.round(x * 255))
        const dim = (k: string): string => `${s[k]?.value}${s[k]?.unit}`
        return `${dim('offsetX')} ${dim('offsetY')} ${dim('blur')} ${dim('spread')} rgb(${r} ${g} ${b} / ${s.color.alpha})`
      }
      const layers = (Array.isArray(value) ? value : [value]) as unknown as Layer[]
      return [[cssName(p), layers.map(layer).join(', ')]]
    }
    case 'transition': {
      const t = value as { duration: { value: number; unit: string }; timingFunction: number[] }
      const spring = (e.extensions?.['dev.monorithm'] as { spring?: { stiffness: number; damping: number; mass: number } } | undefined)?.spring
      const curve = spring ? springLinear(spring, t.duration.value) : `cubic-bezier(${t.timingFunction.join(', ')})`
      return [
        [cssName(p), curve],
        [`${cssName(p)}-duration`, `${t.duration.value}${t.duration.unit}`],
      ]
    }
    default:
      throw new Error(`The emitter does not know the type ${e.type} (${p})`)
  }
}

/** A color with an alpha on an opaque color, as one opaque color. */
export const onColor = (top: { srgb: number[]; alpha: number }, ground: { srgb: number[] }): string =>
  `#${top.srgb.map((x, i) => Math.round((x * top.alpha + (ground.srgb[i] as number) * (1 - top.alpha)) * 255).toString(16).padStart(2, '0')).join('')}`

const block = (selector: string, decls: [string, string][], indent = ''): string =>
  decls.length ? `${indent}${selector} {\n${decls.map(([k, v]) => `${indent}  ${k}: ${v};`).join('\n')}\n${indent}}\n` : ''

/** A selector list, with some selectors on each line. */
const lines = (selectors: string[]): string => {
  const out: string[] = []
  for (const s of selectors) {
    if (out.length && `${out.at(-1)} ${s},`.length <= 160) out[out.length - 1] += ` ${s},`
    else out.push(`${s},`)
  }
  return out.join('\n').slice(0, -1)
}

/**
 * The selectors of a script. A language has the specificity (0,1,0). A region and the subtag of the script have (0,2,0),
 * thus they win over the language in each order of the rules: sr-Latn is Latin, and uz-AF is Arabic. The digits of a tag
 * can have the same code as a script, but they do not change the script: ar-u-nu-latn is an Arabic text with Latin digits.
 */
const scriptSelectors = ({ codes, languages, tags = [] }: { codes: string[]; languages: string[]; tags?: string[] }): string[] => [
  ...languages.map((l) => `[lang|='${l}' i]`),
  ...tags.map((t) => `[lang][lang|='${t}' i]`),
  ...codes.flatMap((c) => [`[lang$='-${c}' i]:not([lang$='-nu-${c}' i])`, `[lang*='-${c}-' i]:not([lang*='-nu-${c}-' i])`]),
]

const TOUCH = '--mono-density-touch'
const SOFT_ON_SURFACE = '--mono-danger-soft-on-surface'
/** The px of a text: one px at the usual text size. A size of text in the geometry of a contract is a multiple of it. In a bar, it stops. */
const TEXT_UNIT = '--mono-text-unit'

/**
 * The rules of the scripts. A custom property that a script changes is declared again on each element with a lang attribute,
 * thus a part in a different language is correct at each depth.
 *
 * The line height changes with the script and with the density, and each of the two can be on the outer element. No selector
 * can tell which one is nearer. Thus the lang attribute and the density set only numbers (0 or 1) that inherit, and a calc()
 * on each of these elements selects the line height from the two. It needs no new function of CSS.
 */
function scriptCss({ scripts, other, round }: Scripts, canonical: Record<string, Entry>, bars: string[]): string {
  const entries = (group: string): [string, Entry][] => Object.entries(canonical).filter(([p]) => p.startsWith(`${group}.`))
  const latin = scripts.find((s) => s.code === 'Latn') as Script
  const families = canonical['font-family.text'] as Entry
  const family = (font: string): [string, string][] => {
    const [first, ...rest] = families.value as string[]
    return css('font-family.text', families, [...new Set([first as string, font, ...rest])])
  }
  // One number for each scale. Its name is the first script with that scale: Devanagari has the number of Arabic.
  const scales = new Map<number, string>()
  for (const { id, lineHeight } of scripts) if (lineHeight.scale !== 1 && !scales.has(lineHeight.scale)) scales.set(lineHeight.scale, `--mono-script-${id}`)
  const numbers = (scale: number): [string, string][] => [...scales].map(([s, name]) => [name, s === scale ? '1' : '0'])
  const strong = `var(${cssName('font-weight.strong')})`
  const emphasis = (italic: boolean): [string, string][] => [['--mono-lang-font-style', italic ? 'initial' : 'normal'], ['--mono-lang-emphasis', italic ? 'initial' : strong]]
  const spacing = (on: boolean): [string, string][] => entries('letter-spacing').flatMap(([p, e]) => css(p, e, on ? (e.value ?? null) : 0))

  let out = '\n/* The scripts. A page with no lang attribute, and a language that is not in a list below, get the values of Latin. */\n'
  out += block(`:root, [lang],\n${lines(scriptSelectors({ codes: [latin.code], languages: [], tags: latin.tags }))}`, [
    ...spacing(true),
    ...family(latin.font),
    ...numbers(1),
    ['--mono-lang-letter-spacing', 'initial'],
    ['--mono-lang-font', 'initial'],
    ...emphasis(true),
  ])
  const groups = [...scripts.filter((s) => s !== latin).map((s) => ({ ...s, codes: [s.code] })), other]
  out += '/* Each other script has no letter spacing. */\n'
  out += block(lines(groups.flatMap(scriptSelectors)), [...spacing(false), ...family(latin.font), ...numbers(1), ['--mono-lang-letter-spacing', '0'], ['--mono-lang-font', 'initial'], ...emphasis(true)])
  for (const s of scripts.filter(({ font, italic, lineHeight }) => font !== latin.font || !italic || lineHeight.scale !== 1))
    out += `/* ${s.name} */\n${block(lines(scriptSelectors({ ...s, codes: [s.code] })), [...family(s.font), ...numbers(s.lineHeight.scale), ['--mono-lang-font', 'var(--mono-font-family-text)'], ...(s.italic ? [] : emphasis(false))])}`

  const line = (px: number): string => [`${px}`, ...[...scales].map(([scale, name]) => `${scaledLine(px, scale, round) - px} * var(${name})`)].join(' + ')
  out += '\n/* The line height of each style, from the density and the script of the element. */\n'
  const at = (e: Entry, density: string): number => ((e.values?.[`density=${density}`] ?? e.value) as { value: number }).value
  const ofDensity = (e: Entry, value: (px: number) => string): string => `((1 - var(${TOUCH})) * ${value(at(e, 'pointer'))} + var(${TOUCH}) * ${value(at(e, 'touch'))})`
  const lineHeights = (inBar: boolean) => entries('line-height').map(([p, e]): [string, string] => [cssName(p), textLength(p, ofDensity(e, (px) => `(${line(px)})`), inBar)])
  out += block(':root, [lang], [data-density]', lineHeights(false))
  // A part of the bar with a language or a density of its own declares the lengths again, thus it is in the rule.
  out += '\n/* All the text of a bar with a fixed place stops at a maximum, and the content of the screen continues to grow. */\n'
  out += block(bars.map((id) => `[data-mono='${id}']`).join(', '), [[TEXT_UNIT, `min(${round6(1 / 16)}rem, ${ratio('bar-text-max')}px)`]])
  out += block(
    lines(bars.flatMap((id) => ['', ' [lang]', ' [data-density]'].map((part) => `[data-mono='${id}']${part}`))),
    [...entries('font-size').map(([p, e]): [string, string] => [cssName(p), textLength(p, ofDensity(e, String), true)]), ...lineHeights(true)].filter(([name]) => !name.endsWith('-tab-label')),
  )
  // A part of a text, for example a span with a lang attribute, has no text style of its own. It gets no letter spacing
  // from the text around it if its script has none, and it gets the font of its script. A class of the app wins.
  // The reset of Tailwind gives a native control the font and the letter spacing of its parent, with the specificity of an
  // element name. Thus the rule names each of these elements: with the same specificity, the later rule wins.
  const part = [':where([lang])', ...['button', 'input', 'select', 'optgroup', 'textarea'].map((name) => `${name}:where([lang])`)].join(', ')
  out += '\n/* A part in a different language, with no text style of its own. */\n'
  out += `@layer base {\n${block(part, [['letter-spacing', 'var(--mono-lang-letter-spacing, inherit)'], ['font-family', 'var(--mono-lang-font, inherit)']], '  ')}}\n`
  // A text of the app with no style of its own, for example a name in the bar, has the size of the page. It stops when 16 px stops,
  // and it is never smaller than the body text of the bar. A class of the app wins.
  const own = `min(1em, max(var(--mono-font-size-body), 1em + ${round6(16 * ratio('bar-text-max'))}px - 1rem))`
  // The line height stays as it is: CSS cannot see if the one of the app is a multiple of each text or a length.
  out += `\n/* A text in a bar with a fixed place, with no text style of its own. */\n@layer base {\n${block(`:where(${bars.map((id) => `[data-mono='${id}']`).join(', ')})`, [['font-size', own]], '  ')}}\n`
  // The browser slants these elements, also in a font with no italic form. It also writes each rule that matches into the text
  // that a user copies. Thus these rules match only in a language of such a script. :lang() uses the nearest language: it is
  // not true in an English part of a Japanese page. Chrome does not find a script with :lang(), for example in az-Arab, thus the
  // code of a script needs the attribute. It is also true in an English part. There, and in ar-Latn, the nearest language gives
  // no value: then the text is italic again. The rule must tell it, because a browser copies revert-layer as upright. A page in
  // zh-Hans or zh-Hant does not need the code, because :lang(zh) is true there. Thus no rule is on its English parts.
  const upright = scripts.filter((s) => !s.italic)
  const languages = upright.flatMap((s) => s.languages)
  const tags = upright.flatMap((s) => s.tags ?? []).filter((tag) => !languages.includes(tag.split('-')[0] as string))
  const codes = upright.flatMap(({ code }) => [`[lang*='-${code}' i]`, `[lang*='-${code}' i]:not([lang|='zh' i]) *`])
  const inUpright = `:where(\n${lines([...[...languages, ...tags].map((tag) => `:lang(${tag})`), ...codes])}\n)`
  // A bold text keeps its weight, because 500 is lighter. An element makes it bold, or a class of Tailwind or of the language.
  const heavy = Object.entries(canonical).filter(([p, e]) => p.startsWith('font-weight.') && Number(e.value) > Number(canonical['font-weight.strong']?.value)).map(([p]) => `mono-${p.split('.')[1]}`)
  const bold = ['b', 'strong', 'th', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', ...['semibold', 'bold', 'extrabold', 'black', ...heavy].map((name) => `.font-${name}`)].join(', ')
  // A layer in the layer base: each rule of the app in base wins, also a rule with :where() before this one.
  out += '\n/* A script with no italic form: no text is slanted, and an emphasis has the strong weight. */\n@layer base.script {\n'
  // The property goes with a copied text. It tells the rich text editor that this rule makes the word upright, and not the app.
  const form = (other: string): [string, string][] => [['--mono-lang-upright', '1'], ['font-style', `var(--mono-lang-font-style, ${other})`]]
  out += block(`:where([lang])${inUpright}`, form('revert-layer'))
  // An English part of a Japanese emphasis is also italic, and the Japanese can be a part of an English emphasis.
  const emphasized = ':where(em, i, em [lang], i [lang])'
  out += block(`:where(address, cite, dfn, em, i, var)${inUpright}, ${emphasized}${inUpright} :where([lang])`, form('italic'))
  out += block(`${emphasized}:not(:where(${bold}) *)${inUpright}`, [['font-weight', 'var(--mono-lang-emphasis, revert-layer)']])
  // The class of a Prose makes an emphasis italic. An important rule of this layer is stronger than the class. A layer of its
  // own at the end is not possible: the first file that names a layer gives its place, and the app can load this file first.
  out += block(`[data-mono='prose'] :is(em, i, .mono-prose-italic)${inUpright}`, [['font-style', 'var(--mono-lang-font-style, italic) !important']])
  out += '}\n'
  return out
}

/** The media query that selects a context when no attribute sets the axis. */
const MEDIA: Record<string, Record<string, string>> = {
  theme: { light: '(prefers-color-scheme: light)' },
  density: { touch: '(pointer: coarse)' },
}

/**
 * The utility mono-grid: the columns and the gutter of the page in each window width (grid.columns, grid.gutter). A child takes
 * its columns with the utilities of Tailwind, for example col-span-4.
 */
function gridCss(canonical: Record<string, Entry>): string {
  const widths = ['phone', 'tablet', 'desktop'].filter((w) => canonical[`grid.columns.${w}`])
  if (!widths.length) return ''
  const rules = (w: string) => [`grid-template-columns: repeat(var(${cssName(`grid.columns.${w}`)}), minmax(0, 1fr));`, `gap: var(${cssName(`grid.gutter.${w}`)});`]
  const lines = widths.flatMap((w) => (w === 'phone' ? rules(w).map((r) => `  ${r}`) : [`  @variant mono-${w} {`, ...rules(w).map((r) => `    ${r}`), '  }']))
  return `\n/* The page grid: the columns and the gutter of each window width. */\n@utility mono-grid {\n  display: grid;\n${lines.join('\n')}\n}\n`
}

export function emit(): Map<string, string> {
  const canonical = ir('canonical.json') as unknown as Record<string, Entry>
  const axes = ir('axes.json') as unknown as Record<string, { contexts: string[]; default: string }>
  const manifest = ir('manifest.json') as unknown as { language: string }
  const head = (kind: string): string =>
    `/* Generated by emit/emit.ts from ir/ (language ${manifest.language}). Do not edit: change the language source. ${kind} */\n`

  // tokens.css
  const fixed: [string, string][] = []
  const byAxis: Record<string, Record<string, [string, string][]>> = {}
  for (const [p, e] of Object.entries(canonical)) {
    // The rules of the scripts have these tokens, with their value for Latin.
    if (p === 'font-family.text' || p.startsWith('letter-spacing.') || p.startsWith('line-height.')) continue
    if (!e.axes) {
      fixed.push(...css(p, e, e.value ?? null))
      continue
    }
    if (e.axes.length !== 1) throw new Error(`${p} changes with ${e.axes.join(' and ')}: the emitter knows one axis for each token`)
    const axis = e.axes[0] as string
    for (const [key, v] of Object.entries(e.values ?? {})) {
      const ctx = key.split('=')[1] as string
      byAxis[axis] ??= {}
      ;(byAxis[axis][ctx] ??= []).push(...css(p, e, v))
    }
  }
  for (const [ctx, decls] of Object.entries(byAxis.density ?? {})) decls.push([TOUCH, ctx === 'touch' ? '1' : '0'])
  // The soft danger fill on the surface, as one opaque color. A destructive button has it where the area below it has a tint of its
  // own, for example a selected row. There, the two fills together give the label a low contrast.
  type Color = { srgb: number[]; alpha: number }
  const [soft, surface] = ['color.role.danger-soft', 'color.role.surface'].map((p) => (canonical[p] as Entry).values as unknown as Record<string, Color>) as [Record<string, Color>, Record<string, Color>]
  for (const [ctx, decls] of Object.entries(byAxis.theme ?? {})) decls.push([SOFT_ON_SURFACE, onColor(soft[`theme=${ctx}`] as Color, surface[`theme=${ctx}`] as Color)])
  let tokens = head('The custom properties of the tokens.')
  tokens += block(':root', [...fixed, [TEXT_UNIT, `${round6(1 / 16)}rem`]])
  for (const [axis, { contexts: ctxs, default: def }] of Object.entries(axes)) {
    const decl = byAxis[axis] ?? {}
    tokens += `\n/* The axis ${axis}: ${ctxs.join(', ')}. The fallback is ${def}. */\n`
    tokens += block(`:root, [data-${axis}='${def}']`, decl[def] ?? [])
    for (const ctx of ctxs.filter((c) => c !== def)) {
      tokens += block(`[data-${axis}='${ctx}']`, decl[ctx] ?? [])
      const media = MEDIA[axis]?.[ctx]
      if (media) tokens += `@media ${media} {\n${block(`:root:not([data-${axis}])`, decl[ctx] ?? [], '  ')}}\n`
    }
  }

  // The roles with a stronger color for a user who asks the system for more contrast. A token color.contrast.<role> changes with
  // the theme, and here it takes the place of color.role.<role>. The second selector is as strong as the rule of the system theme.
  const stronger = Object.keys(canonical)
    .filter((p) => p.startsWith('color.contrast.'))
    .map((p): [string, string] => [cssName(p.replace('color.contrast.', 'color.role.')), `var(${cssName(p)})`])
  if (stronger.length)
    tokens += `\n/* More contrast: the option of the system. */\n@media (prefers-contrast: more) {\n${block(':root, :root:not([data-theme]), [data-theme]', stronger, '  ')}}\n`

  // The contract of such a bar names the maximum of its text.
  const contracts = fs.readdirSync(path.join(IR_DIR, 'contracts')).filter((n) => n.endsWith('.json')).sort().map((f) => ir(`contracts/${f}`) as unknown as { id: string; tokens: Record<string, string> })
  const bars = contracts.filter((c) => Object.values(c.tokens).includes('ratio.bar-text-max')).map((c) => c.id)
  tokens += scriptCss(ir('scripts.json') as unknown as Scripts, canonical, bars)

  // theme.css: the Tailwind 4 theme. A color role becomes --color-mono-<name>, a radius --radius-mono-<name>, a font size
  // --text-mono-<name>, and a font weight --font-weight-mono-<name>.
  const theme: [string, string][] = []
  for (const p of Object.keys(canonical)) {
    const e = canonical[p] as Entry
    const parts = p.split('.')
    if (e.type === 'color' && parts[0] === 'color' && parts[1] !== 'contrast') theme.push([`--color-mono-${parts.slice(parts[1] === 'role' ? 2 : 1).join('-')}`, `var(${cssName(p)})`])
    if (parts[0] === 'radius') theme.push([`--radius-mono-${parts.slice(1).join('-')}`, `var(${cssName(p)})`])
    if (e.type === 'shadow') theme.push([`--shadow-mono-${parts.slice(1).join('-')}`, `var(${cssName(p)})`])
    if (parts[0] === 'font-size') theme.push([`--text-mono-${parts.slice(1).join('-')}`, `var(${cssName(p)})`])
    // A text size with a line height and a letter spacing of the same name gets them: text-mono-body sets the three (Tailwind 4).
    for (const pair of ['line-height', 'letter-spacing'])
      if (parts[0] === 'font-size' && canonical[`${pair}.${parts.slice(1).join('.')}`])
        theme.push([`--text-mono-${parts.slice(1).join('-')}--${pair}`, `var(${cssName(`${pair}.${parts.slice(1).join('.')}`)})`])
    if (e.type === 'fontFamily') theme.push([`--font-mono-${parts.slice(1).join('-')}`, `var(${cssName(p)})`])
    if (e.type === 'fontWeight') theme.push([`--font-weight-mono-${parts.slice(1).join('-')}`, `var(${cssName(p)})`])
  }
  // The breakpoints: a media query cannot read a custom property, thus each breakpoint is a fixed value in a second
  // theme block. Tailwind makes the variants of it: mono-tablet: and max-mono-tablet:.
  const breakpoints = Object.entries(canonical)
    .filter(([p]) => p.startsWith('breakpoint.'))
    .map(([p, e]) => [`--breakpoint-mono-${p.split('.').slice(1).join('-')}`, `${(e.value as { value: number }).value}px`])
  const themeCss =
    `${head('The Tailwind 4 theme. Import it after tailwindcss.')}@theme inline {\n${theme.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n` +
    (breakpoints.length ? `\n@theme {\n${breakpoints.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n` : '') +
    gridCss(canonical)

  // values.ts
  const values = `${head('The plain values.')}\nexport const language = ${JSON.stringify(manifest.language)} as const\n\nexport const tokens = ${JSON.stringify(canonical, null, 2)} as const\n`

  // numbers.ts: a bundler cannot remove a part of the object in values.ts. It removes each constant that no component reads.
  const numbers = Object.entries(canonical).flatMap(([p, e]) => {
    const value = numberOf(p, e)
    return value === undefined ? [] : [`/** ${e.description} */\nexport const ${numberName(p)} = ${JSON.stringify(value)}${typeof value === 'object' ? ' as const' : ''}\n`]
  })

  // components.css: the geometry of each contract. A multiple of a token becomes calc(var(--token) * n).
  let components = head('The geometry of the contracts.')
  const contractDir = path.join(IR_DIR, 'contracts')
  // The selector is the component, not :root: a var() resolves where it is declared, thus the geometry must be declared
  // inside the density context of the component.
  for (const f of fs.readdirSync(contractDir).filter((n) => n.endsWith('.json')).sort()) {
    const geo: [string, string][] = []
    const c = JSON.parse(fs.readFileSync(path.join(contractDir, f), 'utf8')) as { id: string; geometry: Record<string, { value: number; of?: string; unit?: string; text?: true }> }
    for (const [part, g] of Object.entries(c.geometry)) {
      const name = `--mono-${c.id}-${part.replace(/\./g, '-')}`
      // A size of text follows the text size of the user, as each text style does (textLength).
      const own = g.text ? `calc(${g.value} * var(${TEXT_UNIT}))` : `${g.value}${g.unit ?? 'px'}`
      geo.push([name, g.of ? (g.value === 1 ? `var(${cssName(g.of)})` : `calc(var(${cssName(g.of)}) * ${g.value})`) : own])
    }
    components += block(`[data-mono='${c.id}']`, geo)
  }

  // The icons: one component for each icon. The comment PURE lets a bundler remove an icon that the app does not use.
  const source = ir('icons.json') as unknown as { grid: number; stroke: number; icons: IconEntry[] }
  const drawing = ({ name, mirror, path: line, rtlPath, cut, fill }: IconEntry): string => JSON.stringify({ name, mirror, path: line, rtlPath, cut, fill })
  const icons =
    `${head('The icons.')}import { createIcon } from './create-icon'\n\nexport type { IconProps } from './create-icon'\n` +
    source.icons.map((i) => `\n/** ${i.meaning} */\nexport const ${iconName(i.name)} = /* @__PURE__ */ createIcon(${drawing(i)})\n`).join('')
  const grid = `${head('The drawing of the icons.')}/** The width and the height of the grid, and the width of the line on it. */\nexport const iconGrid = ${JSON.stringify({ size: source.grid, stroke: source.stroke })} as const\n`

  // The feedback. The table is small, and the provider loads it. The parameters of the sounds are in a different file, thus
  // an app with no sound does not load them.
  const feedback = ir('feedback.json') as unknown as FeedbackEntry
  const table = {
    moments: Object.fromEntries(Object.entries(feedback.moments).map(([id, { haptic, sound }]) => [id, { haptic, sound }])),
    ring: feedback.ring,
    haptics: {
      minGapMs: feedback.haptics.minGapMs,
      patterns: Object.fromEntries(
        Object.entries(feedback.haptics.patterns).map(([id, { priority, gapMs, web }]) => [id, { priority, gapMs, web: web && Array.from({ length: web.cycles }, () => web.cycle).flat() }]),
      ),
    },
    sounds: {
      fadeMs: feedback.sounds.fadeMs,
      sounds: Object.fromEntries(
        Object.entries(feedback.sounds.sounds).map(([id, { level, priority, gapMs, once, cycleMs, notes }]) => [
          id,
          { level, priority, gapMs, once: once === true, loop: cycleMs !== undefined, dryMs: Math.max(...notes.map((n) => n.t + n.d)) },
        ]),
      ),
    },
  }
  const soundSpecs = {
    voice: feedback.sounds.voice,
    sounds: Object.fromEntries(
      Object.entries(feedback.sounds.sounds).map(([id, { meaning: _meaning, level: _level, priority: _priority, gapMs: _gap, once: _once, room, notes, ...rest }]) => [
        id,
        { ...rest, room: feedback.sounds.rooms[room] ?? null, notes: notes.map(({ line: _line, ...note }) => note) },
      ]),
    ),
  }
  const tableTs = `${head('The feedback of the moments.')}import type { FeedbackTable } from './types'\n\nexport const feedback: FeedbackTable = ${JSON.stringify(table, null, 2)}\n`
  const soundsTs = `${head('The parameters of the sounds.')}import type { SoundSpecs } from './types'\n\nexport const soundSpecs: SoundSpecs = ${JSON.stringify(soundSpecs)}\n`

  return new Map([
    ['src/lib/feedback/table.ts', tableTs],
    ['src/lib/feedback/sounds.ts', soundsTs],
    ['src/icons/index.ts', icons],
    ['src/icons/grid.ts', grid],
    ['src/tokens/components.css', components],
    ['src/tokens/tokens.css', tokens],
    ['src/tokens/theme.css', themeCss],
    ['src/tokens/values.ts', values],
    ['src/tokens/numbers.ts', `${head('The numbers for the code of the components.')}\n${numbers.join('\n')}`],
  ])
}

/** The groups of tokens that the code of a component reads. CSS reads the others. */
const NUMBERS = ['breakpoint', 'duration', 'easing', 'space', 'spring', 'timing']

/** A number in ms or px, the four numbers of a curve, or the three numbers of a spring. */
function numberOf(p: string, { value, extensions }: Entry): Json | undefined {
  if (!NUMBERS.includes(p.split('.')[0] as string)) return undefined
  const spring = (extensions?.['dev.monorithm'] as { spring?: Json } | undefined)?.spring
  return spring ?? (typeof value === 'object' && value !== null && 'value' in value ? (value.value as Json) : value)
}

/** The name of the constant of a token: duration.tooltip-delay gives durationTooltipDelay, and space.1-5 gives space1_5. */
export function numberName(p: string): string {
  return p.replace(/(?<=\d)-(?=\d)/g, '_').replace(/[.-](.)/g, (_, c: string) => c.toUpperCase())
}

/** The name of the component of an icon: Icon and the name in PascalCase, for example IconChevronRight. */
export function iconName(name: string): string {
  return `Icon${name.replace(/(^|-)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase())}`
}

/** Stops with an error if a file of the IR does not match its checksum in the manifest, or if the versions differ. */
export function verifyIr(): void {
  const manifest = ir('manifest.json') as unknown as { language: string; files: Record<string, string> }
  if (manifest.language !== LANGUAGE) throw new Error(`The IR is language ${manifest.language}, the package is ${LANGUAGE}`)
  for (const [name, sum] of Object.entries(manifest.files)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(IR_DIR, name))).digest('hex')
    if (actual !== sum) throw new Error(`The IR file ${name} does not match its checksum in the manifest`)
  }
}

function main(): void {
  const files = emit()
  if (process.argv.includes('--check')) {
    verifyIr()
    const diff = [...files].filter(([f, t]) => !fs.existsSync(path.join(ROOT, f)) || fs.readFileSync(path.join(ROOT, f), 'utf8') !== t).map(([f]) => f)
    if (diff.length) {
      console.error(`emit: ${diff.join(', ')} differ from the output of the emitter. Run: yarn emit`)
      process.exit(1)
    }
    console.log(`emit: the IR of language ${LANGUAGE} matches its manifest, and the ${files.size} generated files match the IR.`)
    return
  }
  for (const [f, t] of files) {
    fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true })
    fs.writeFileSync(path.join(ROOT, f), t)
  }
  console.log(`emit: wrote ${[...files.keys()].join(', ')}`)
}

if (import.meta.url === `file://${process.argv[1]}`) main()

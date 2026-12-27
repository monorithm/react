// @vitest-environment node
// The tests of the emitter: the generated files agree with the IR, and the forms of the values that CSS and the icons need.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { emit, IR_DIR, iconName, numberName, onColor, type Scripts, scaledLine, springAt, springLinear, verifyIr } from './emit.ts'

const file = (name: string): string => emit().get(name) as string

describe('the emitter', () => {
  it('the IR matches the checksums of its manifest, the icons and the feedback included', () => {
    expect(() => verifyIr()).not.toThrow()
    const manifest = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'manifest.json'), 'utf8')) as { files: Record<string, string> }
    expect(Object.keys(manifest.files)).toEqual(expect.arrayContaining(['icons.json', 'feedback.json', 'scripts.json']))
  })

  it('the name of an icon is Icon and the name in PascalCase', () => {
    expect(['close', 'chevron-right', 'code-block', 'qr-code'].map(iconName)).toEqual(['IconClose', 'IconChevronRight', 'IconCodeBlock', 'IconQrCode'])
  })

  it('each icon of the IR has one component that a bundler can remove', () => {
    const { icons } = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'icons.json'), 'utf8')) as { icons: { name: string }[] }
    const text = file('src/icons/index.ts')
    expect(text.match(/\/\* @__PURE__ \*\/ createIcon\(/g)).toHaveLength(icons.length)
    for (const { name } of icons) expect(text).toContain(`export const ${iconName(name)} = `)
  })

  it('a constant for the code has the name of its token, and the plain number of its value', () => {
    expect(['duration.tooltip-delay', 'space.1-5', 'space.12', 'easing.in-out', 'timing.expressive-factor'].map(numberName)).toEqual(['durationTooltipDelay', 'space1_5', 'space12', 'easingInOut', 'timingExpressiveFactor'])
    const text = file('src/tokens/numbers.ts')
    const lines = ['durationTooltipDelay = 500', 'space1 = 4', 'breakpointTablet = 768', 'timingExpressiveFactor = 1.35', 'easingOut = [0.3,0.7,0.2,1] as const']
    for (const line of lines) expect(text).toContain(`export const ${line}\n`)
    expect(text).toMatch(/export const springSheet = \{"stiffness":\d+,"damping":\d+,"mass":1\} as const\n/)
  })

  it('each token of these groups with one value has one constant; a value of a density has none', () => {
    const canonical = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'canonical.json'), 'utf8')) as Record<string, { value?: unknown }>
    const groups = Object.entries(canonical).filter(([name]) => /^(breakpoint|duration|easing|space|spring|timing)\./.test(name))
    const names = [...file('src/tokens/numbers.ts').matchAll(/^export const (\w+) = /gm)].map(([, name]) => name)
    expect(names).toEqual(groups.flatMap(([name, entry]) => (entry.value === undefined ? [] : [numberName(name)])))
    expect(new Set(names).size).toBe(names.length)
    expect([names.length > 40, names.includes('spacePageMargin')]).toEqual([true, false])
  })

  it('the feedback table has the web patterns with all their cycles, and no notes', () => {
    const table = file('src/lib/feedback/table.ts')
    const { haptics, sounds } = JSON.parse(table.slice(table.indexOf('= {') + 2)) as {
      haptics: { patterns: Record<string, { web: number[] | null }> }
      sounds: { sounds: Record<string, { loop: boolean; once: boolean; dryMs: number }> }
    }
    expect(haptics.patterns.success?.web).toEqual([20, 100, 30])
    expect(haptics.patterns.ring?.web).toHaveLength(40)
    expect(haptics.patterns.ring?.web?.reduce((sum, ms) => sum + ms, 0)).toBe(30_000)
    expect(Object.entries(sounds.sounds).flatMap(([id, s]) => (s.loop ? [id] : []))).toEqual(['ring'])
    expect(Object.entries(sounds.sounds).flatMap(([id, s]) => (s.once ? [id] : []))).toEqual(['signature'])
    expect(table).not.toContain('pitch')
    expect(file('src/lib/feedback/sounds.ts')).toContain('"pitch"')
  })

  it('a font family has quotes, but a generic family has none', () => {
    expect(file('src/tokens/tokens.css')).toContain("--mono-font-family-text: 'Inter', system-ui, sans-serif;")
    expect(file('src/tokens/theme.css')).toContain('--font-mono-code: var(--mono-font-family-code);')
  })

  it('a letter spacing is a multiple of the font size, and the utility of a text style sets it with the size and the line height', () => {
    const css = file('src/tokens/tokens.css')
    expect(css).toContain('--mono-letter-spacing-display: -0.03em;')
    expect(css).toContain('--mono-letter-spacing-body: -0.02em;')
    expect(css).toContain('--mono-letter-spacing-caption: 0em;')
    const theme = file('src/tokens/theme.css')
    expect(theme).toContain('--text-mono-body--line-height: var(--mono-line-height-body);')
    expect(theme).toContain('--text-mono-body--letter-spacing: var(--mono-letter-spacing-body);')
    const pairs = (kind: string) => theme.match(new RegExp(`--text-mono-[a-z0-9-]+--${kind}:`, 'g'))
    expect(pairs('letter-spacing')).toHaveLength(14)
    expect(pairs('line-height')).toHaveLength(14)
  })

  it('the scale of a script gives the line heights of the language, and it goes up to the next even pixel', () => {
    const { round, scripts } = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'scripts.json'), 'utf8')) as Scripts
    for (const { id, lineHeight } of scripts) expect([20, 22].map((px) => scaledLine(px, lineHeight.scale, round)), id).toEqual([lineHeight.pointer, lineHeight.touch])
    expect([1, 1.19, 1.05, 1.095].map((scale) => scaledLine(28, scale, 2))).toEqual([28, 34, 30, 32])
    expect([scaledLine(17, 1, 2), scaledLine(17, 1.05, 2), scaledLine(20, 1.1, 2)]).toEqual([17, 18, 22])
  })

  it('each language and each script code of the IR has a selector, and only Latin has a letter spacing', () => {
    const { scripts, other } = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'scripts.json'), 'utf8')) as Scripts
    const css = file('src/tokens/tokens.css')
    const start = css.indexOf('/* Each other script has no letter spacing. */')
    const rule = css.slice(start, css.indexOf('}', start))
    const rest = scripts.filter((s) => s.code !== 'Latn')
    for (const l of [...rest.flatMap((s) => s.languages), ...other.languages]) expect(rule).toContain(`[lang|='${l}' i]`)
    for (const t of [...rest.flatMap((s) => s.tags ?? []), ...(other.tags ?? [])]) expect(rule).toContain(`[lang][lang|='${t}' i]`)
    for (const c of [...rest.map((s) => s.code), ...other.codes]) expect(rule).toContain(`[lang$='-${c}' i]:not([lang$='-nu-${c}' i])`)
    expect(rule.match(/--mono-letter-spacing-[a-z0-9-]+: 0em;/g)).toHaveLength(14)
    expect(rule).not.toMatch(/-0\.\d+em/)
    expect(rule).not.toContain("'en'")
  })

  it('a script with no italic form has upright letters and the strong weight for an emphasis; a part in a different script does not', () => {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'scripts.json'), 'utf8')) as Scripts
    const css = file('src/tokens/tokens.css')
    const rule = (start: string) => css.slice(css.indexOf(start), css.indexOf('}', css.indexOf(start)))
    expect(scripts.filter((s) => !s.italic).map((s) => s.id)).toEqual(['arabic', 'hebrew', 'chinese-simplified', 'chinese-traditional', 'japanese', 'korean'])
    for (const { name, italic } of scripts.filter((s) => css.includes(`/* ${s.name} */`))) {
      const own = rule(`/* ${name} */`)
      expect([name, own.includes('--mono-lang-font-style: normal;'), own.includes('--mono-lang-emphasis: var(--mono-font-weight-strong);')]).toEqual([name, !italic, !italic])
    }
    expect(css.match(/--mono-lang-font-style: normal;/g)).toHaveLength(6)
    expect(rule('/* Each other script has no letter spacing. */')).toContain('--mono-lang-font-style: initial;\n  --mono-lang-emphasis: initial;')
    // The first rule is for Latin, and for a part in Latin in a different script.
    expect(rule('/* The scripts.')).toContain('--mono-lang-font-style: initial;\n  --mono-lang-emphasis: initial;')
  })

  it('the rules for an emphasis are in a layer of the base, and they name each language of a script with no italic form', () => {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'scripts.json'), 'utf8')) as Scripts
    const css = file('src/tokens/tokens.css')
    // The tag of a region is not necessary when its language is in the list.
    const upright = new Set(scripts.filter((s) => !s.italic).flatMap((s) => s.languages))
    // The first statement that names a layer gives its place. The app can load this file first: a layer of Tailwind here changes its sequence.
    expect(css.match(/@layer [^{;]+/g)?.filter((name) => !/^@layer base(\.script)? $/.test(name))).toEqual([])
    const rules = css.slice(css.indexOf('@layer base.script {')).split('}').filter((rule) => rule.includes(':lang('))
    expect(rules.map((rule) => rule.match(/^ +(font-\w+): (.*);/m)?.slice(1))).toEqual([
      ['font-style', 'var(--mono-lang-font-style, revert-layer)'],
      ['font-style', 'var(--mono-lang-font-style, italic)'],
      ['font-weight', 'var(--mono-lang-emphasis, revert-layer)'],
      ['font-style', 'var(--mono-lang-font-style, italic) !important'],
    ])
    for (const rule of rules) {
      for (const { code, languages, tags = [], italic } of scripts) {
        for (const tag of [...languages, ...tags.filter((t) => !upright.has(t.split('-')[0] as string))]) expect([tag, rule.includes(`:lang(${tag})`)]).toEqual([tag, !italic])
        // In zh-Hans and zh-Hant, :lang(zh) finds each text. Thus no rule is on an English part of the page.
        for (const end of [',', ":not([lang|='zh' i]) *"]) expect([code, rule.includes(`[lang*='-${code}' i]${end}`)]).toEqual([code, !italic])
      }
    }
    // A class of Tailwind or of the language with a weight of more than 500.
    expect(rules[2]).toContain('h6, .font-semibold, .font-bold, .font-extrabold, .font-black, .font-mono-bold) *)')
  })

  it('a size of text in the geometry follows the text size of the user, and it stops in a bar; its value in the contract is in px', () => {
    const css = file('src/tokens/components.css')
    const sizes = fs.readdirSync(path.join(IR_DIR, 'contracts')).flatMap((name) => {
      const { id, geometry } = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'contracts', name), 'utf8')) as { id: string; geometry: Record<string, { value: number; text?: true }> }
      return Object.entries(geometry).filter(([, g]) => g.text).map(([part, g]) => `--mono-${id}-${part.replaceAll('.', '-')}: calc(${g.value} * var(--mono-text-unit));`)
    })
    expect(sizes).toHaveLength(12)
    for (const size of sizes) expect(css).toContain(size)
    expect(css).toContain('--mono-menu-shortcut-text: calc(10.5 * var(--mono-text-unit));')
    const tokens = file('src/tokens/tokens.css')
    expect(tokens).toMatch(/^:root \{[^}]*--mono-text-unit: 0\.0625rem;/m)
    expect(tokens).toContain("[data-mono='app-bar'], [data-mono='sidebar'] {\n  --mono-text-unit: min(0.0625rem, 1.3px);")
  })

  it('the rule of a part in a different language also names each native control that the reset of Tailwind changes', () => {
    const css = file('src/tokens/tokens.css')
    const rule = css.slice(css.indexOf('@layer base {'))
    const reset = fs.readFileSync('node_modules/tailwindcss/preflight.css', 'utf8').match(/([^{}/]+)\{\s*font: inherit;/)?.[1] as string
    const controls = reset.split(',').map((s) => s.trim()).filter((s) => !s.startsWith('::'))
    expect(controls.length).toBeGreaterThan(3)
    for (const control of controls) expect(rule).toContain(`${control}:where([lang])`)
  })

  it('the rules of the scripts have no CSS function that an older browser does not know', () => {
    const css = file('src/tokens/tokens.css')
    const functions = new Set(css.slice(css.indexOf('/* The scripts.')).match(/[a-z-]+(?=\()/g))
    // min() stops the label of a bar at 130 %. Each browser that has :where() has it. An older browser knows :lang() with one
    // language only, and with no script.
    expect([...functions].sort()).toEqual(['calc', 'is', 'lang', 'max', 'min', 'not', 'var', 'where'])
    expect(css.match(/:lang\((?![a-z]{2,3}(?:-[A-Z]{2})?\))/g)).toBeNull()
  })

  it('each contract with the maximum of a bar has a rule that stops all its text, also in a part with a language or a density of its own', () => {
    const css = file('src/tokens/tokens.css')
    const start = css.indexOf("[data-mono='app-bar'], [data-mono='app-bar'] [lang], [data-mono='app-bar'] [data-density]")
    const rule = css.slice(start, css.indexOf('}', start))
    expect(start).toBeGreaterThan(css.indexOf(':root, [lang], [data-density] {'))
    expect(rule).toContain("[data-mono='sidebar'] [data-density] {")
    expect(rule).toContain('--mono-font-size-body: calc(((1 - var(--mono-density-touch)) * 14 + var(--mono-density-touch) * 16) * min(0.0625rem, 1.3px));')
    // A title follows 60 % of the change, and it stops at the same maximum.
    expect(rule).toContain('* min(0.4px + 0.0375rem, 1.3px), var(--mono-font-size-body));')
    expect(css).toContain(":where([data-mono='app-bar'], [data-mono='sidebar']) {\n    font-size: min(1em, max(var(--mono-font-size-body), 1em + 20.8px - 1rem));")
    const styles = [...css.matchAll(/^\s*--mono-(font-size|line-height)-([\w-]+):/gm)].map((m) => `${m[1]}-${m[2]}`).filter((name) => !name.endsWith('tab-label'))
    for (const name of new Set(styles)) expect(rule).toContain(`--mono-${name}: `)
  })

  it('the font of a script comes after the first font', () => {
    expect(file('src/tokens/tokens.css')).toContain("--mono-font-family-text: 'Inter', 'Noto Sans Arabic', system-ui, sans-serif;")
  })

  it('a chart color has one value for each theme and a Tailwind color', () => {
    const css = file('src/tokens/tokens.css')
    expect(css).toContain('--mono-color-chart-c1: #5ca3ff;')
    expect(css).toContain('--mono-color-chart-c1: #1f6fe0;')
    expect(file('src/tokens/theme.css')).toContain('--color-mono-chart-c1: var(--mono-color-chart-c1);')
  })

  it('each color for more contrast replaces its role with the option of the system, and it has no Tailwind color', () => {
    const tokens = file('src/tokens/tokens.css')
    const start = tokens.indexOf('@media (prefers-contrast: more)')
    const block = tokens.slice(start, tokens.indexOf('\n}\n', start))
    const names = [...new Set([...tokens.matchAll(/^\s*--mono-color-contrast-([\w-]+):/gm)].map((m) => m[1]))]
    expect(names).toContain('fg-muted')
    for (const name of names) expect(block).toContain(`--mono-color-role-${name}: var(--mono-color-contrast-${name});`)
    expect(file('src/tokens/theme.css')).not.toContain('contrast')
  })

  it('the soft danger fill on the surface is one opaque color in each theme', () => {
    expect(onColor({ srgb: [1, 0, 0], alpha: 0.25 }, { srgb: [0, 1, 1] })).toBe('#40bfbf')
    // The dark theme, the light theme, and the light theme from the option of the system.
    const colors = [...file('src/tokens/tokens.css').matchAll(/--mono-danger-soft-on-surface: (#[0-9a-f]{6});/g)].map(([, color]) => color)
    expect([colors.length, new Set(colors).size, colors[1] === colors[2]]).toEqual([3, 2, true])
  })

  it('the utility mono-grid has the columns and the gutter of each window width', () => {
    const theme = file('src/tokens/theme.css')
    const grid = theme.slice(theme.indexOf('@utility mono-grid {'))
    for (const width of ['phone', 'tablet', 'desktop']) {
      expect(grid).toContain(`grid-template-columns: repeat(var(--mono-grid-columns-${width}), minmax(0, 1fr));`)
      expect(grid).toContain(`gap: var(--mono-grid-gutter-${width});`)
    }
    expect(grid).toMatch(/@variant mono-tablet \{[^}]+tablet[^}]+\}\s+@variant mono-desktop \{[^}]+desktop[^}]+\}/)
  })

  it('an expressive spring goes above its target and ends at 1; a productive spring does not go above it', () => {
    const top = (k: number, c: number): number => Math.max(...Array.from({ length: 400 }, (_, i) => springAt(i / 400, k, c, 1)))
    expect(top(500, 26)).toBeCloseTo(1.106, 2)
    expect(top(400, 40)).toBeLessThanOrEqual(1)
    expect(springLinear({ stiffness: 500, damping: 26, mass: 1 }, 411)).toMatch(/^linear\(0, .*, 1\)$/)
  })
})

// @vitest-environment node
// The tests of the emitter: the generated files agree with the IR, and the forms of the values that CSS and the icons need.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { emit, IR_DIR, iconName, springAt, springLinear, verifyIr } from './emit.ts'

const file = (name: string): string => emit().get(name) as string

describe('the emitter', () => {
  it('the IR matches the checksums of its manifest, the icons included', () => {
    expect(() => verifyIr()).not.toThrow()
    const manifest = JSON.parse(fs.readFileSync(path.join(IR_DIR, 'manifest.json'), 'utf8')) as { files: Record<string, string> }
    expect(Object.keys(manifest.files)).toContain('icons.json')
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

  it('a font family has quotes, but a generic family has none', () => {
    expect(file('src/tokens/tokens.css')).toContain("--mono-font-family-text: 'Inter', system-ui, sans-serif;")
    expect(file('src/tokens/theme.css')).toContain('--font-mono-code: var(--mono-font-family-code);')
  })

  it('a chart color has one value for each theme and a Tailwind color', () => {
    const css = file('src/tokens/tokens.css')
    expect(css).toContain('--mono-color-chart-c1: #5ca3ff;')
    expect(css).toContain('--mono-color-chart-c1: #1f6fe0;')
    expect(file('src/tokens/theme.css')).toContain('--color-mono-chart-c1: var(--mono-color-chart-c1);')
  })

  it('an expressive spring goes above its target and ends at 1; a productive spring does not go above it', () => {
    const top = (k: number, c: number): number => Math.max(...Array.from({ length: 400 }, (_, i) => springAt(i / 400, k, c, 1)))
    expect(top(500, 26)).toBeCloseTo(1.106, 2)
    expect(top(400, 40)).toBeLessThanOrEqual(1)
    expect(springLinear({ stiffness: 500, damping: 26, mass: 1 }, 411)).toMatch(/^linear\(0, .*, 1\)$/)
  })
})

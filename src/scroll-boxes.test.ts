/// <reference types="vite/client" />
// Each scroll box of the package is positioned (see test/scroll-boxes.ts). This test reads the classes of each component,
// thus it also examines the parts that show only after an action. The tests of the playground examine the rendered pages.
import { isLooseScrollBox, looseElements } from '@monorithm/react/test/scroll-boxes'
import { describe, expect, it } from 'vitest'

const files = import.meta.glob<Record<string, unknown>>('./components/*/*.variants.ts', { eager: true })

/** The strings of an export, with their place: { list: 'a', table: { head: 'b' } } gives [['.list', 'a'], ['.table.head', 'b']]. */
function strings(value: unknown, place = ''): [place: string, text: string][] {
  if (typeof value === 'string') return [[place, value]]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, inner]) => strings(inner, `${place}.${key}`))
}

describe('the scroll boxes', () => {
  it.each(Object.keys(files))('%s: each scroll box is positioned', (file) => {
    const loose = strings(files[file]).filter(([, text]) => isLooseScrollBox(text))
    expect(loose.map(([place]) => place.slice(1))).toEqual([])
  })

  it('finds a scroll box that is not positioned, also behind a variant', () => {
    expect(['overflow-y-auto', 'flex [[data-snap=full]_&]:overflow-y-auto', 'overflow-auto p-2'].map(isLooseScrollBox)).toEqual([true, true, true])
    expect(['relative overflow-y-auto', 'fixed overflow-auto', '[&_pre]:overflow-x-auto', 'overflow-hidden'].map(isLooseScrollBox)).toEqual([false, false, false, false])
  })

  it('finds an absolute element that leaves the box that cuts its content', () => {
    document.body.innerHTML = `
      <div data-mono="a" class="truncate">Name <span class="sr-only">Extra</span></div>
      <div data-mono="b" class="relative truncate">Name <span class="sr-only">Extra</span></div>
      <div data-mono="c" class="overflow-clip"><p class="relative"><i class="absolute"></i></p></div>
      <div data-mono="d" class="overflow-hidden"><button class="relative after:absolute after:inset-0">Save</button></div>`
    expect(looseElements(document.body)).toEqual(['a/span leaves a/div'])
    document.body.innerHTML = ''
  })
})

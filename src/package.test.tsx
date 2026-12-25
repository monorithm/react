/// <reference types="vite/client" />
// The rules that apply to each component of the package. The test renders one sample of each exported component, first on a
// server and then in the document, and examines that its ref and its attributes arrive.
//
// It reads the folders of src/components, not src/index.ts. Thus a new component with no sample makes it fail, and a folder
// that does not exist is not a problem. See test/sample.ts for the samples.
import { format } from 'node:util'
import type { Sample, SampleAttributes, Samples } from '@monorithm/react/test/sample'
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

type Check = 'ref' | 'className' | 'id' | 'aria-describedby' | 'data-testid' | 'server render' | 'hydration'

/** A component that does not obey a rule yet, with the track that corrects it. */
interface Gap {
  track: string
  missing: Check[]
  reason: string
}

/**
 * The known gaps, by the exported name of the component. The test fails when a gap is closed: then remove it here. Do not add
 * a component that is complete.
 */
const gaps: Record<string, Gap> = {}

/** The folders of the components that a track still builds, thus they export nothing yet. */
const unfinished: Record<string, { track: string; reason: string }> = {}

const folderOf = (path: string): string => /\/(?:components|samples)\/([^/.]+)/.exec(path)?.[1] ?? path

/** The folders that do not load, with the cause. Thus one folder with an error does not stop the tests of the others. */
const broken = new Map<string, string>()

/** Loads the files, one for each folder. */
async function load<T>(files: Record<string, () => Promise<T>>): Promise<Map<string, T>> {
  const loaded = new Map<string, T>()
  for (const [path, file] of Object.entries(files)) {
    try {
      loaded.set(folderOf(path), await file())
    } catch (error) {
      broken.set(folderOf(path), String(error))
    }
  }
  return loaded
}

const folders = [...new Set(Object.keys(import.meta.glob('./components/*/*.{ts,tsx}')).map(folderOf))]
const indexes = await load(import.meta.glob<Record<string, unknown>>('./components/*/index.ts'))
// The sample of a folder that does not exist does not load.
const files = Object.entries(import.meta.glob<{ samples: Samples }>(['./components/*/*.sample.tsx', '../test/samples/*.sample.tsx']))
const samples = new Map([...(await load(Object.fromEntries(files.filter(([path]) => indexes.has(folderOf(path))))))].map(([folder, file]) => [folder, file.samples]))

const isComponent = (name: string, value: unknown): boolean => /^[A-Z]/.test(name) && (typeof value === 'function' || (typeof value === 'object' && value !== null && '$$typeof' in value))
const components = [...indexes].flatMap(([folder, module]) =>
  Object.entries(module)
    .filter(([name, value]) => isComponent(name, value))
    .map(([name]) => ({ name, folder })),
)

/** Keeps each warning of React, of Base UI, and of the component. The messages of jsdom for a function that it does not have do not count. */
function watchConsole(): string[] {
  const messages: string[] = []
  const keep = (...parts: unknown[]) => {
    const text = format(...parts)
    // The end of a message of React has the element and the attribute.
    if (!/^(Error: )?Not implemented/.test(text)) messages.push(text.length > 900 ? `${text.slice(0, 100)} [...] ${text.slice(-800)}` : text)
  }
  const spies = [vi.spyOn(console, 'error').mockImplementation(keep), vi.spyOn(console, 'warn').mockImplementation(keep)]
  onTestFinished(() => spies.forEach((spy) => spy.mockRestore()))
  return messages
}

/** Renders as a server does: with no window and no document. */
function renderOnServer(element: React.ReactElement): string {
  for (const name of ['window', 'document', 'localStorage', 'sessionStorage', 'matchMedia']) vi.stubGlobal(name, undefined)
  try {
    return renderToString(element)
  } finally {
    vi.unstubAllGlobals()
  }
}

/** Renders the sample on a server and in the document. The result has a cause for each check that fails. */
async function examine(sample: Sample, known: readonly Check[]): Promise<Partial<Record<Check, string>>> {
  const problems: Partial<Record<Check, string>> = {}
  const messages = watchConsole()
  let given: Element | null = null
  const attributes: SampleAttributes = {
    ref: (element) => {
      given = element
    },
    id: 'sample-id',
    className: 'sample-class',
    'aria-describedby': 'sample-note',
    'data-testid': 'sample',
  }
  const element = sample.render(attributes)
  const container = document.createElement('div')
  document.body.append(container)
  try {
    container.innerHTML = renderOnServer(element)
  } catch (error) {
    problems['server render'] = String(error)
  }
  if (messages.length) problems['server render'] = messages.splice(0).join('\n')

  // A browser reads the attribute muted, but jsdom does not.
  for (const media of container.querySelectorAll<HTMLMediaElement>('[muted]')) media.muted = true
  const root = await act(async () => hydrateRoot(container, element, { onRecoverableError: (error) => messages.push(String(error)) }))
  onTestFinished(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  const one = (selector: string): Element | null => {
    const found = document.querySelectorAll(selector)
    return found.length === 1 ? (found[0] ?? null) : null
  }
  const arrivals = (): Partial<Record<Check, string>> => {
    const styled = one('.sample-class')
    const found: Partial<Record<Check, string>> = {}
    if (!styled) found.className = 'className is not on one element'
    else if (!sample.inner && container.contains(styled) && styled.parentElement !== container) found.className = 'className is not on the root'
    if (!one('#sample-id')) found.id = 'id is not on one element'
    if (!one('[aria-describedby~="sample-note"]')) found['aria-describedby'] = 'aria-describedby is not on one element'
    if (!one('[data-testid="sample"]')) found['data-testid'] = 'data-testid is not on one element'
    if (!given?.isConnected) found.ref = 'ref gives no element of the document'
    else if (sample.field) {
      const control = given as HTMLElement
      act(() => control.focus())
      // The ref of a group can move the focus to an option or a button in the group.
      if (!control.contains(document.activeElement)) found.ref = `ref gives a ${control.localName} that does not take the focus`
    } else if (styled && given !== styled) found.ref = `ref gives a ${given.localName} that is not the root`
    return found
  }
  // Some components show after a delay, for example the Spinner. A known gap does not wait.
  let missing = arrivals()
  for (let turn = 0; turn < 20 && Object.keys(missing).some((check) => !known.includes(check as Check)); turn += 1) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    missing = arrivals()
  }
  Object.assign(problems, missing)
  if (messages.length) problems.hydration = messages.join('\n')
  return problems
}

describe('the samples of the package', () => {
  it('each exported component has a sample', () => {
    const missing = components.filter(({ name, folder }) => !samples.get(folder)?.[name]).map(({ name, folder }) => `${name} (${folder})`)
    expect(missing, `No sample for: ${missing.join(', ')}. Add it to src/components/<id>/<id>.sample.tsx or to test/samples/<id>.sample.tsx`).toEqual([])
  })

  it('each sample is for an exported component', () => {
    const extra = [...samples].flatMap(([folder, own]) => Object.keys(own).filter((name) => !components.some((c) => c.name === name && c.folder === folder)))
    expect(extra, `Not exported: ${extra.join(', ')}. Remove the sample, or export the component from index.ts`).toEqual([])
  })

  it('each folder and its sample load', () => {
    const errors = [...broken].filter(([folder]) => !unfinished[folder]).map(([folder, cause]) => `${folder}: ${cause}`)
    expect(errors, errors.join('\n')).toEqual([])
  })

  it('each folder exports its component, or it is on the list of the unfinished folders', () => {
    const empty = folders.filter((folder) => !broken.has(folder) && !components.some((c) => c.folder === folder) && !unfinished[folder])
    expect(empty, `No exported component in: ${empty.join(', ')}`).toEqual([])
    const complete = Object.keys(unfinished).filter((folder) => components.some((c) => c.folder === folder))
    expect(complete, `Now complete: ${complete.join(', ')}. Remove it from the list "unfinished"`).toEqual([])
  })
})

describe('each component gives its ref and its attributes to an element, and renders on a server', () => {
  it.each(components.filter(({ name, folder }) => samples.get(folder)?.[name]))('$name', async ({ name, folder }) => {
    const sample = samples.get(folder)?.[name] as Samples[string]
    const gap = gaps[name]
    const known = gap?.missing ?? []
    const problems = await examine(typeof sample === 'function' ? { render: sample } : sample, known)
    const causes = Object.entries(problems).flatMap(([check, cause]) => (known.includes(check as Check) ? [] : [`${check}: ${cause}`]))
    expect(causes, `${name} (${folder})\n${causes.join('\n')}`).toEqual([])
    const closed = known.filter((check) => !problems[check])
    expect(closed, `The gap of ${name} (${gap?.track}) is closed for: ${closed.join(', ')}. Remove it from the list "gaps"`).toEqual([])
  })
})

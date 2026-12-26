// Examines the build as a React server sees it. Run it after yarn build:
//   node --conditions react-server test/server-components.ts
// With this condition, react has no hook and no context. A framework replaces each module with 'use client' by a
// reference, and this script does the same. Thus the import stops if a module with a hook has no mark.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { registerHooks } from 'node:module'

const REFERENCE = Symbol.for('react.client.reference')
let client = 0
let server = 0

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context)
    if (!url.startsWith('file:') || result.format !== 'module') return result
    const code = String(result.source)
    if (!/^["']use client["']/.test(code)) {
      if (url.includes('/dist/')) server += 1
      return result
    }
    client += 1
    const names = [...code.matchAll(/^export \{([^}]*)\}/gm)].flatMap((m) => (m[1] ?? '').split(',').map((n) => n.trim().split(/\s+as\s+/).at(-1) ?? ''))
    const reference = (name: string) => `export const ${name} = Object.defineProperty(() => { throw new Error('${name} is a client component') }, '$$typeof', { value: Symbol.for('react.client.reference') })`
    return { format: 'module', shortCircuit: true, source: names.filter(Boolean).map(reference).join('\n') }
  },
})

const isReference = (value: unknown): boolean => (value as { $$typeof?: symbol } | undefined)?.$$typeof === REFERENCE
const root = new URL('../', import.meta.url)
const { exports } = JSON.parse(fs.readFileSync(new URL('package.json', root), 'utf8')) as { exports: Record<string, { import?: string }> }
const load = (entry: string): Promise<Record<string, unknown>> => import(new URL(exports[entry]?.import ?? entry, root).href) as Promise<Record<string, unknown>>
const entries = Object.keys(exports).filter((entry) => exports[entry]?.import)
await Promise.all(entries.map(load))
const [main, icons] = [await load('.'), await load('./icons')]

// A component with a hook or a handler is a reference.
for (const name of ['Button', 'Dialog', 'TextField', 'DataTable', 'FeedbackProvider']) assert.ok(isReference(main[name]), `${name} must be a client component`)
// A helper stays a function, thus a server can use it.
const { formatMinor, formatRecentTime, dataTableView, tokens } = main as { formatMinor: (minor: number, currency: string, locale?: string) => string; formatRecentTime: (value: string) => string; dataTableView: (params: URLSearchParams) => unknown; tokens: Record<string, unknown> }
for (const helper of [formatMinor, formatRecentTime, dataTableView, icons.IconClose]) assert.ok(typeof helper === 'function' && !isReference(helper), 'A helper must stay on the server')
assert.equal(typeof formatMinor(4800, 'EUR', 'en'), 'string')
assert.equal(typeof formatRecentTime('2026-11-15T10:24Z'), 'string')
assert.ok(dataTableView(new URLSearchParams('page=2')))
assert.ok(Object.keys(tokens).length > 100)
console.log(`server components: ${client} client modules and ${server} server modules of ${entries.length} entries load, and the helpers run on the server.`)

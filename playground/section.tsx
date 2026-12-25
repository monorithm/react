// The layout of a page: a section with a title, and its samples in a row or in a column.
import type { ReactNode } from 'react'

export function Section({ title, column = false, children }: { title: string; column?: boolean; children: ReactNode }) {
  return (
    <section className="mb-(--mono-space-8)">
      <h2 className="mb-(--mono-space-3) text-mono-title-3 font-mono-strong text-mono-fg-strong">{title}</h2>
      <div className={column ? 'flex max-w-(--mono-size-form-max-width) flex-col gap-(--mono-space-4)' : 'flex flex-wrap items-center gap-(--mono-space-3)'}>{children}</div>
    </section>
  )
}

/** A picture with no file and no network: a gradient of two gray values. */
export const samplePhoto = (from = '#9e9e9e', to = '#525252'): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="160" height="160" fill="url(#g)"/></svg>`,
  )}`

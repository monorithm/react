// The pages of the playground: each file of pages/ is one page. A page that does not load does not stop the others.
import type { ComponentType } from 'react'

/** The groups, in the order of the navigation. A page of the group Screens shows alone in the window. */
export const groups = ['Foundations', 'Actions', 'Inputs', 'Display', 'Media', 'Feedback', 'Overlays', 'Navigation', 'Screens'] as const
export type Group = (typeof groups)[number]

export interface PageModule {
  /** The page: it shows each variant and each state of one component. */
  default: ComponentType
  title: string
  group: Group
}

export type Page = { id: string } & ({ module: PageModule; error?: undefined } | { module?: undefined; error: string })

const files = import.meta.glob<PageModule>('./pages/*.tsx')

/** The id of a page: the name of its file with no extension. */
export const pageId = (file: string): string => file.replace(/^.*\//, '').replace(/\.tsx$/, '')

export const pageIds: string[] = Object.keys(files).map(pageId)

/** Loads each page. A page with an error in its file has the text of the error. */
export async function loadPages(): Promise<Page[]> {
  const entries = Object.entries(files)
  const results = await Promise.allSettled(entries.map(([, load]) => load()))
  return results.map((result, i): Page => {
    const id = pageId(entries[i]?.[0] ?? '')
    if (result.status === 'rejected') return { id, error: String(result.reason) }
    const { default: component, title, group } = result.value
    if (!component || !title || !groups.includes(group)) return { id, error: 'The page needs a default export, a title, and a known group' }
    return { id, module: result.value }
  })
}

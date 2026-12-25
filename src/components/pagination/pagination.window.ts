// The pages that show (contract: ir/contracts/pagination.json, pagination/window).

/** A page, or the gap after a page. */
export type PageSlot = number | 'gap'

/**
 * The first page, the last page, the current page, and the pages next to it. At an end of the list, three pages show.
 * A gap of one page shows the page: the sign of the gap is not shorter than the page.
 */
export function pageWindow(page: number, pageCount: number): PageSlot[] {
  const near = page <= 1 ? [1, 2, 3] : page >= pageCount ? [pageCount - 2, pageCount - 1, pageCount] : [page - 1, page, page + 1]
  const shown = [...new Set([1, ...near, pageCount])].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b)
  return shown.flatMap((n, i): PageSlot[] => {
    const before = shown[i - 1]
    if (before === undefined || n - before === 1) return [n]
    return n - before === 2 ? [n - 1, n] : ['gap', n]
  })
}

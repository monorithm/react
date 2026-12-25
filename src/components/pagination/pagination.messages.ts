// The texts of the Pagination: the English default. An app gives its own texts with the prop messages. A text with a number
// is a function: each language has its own plural forms.
export interface PaginationMessages {
  /** The name of a page for assistive technology, with the number that shows: "Page 3". */
  page: (page: number) => string
  previousPage: string
  nextPage: string
  /** The count of the items: "20 of 86". Add the name of the items, for example "20 of 86 orders". */
  count: (shown: number, total: number) => string
  /** The button that adds items at the end of the list, and its text while they load. */
  loadMore: string
  loading: string
}

/** The English texts. The numbers have the format of the locale. */
export function englishMessages(number: (value: number) => string): PaginationMessages {
  return {
    page: (page) => `Page ${number(page)}`,
    previousPage: 'Previous page',
    nextPage: 'Next page',
    count: (shown, total) => `${number(shown)} of ${number(total)}`,
    loadMore: 'Load more',
    loading: 'Loading',
  }
}

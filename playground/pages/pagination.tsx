// The page of the Pagination: the automatic layout, only the pages, and only Load more.
import { useState } from 'react'
import { Pagination } from '@monorithm/react/components/pagination'
import { Section } from '../section'

export const title = 'Pagination'
export const group = 'Navigation'

const TOTAL = 86
const SIZE = 20

export default function PaginationPage() {
  const [page, setPage] = useState(1)
  const [middle, setMiddle] = useState(6)
  const [shown, setShown] = useState(SIZE)
  const [loading, setLoading] = useState(false)
  const load = () => {
    setLoading(true)
    setTimeout(() => {
      setShown((n) => Math.min(n + SIZE, TOTAL))
      setLoading(false)
    }, 800)
  }
  const messages = { count: (n: number, total: number) => `${n} of ${total} orders`, loading: 'Loading orders' }
  const more = { shown, total: TOTAL, loading, onLoadMore: load, messages }
  return (
    <>
      <Section title="Automatic: pages from 768 px, Load more below it" column>
        <Pagination page={page} pageCount={Math.ceil(TOTAL / SIZE)} onPageChange={setPage} label="Pages of the orders" {...more} />
      </Section>
      <Section title="Pages" column>
        <Pagination layout="pages" page={middle} pageCount={12} onPageChange={setMiddle} label="Pages of the messages" />
      </Section>
      <Section title="Load more" column>
        <Pagination layout="load-more" {...more} />
      </Section>
    </>
  )
}

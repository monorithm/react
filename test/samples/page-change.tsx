// The examples of the README for a change of the page, as an app has them. The type check examines this file, the unit test of the App shell
// compares it with the README, and the browser test of the motion runs it.
import { addTransitionType, startTransition, useState, ViewTransition } from 'react'
import { AppShell, changePage } from '@monorithm/react/components/app-shell'
import { IconBox } from '@monorithm/react/icons'

const destinations = ['home', 'orders'].map((value) => ({ value, label: value, icon: <IconBox />, href: `#${value}` }))
const groups = [{ destinations }]

/** The app changes the page with changePage. */
export function PageChange() {
  const [page, setPage] = useState('home')
  const content = <h1>{page}</h1>
  return (
    <AppShell
      label="Main"
      groups={groups}
      current={page}
      onSelect={(value, event) => {
        event.preventDefault()
        changePage(() => setPage(value))
      }}
    >
      {content}
    </AppShell>
  )
}

/** React starts the view transition. */
export function ReactPageChange() {
  const [page, setPage] = useState('home')
  const content = <h1>{page}</h1>
  const openPage = (value: string) =>
    startTransition(() => {
      addTransitionType('mono-page')
      setPage(value)
    })
  return (
    <>
      <button type="button" onClick={() => openPage('orders')}>
        Open the orders
      </button>
      <button type="button" onClick={() => startTransition(() => setPage('home'))}>
        Go back
      </button>
      <ViewTransition default={{ 'mono-page': 'auto', default: 'none' }}>
        <AppShell label="Main" groups={groups} current={page}>
          {content}
        </AppShell>
      </ViewTransition>
    </>
  )
}

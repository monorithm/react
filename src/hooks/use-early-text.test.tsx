// The tests of the text that the user types before the page runs. See src/hooks/use-early-text.ts.
import { act, render } from '@testing-library/react'
import { useId } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { useEarlyText } from './use-early-text'

it('useEarlyText: gives the text of the user in the hydration, and null on a server and in each other render', async () => {
  const seen: (string | null)[] = []
  const Note = () => {
    const id = useId()
    seen.push(useEarlyText(() => document.getElementById(id)))
    return <textarea id={id} aria-label="Note" defaultValue="It is blue." />
  }
  const root = document.createElement('div')
  document.body.append(root)
  root.innerHTML = renderToString(<Note />)
  expect(seen.splice(0)).toEqual([null])
  const note = root.querySelector('textarea') as HTMLTextAreaElement
  note.value = 'It is blue. And red.'
  const page = await act(async () => hydrateRoot(root, <Note />))
  expect(seen.splice(0).every((text) => text === 'It is blue. And red.')).toBe(true)
  // The cause of the hook: at the end of the hydration, the text of the user is not in the element any more.
  expect(note.value).toBe('It is blue.')
  act(() => page.unmount())
  root.remove()
  render(<Note />)
  expect(new Set(seen)).toEqual(new Set([null]))
})

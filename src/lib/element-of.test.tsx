// The control of an app that comes as a lazy node. A server component gives such a node when its data comes in more than one
// part, for example in a long list. The node has no props.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lazy, type ReactElement, type ReactNode, Suspense } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../components/button/button'
import { Menu } from '../components/menu/menu'
import { Popover } from '../components/popover/popover'
import { Tooltip } from '../components/tooltip/tooltip'
import { elementOf } from './element-of'

/** The type of React has only a component in the module, but the server gives an element. */
const lazyNode = (element: ReactElement) => lazy(async () => ({ default: element }) as never) as unknown as ReactElement
const control = (name: string) => (
  <Button id={`own-${name}`} aria-describedby="note">
    {name}
  </Button>
)

describe('elementOf', () => {
  it('an element keeps its type and its props, and it has the same key as a lazy node in its place', async () => {
    const element = control('Save')
    const { type, props, key } = elementOf(element)
    expect([type, props]).toEqual([element.type, element.props])
    let lazyKey: string | null = null
    const Look = ({ children }: { children: ReactElement }) => {
      lazyKey = elementOf(children).key
      return null
    }
    render(
      <Suspense fallback="Loading">
        <Look>{lazyNode(element)}</Look>
      </Suspense>,
    )
    await vi.waitFor(() => expect(lazyKey).not.toBeNull())
    expect(key).toBe(lazyKey)
  })

  it('a control stays in the page with its focus when the next render gives the element in place of the lazy node', async () => {
    const page = (save: ReactElement, details: ReactElement) => (
      <Suspense fallback="Loading">
        <Tooltip label="Save the list">{save}</Tooltip>
        <Popover title="Details" trigger={details}>
          A text
        </Popover>
      </Suspense>
    )
    const { rerender } = render(page(lazyNode(control('Save')), lazyNode(control('Details'))))
    for (const name of ['Save', 'Details']) {
      const button = await screen.findByRole('button', { name })
      button.focus()
      rerender(page(control('Save'), control('Details')))
      expect([screen.getByRole('button', { name }) === button, document.activeElement === button]).toEqual([true, true])
      rerender(page(lazyNode(control('Save')), lazyNode(control('Details'))))
      await screen.findByRole('button', { name })
    }
  })

  it.each<[string, ReactNode]>([
    ['two controls', [control('Save'), control('Print')]],
    ['a text', 'Save'],
    ['no control', null],
  ])('%s: an error tells the app to give one element', (_, wrong) => {
    expect(() => elementOf(wrong as ReactElement)).toThrow('Give one element as the control')
  })

  it('Tooltip, Menu, and Popover operate with a lazy control, and it keeps its props', async () => {
    render(
      <Suspense fallback="Loading">
        <Tooltip label="Save the list">{lazyNode(control('Save'))}</Tooltip>
        <Menu label="Actions" trigger={lazyNode(control('More'))} items={[{ label: 'Print' }]} />
        <Popover title="Details" trigger={lazyNode(control('Details'))}>
          A text
        </Popover>
        <p id="note">Note</p>
      </Suspense>,
    )
    const save = await screen.findByRole('button', { name: 'Save' })
    const more = screen.getByRole('button', { name: 'More' })
    const details = screen.getByRole('button', { name: 'Details' })
    expect([save, more, details].map((button) => button.id)).toEqual(['own-Save', 'own-More', 'own-Details'])
    expect([save, more, details].every((button) => button.getAttribute('aria-describedby')?.split(' ').includes('note'))).toBe(true)
    await userEvent.tab()
    expect(save.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2)
    await userEvent.click(more)
    expect(await screen.findByRole('menuitem', { name: 'Print' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(details)
    expect(await screen.findByText('A text')).toBeTruthy()
  })
})

// The control of the app that opens an overlay. Each overlay of the package gives it to Base UI through TriggerElement.
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { BottomSheet } from '../components/bottom-sheet'
import { Button } from '../components/button'
import { CommandMenu } from '../components/command-menu'
import { Dialog } from '../components/dialog'
import { DocumentViewer } from '../components/document-viewer'
import { Menu } from '../components/menu'
import { Popover } from '../components/popover'

/** A component of the app that sets its own disabled state, and then gives each other property to the button. */
const Locked = ({ disabled = true, ...props }: { disabled?: boolean }) => (
  <Button disabled={disabled} {...props}>
    Open
  </Button>
)

const overlays: [name: string, overlay: (trigger: ReactElement) => ReactElement][] = [
  ['BottomSheet', (trigger) => <BottomSheet title="Comments" history={false} trigger={trigger} />],
  ['CommandMenu', (trigger) => <CommandMenu groups={[{ label: 'Pages', commands: [{ id: 'home', label: 'Home', onSelect: () => {} }] }]} trigger={trigger} />],
  ['Dialog', (trigger) => <Dialog title="Delete the list?" description="You cannot get it back." confirmLabel="Delete" cancelLabel="Keep" onConfirm={() => {}} trigger={trigger} />],
  ['DocumentViewer', (trigger) => <DocumentViewer name="Order.pdf" pages={[{ src: '/1.png', alt: 'Page 1', width: 10, height: 10 }]} trigger={trigger} />],
  ['Menu', (trigger) => <Menu label="Actions" trigger={trigger} items={[{ label: 'Copy', onSelect: () => {} }]} />],
  ['Popover', (trigger) => <Popover title="Share the list" trigger={trigger}>Text</Popover>],
]

const opened = () => screen.queryByRole('dialog') ?? screen.queryByRole('alertdialog') ?? screen.queryByRole('menu')

describe.each(overlays)('the trigger of %s', (_, overlay) => {
  it('keeps the disabled state that a component of the app sets in itself, and does not open the overlay', async () => {
    render(overlay(<Locked />))
    const button = screen.getByRole('button', { name: /^Open/ })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    await userEvent.click(button)
    // A menu opens a moment after the press.
    await act(() => new Promise((next) => setTimeout(next, 50)))
    expect(opened()).toBeNull()
  })

  it('opens the overlay when the component of the app is not disabled', async () => {
    render(overlay(<Locked disabled={false} />))
    await userEvent.click(screen.getByRole('button', { name: /^Open/ }))
    await waitFor(() => expect(opened()).not.toBeNull())
  })
})

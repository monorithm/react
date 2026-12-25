// The tests of the layer of an overlay, with the real modal surfaces of the package. If a surface changes its class, one of
// these tests fails.
import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BottomSheet } from '../components/bottom-sheet/bottom-sheet'
import { Combobox } from '../components/combobox/combobox'
import { Dialog } from '../components/dialog/dialog'
import { media } from '../hooks/use-media-query'
import { overlayLayer } from './overlay-layer'

const POPOVER = 'z-(--mono-layer-popover)'
const DIALOG = 'z-(--mono-layer-dialog)'

afterEach(() => vi.unstubAllGlobals())

describe('the layer of an overlay', () => {
  it('is the layer of a popover on the page, and with no trigger', () => {
    render(<button type="button">Open</button>)
    expect(overlayLayer(screen.getByRole('button'))).toBe(POPOVER)
    expect(overlayLayer(null)).toBe(POPOVER)
  })

  // A side sheet is not modal: it has the layer of a popover.
  it.each([
    ['bottom', DIALOG],
    ['side', POPOVER],
  ] as const)('is the layer of a bottom sheet for a trigger in it, in the layout %s', async (layout, layer) => {
    render(
      <BottomSheet title="Options" layout={layout} defaultOpen>
        <button type="button">Inside</button>
      </BottomSheet>,
    )
    expect(overlayLayer(await screen.findByRole('button', { name: 'Inside' }))).toBe(layer)
  })

  it('is the layer of a dialog for a trigger in it', async () => {
    render(<Dialog title="Delete this file?" description="You cannot get it back." confirmLabel="Delete file" cancelLabel="Keep file" onConfirm={() => {}} defaultOpen />)
    expect(overlayLayer(await screen.findByRole('button', { name: 'Delete file' }))).toBe(DIALOG)
  })

  it.each([
    ['full-screen search', true, DIALOG],
    ['popover', false, POPOVER],
  ] as const)('for an element in the list of a combobox, the list is a %s', async (_, phone, layer) => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: phone && query === media.belowTablet, addEventListener() {}, removeEventListener() {} }))
    render(<Combobox label="City" options={[{ value: 'a', label: 'Alpha' }]} />)
    await userEvent.click(screen.getByRole('combobox'))
    expect(overlayLayer(await screen.findByRole('option', { name: 'Alpha' }))).toBe(layer)
  })

  it('goes on: an overlay in an overlay in a modal surface has the same layer', async () => {
    render(
      <BottomSheet title="Options" defaultOpen>
        <button type="button">Inside</button>
      </BottomSheet>,
    )
    // The positioner of the first overlay is in its own portal. Only its class tells that it came from a modal surface.
    render(
      <div className={`${overlayLayer(await screen.findByRole('button', { name: 'Inside' }))} outline-none`}>
        <input aria-label="In the popover" />
      </div>,
    )
    expect(overlayLayer(screen.getByLabelText('In the popover'))).toBe(DIALOG)
  })
})

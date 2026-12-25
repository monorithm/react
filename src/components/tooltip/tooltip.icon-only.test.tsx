// The tip of each control that shows only an icon (contract: tooltip, the clause icon-only). The controls that are not an
// IconButton give it themselves. The tests of the playground look for a control with no tip on each page (test/icon-tips.ts).
import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { iconsWithNoTip } from '@monorithm/react/test/icon-tips'
import { IconSidebar } from '@monorithm/react/icons'
import { durationTooltipDelay } from '@monorithm/react/tokens/numbers'
import { AudioPlayer } from '../audio-player'
import { AudioRecorder } from '../audio-recorder'
import { Chip } from '../chip'
import { Combobox } from '../combobox'
import { DatePicker } from '../date-picker'
import { FileUpload } from '../file-upload'
import { Gallery } from '../gallery'
import { ImageFrame } from '../image-frame'
import { Menu } from '../menu'
import { MultiCombobox } from '../multi-combobox'
import { Pagination } from '../pagination'
import { SegmentedControl } from '../segmented-control'
import { VideoPlayer } from '../video-player'
import { Tooltip } from './tooltip'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const tips = () => screen.queryAllByRole('tooltip', { hidden: true }).map((el) => el.textContent)
const hover = (el: Element) => {
  fireEvent.pointerOver(el, { pointerType: 'mouse' })
  act(() => void vi.advanceTimersByTime(durationTooltipDelay))
}
/** The text of the tip of each control of the page that has one. */
const tipsOf = () =>
  [...document.querySelectorAll('[data-mono-tip]')].flatMap((control) => {
    hover(control)
    const texts = tips()
    fireEvent.pointerOver(document.body, { pointerType: 'mouse' })
    return [texts.join(' and ') || `${control.getAttribute('aria-label')} shows no tip`]
  })

const colors = [
  { value: 'blue', label: 'Blue' },
  { value: 'red', label: 'Red' },
]
const icon = <IconSidebar />

const CASES: Record<string, [element: ReactElement, texts: string[]]> = {
  'audio-player': [<AudioPlayer src="message.mp3" title="A message" duration={12} />, ['Play audio']],
  'audio-recorder, for a finger and for a pointer': [
    <>
      <AudioRecorder mode="hold" onSend={() => {}} />
      <AudioRecorder mode="toggle" onSend={() => {}} />
    </>,
    ['Record audio', 'Record audio'],
  ],
  'chip, a value': [<Chip variant="input" onRemove={() => {}}>Blue</Chip>, ['Remove Blue']],
  'chip, a disabled value': [<Chip variant="input" onRemove={() => {}} disabled disabledReason="A sent order does not change">Blue</Chip>, ['A sent order does not change']],
  'chip, a value in a tooltip': [<Tooltip label="Added by Sam"><Chip variant="input" onRemove={() => {}}>Blue</Chip></Tooltip>, ['Added by Sam']],
  combobox: [<Combobox label="Color" options={colors} defaultValue="blue" />, ['Clear', 'Show the options']],
  'date-picker': [<DatePicker label="Day" locale="en" today="2026-11-20" native={false} />, ['Open the calendar']],
  'file-upload': [<FileUpload label="Photos" onUpload={async () => {}} defaultValue={[{ id: 'a', name: 'front.jpg', kind: 'image', state: 'ready' }]} />, ['Remove front.jpg']],
  gallery: [<Gallery title="A bag" photos={[{ src: 'front.jpg' }, { src: 'back.jpg' }]} />, ['Previous photo', 'Next photo', 'Open the full-screen viewer']],
  menu: [<Menu label="More actions" icon={icon} items={[{ label: 'Print' }]} />, ['More actions']],
  'menu, disabled': [<Menu label="More actions" icon={icon} disabled disabledReason="Select a row first" items={[{ label: 'Print' }]} />, ['Select a row first']],
  'menu, with a label': [<Menu label="More actions" items={[{ label: 'Print' }]} />, []],
  'multi-combobox': [<MultiCombobox label="Colors" options={colors} defaultValue={['blue', 'red']} />, ['Remove Blue', 'Remove Red', 'Show the options']],
  pagination: [<Pagination layout="pages" page={2} pageCount={5} />, ['Previous page', 'Next page']],
  'pagination, links': [<Pagination layout="pages" page={1} pageCount={5} href={(page) => `?page=${page}`} />, ['Previous page', 'Next page']],
  'segmented-control': [
    <SegmentedControl
      label="Layout"
      defaultValue="grid"
      segments={[
        { value: 'grid', label: 'Grid', icon, iconOnly: true },
        { value: 'list', label: 'List', icon, iconOnly: true, disabled: true, disabledReason: 'The list has no photo' },
      ]}
    />,
    ['Grid', 'The list has no photo'],
  ],
  'segmented-control, with labels': [<SegmentedControl label="Layout" defaultValue="grid" segments={[{ value: 'grid', label: 'Grid', icon }, { value: 'list', label: 'List', icon }]} />, []],
  'video-player': [<VideoPlayer src="clip.mp4" title="A clip" />, ['Play video', 'Turn off sound']],
}

describe('the tips of the controls with only an icon', () => {
  it.each(Object.entries(CASES))('tooltip/icon-only: %s', (_, [element, texts]) => {
    render(element)
    expect(tipsOf()).toEqual(texts)
    expect(iconsWithNoTip(document.body)).toEqual([])
  })

  it('tooltip/icon-only: the action of a failed image has a tip only while its label is not in view', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    fireEvent.error(container.querySelector('[data-part="image"]')!)
    expect(tipsOf()).toEqual(['Try again'])
    // The frame becomes wide: the label shows. A test environment has no layout, thus the test gives the width.
    Object.defineProperty(container.querySelector('[data-part="action"]'), 'offsetWidth', { value: 60 })
    expect(tipsOf()).toEqual(['null shows no tip'])
    // Also with the keyboard.
    const retry = screen.getByRole('button', { name: 'Try again' })
    act(() => retry.focus())
    fireEvent.keyUp(retry, { key: 'Tab' })
    expect(tips()).toEqual([])
  })

  it('tooltip/icon-only: the rule finds a control that has an icon, no text next to it, and no tip', () => {
    render(
      <>
        <button type="button" aria-label="Close" data-part="close">{icon}</button>
        <a href="#top" aria-label="Go up">{icon}<span className="sr-only">Up</span></a>
        <button type="button">{icon}Save</button>
        <p><button type="button" aria-label="Print">{icon}</button> Print</p>
        <p><button type="button" aria-label="Delete">{icon}</button> Delete the file?</p>
        <button type="button" aria-label="Search" data-mono-tip="">{icon}</button>
        <div data-mono="field"><button type="button" role="combobox" aria-label="Country" aria-expanded="false" aria-controls="list">{icon}</button></div>
      </>,
    )
    expect(iconsWithNoTip(document.body)).toEqual(['no component/close: Close', 'no component/a: Go up', 'no component/button: Delete'])
  })
})

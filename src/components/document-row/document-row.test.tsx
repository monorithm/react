// The tests of the Document row. Each name starts with the id of a clause of ir/contracts/document-row.json. The cut of
// the name in a narrow row and the height are in the browser test.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { DocumentList, DocumentRow } from './document-row'
import { fileType, formatAmount, formatFileSize, formatPercent, isViewable, splitFileName } from './document-row.format'

const contract = loadContract('document-row')
const part = (name: string, root: ParentNode = document) => root.querySelector(`[data-part="${name}"]`) as HTMLElement | null

afterEach(() => vi.unstubAllGlobals())

describe('DocumentRow', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'details', 'name-cut', 'direction', 'view', 'action-name', 'uploading', 'not-done', 'examining', 'refused', 'failed',
        'announce', 'size', 'density', 'no-direct-feedback',
      ].map((c) => `document-row/${c}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('document-row/role: a list with a name, and a group for each file', () => {
    render(
      <DocumentList label="Statements">
        <DocumentRow key="a" name="october.pdf" size={240_000} />
        <DocumentRow key="b" name="november.pdf" size={250_000} />
      </DocumentList>,
    )
    const items = within(screen.getByRole('list', { name: 'Statements' })).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0] as HTMLElement).getByRole('group', { name: 'october.pdf' })).toBeTruthy()
  })

  it('document-row/role: axe finds no violation in each state', async () => {
    const { container } = render(
      <DocumentList label="Files">
        <DocumentRow key="1" name="report.pdf" size={240_000} details="3 pages" onView={() => {}} onDownload={() => {}} />
        <DocumentRow key="2" name="note.pdf" size={240_000} state="uploading" uploaded={96_000} onCancel={() => {}} />
        <DocumentRow key="3" name="photo.jpg" state="examining" />
        <DocumentRow key="4" name="list.docx" state="refused" message="You cannot use this file type. Use PDF, JPG, or PNG." onRemove={() => {}} />
        <DocumentRow key="5" name="scan.pdf" state="failed" onRetry={() => {}} onRemove={() => {}} />
      </DocumentList>,
    )
    expect(await violations(container)).toEqual([])
  })

  it('document-row/details: the type, the size, and one more fact', () => {
    render(<DocumentRow name="report-october.pdf" size={240_000} details="3 pages" locale="en" />)
    expect(part('page')?.textContent).toBe('PDF')
    expect(part('details')?.textContent).toBe('PDF \u00b7 240 KB \u00b7 3 pages')
  })

  it('document-row/details: the size has the unit and the digits of the language of the user', () => {
    expect([0, 1, 999, 18_000, 1_440_000, 15_000_000, 2_000_000_000].map((b) => formatFileSize(b, { locale: 'en' }))).toEqual([
      '0 KB', '1 KB', '1 KB', '18 KB', '1.4 MB', '15 MB', '2 GB',
    ])
    expect(formatFileSize(1_440_000, { locale: 'fr' })).toMatch(/^1,4.Mo$/)
    expect(formatFileSize(15_040_000, { locale: 'en', up: true })).toBe('15.1 MB')
    expect(fileType('photo.final.jpeg')).toBe('JPEG')
    expect(fileType('README')).toBe('')
  })

  it('document-row/name-cut: the second part keeps the end of the name and the extension', () => {
    expect(splitFileName('payout-statement-october-2026.pdf')).toEqual(['payout-statement-october-', '2026.pdf'])
    expect(splitFileName('a.pdf')).toEqual(['', 'a.pdf'])
    expect(splitFileName('no extension here')).toEqual(['no extension ', 'here'])
    // A letter with an accent stays in one piece.
    expect(splitFileName('re\u0301sume\u0301.pdf')).toEqual(['re\u0301', 'sume\u0301.pdf'])
  })

  it('document-row/name-cut: assistive technology reads the full name one time', () => {
    render(<DocumentRow name="payout-statement-october-2026.pdf" />)
    const name = part('name') as HTMLElement
    const read = [...name.children].filter((el) => el.getAttribute('aria-hidden') !== 'true').map((el) => el.textContent)
    expect(read).toEqual(['payout-statement-october-2026.pdf'])
    expect(name.title).toBe('payout-statement-october-2026.pdf')
  })

  it('document-row/direction: the name has the direction of its own text', () => {
    render(<DocumentRow name="report.pdf" />)
    expect(part('name')?.getAttribute('dir')).toBe('auto')
  })

  it('document-row/view: PDF files and images have the view action; the other types have only download', () => {
    const { rerender } = render(<DocumentRow name="report.pdf" onView={() => {}} onDownload={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['View report.pdf', 'Download report.pdf'])
    rerender(<DocumentRow name="orders.csv" onView={() => {}} onDownload={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Download orders.csv'])
    expect(['PDF', 'JPG', 'PNG', 'DOCX', 'SVG'].map(isViewable)).toEqual([true, true, true, false, false])
  })

  it('document-row/action-name: each action has the verb and the file name, and calls the app', async () => {
    const calls: string[] = []
    const { rerender } = render(<DocumentRow name="report.pdf" onView={() => calls.push('view')} onDownload={() => calls.push('download')} />)
    await userEvent.click(screen.getByRole('button', { name: 'View report.pdf' }))
    await userEvent.click(screen.getByRole('button', { name: 'Download report.pdf' }))
    rerender(<DocumentRow name="report.pdf" size={10} state="uploading" uploaded={1} onCancel={() => calls.push('cancel')} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel the upload of report.pdf' }))
    rerender(<DocumentRow name="report.pdf" state="failed" onRetry={() => calls.push('retry')} onRemove={() => calls.push('remove')} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try the upload of report.pdf again' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove report.pdf' }))
    expect(calls).toEqual(['view', 'download', 'cancel', 'retry', 'remove'])
  })

  it('document-row/uploading: the bar, the percentage, and the amount', () => {
    render(<DocumentRow name="note.pdf" size={240_000} state="uploading" uploaded={96_000} locale="en" />)
    const bar = screen.getByRole('progressbar', { name: 'Uploading note.pdf' })
    expect(bar.getAttribute('aria-valuenow')).toBe('40')
    expect(bar.getAttribute('aria-valuetext')).toBe('40% \u00b7 96 of 240 KB')
    expect(part('amount')?.textContent).toBe('40% \u00b7 96 of 240 KB')
    expect(formatAmount(1_250_000, 4_800_000, { locale: 'en' })).toEqual(['1.2', '4.8 MB'])
  })

  it('document-row/not-done: the percentage rounds down', () => {
    expect(formatPercent(0.999, 'en')).toBe('99%')
    render(<DocumentRow name="note.pdf" size={1000} state="uploading" uploaded={999} locale="en" />)
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('99')
  })

  it('document-row/examining: the text shows, and no action opens the file', () => {
    render(<DocumentRow name="photo.jpg" state="examining" onView={() => {}} onDownload={() => {}} />)
    expect(screen.getByText('Examining the file')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('document-row/refused: the problem is in the text, and the row has the action Remove', () => {
    render(<DocumentRow name="list.docx" state="refused" message="You cannot use this file type. Use PDF, JPG, or PNG." onView={() => {}} onRemove={() => {}} />)
    expect(part('message')?.textContent).toBe('You cannot use this file type. Use PDF, JPG, or PNG.')
    expect(part('page')?.className).toContain('danger-text')
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Remove'])
  })

  it('document-row/failed: the row stays with the problem, Try again, and Remove', () => {
    render(<DocumentRow name="scan.pdf" state="failed" onRetry={() => {}} onRemove={() => {}} />)
    expect(part('message')?.textContent).toBe('The upload did not complete.')
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })

  it('document-row/announce: a file in progress is a live region with its name; the amount is not in it', () => {
    const { rerender } = render(<DocumentRow name="scan.pdf" size={10} state="uploading" uploaded={1} />)
    const region = part('text') as HTMLElement
    expect(region.getAttribute('role')).toBe('status')
    expect(region.getAttribute('aria-atomic')).toBe('true')
    expect(part('uploading')?.getAttribute('aria-live')).toBe('off')
    rerender(<DocumentRow name="scan.pdf" size={10} state="ready" />)
    expect(part('text')).toBe(region)
    expect(region.getAttribute('role')).toBe('status')
  })

  it('document-row/announce: a file that is ready from the start is not a live region', () => {
    render(<DocumentRow name="scan.pdf" size={10} />)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('document-row/size and document-row/density: the page has the height of the contract, and the actions have the control size', () => {
    render(<DocumentRow name="report.pdf" onDownload={() => {}} />)
    expect(part('page')?.className).toContain('h-(--mono-document-row-page-height)')
    expect(contract.geometry['page.height']).toEqual({ value: 44, unit: 'px' })
    expect(screen.getByRole('button').className).toContain('h-(--mono-size-control-md)')
  })

  it('document-row/no-direct-feedback: only the buttons emit a moment, and nothing starts a haptic or a sound', async () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <DocumentRow name="report.pdf" onDownload={() => {}} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(events.map((e) => e.source)).toEqual(['icon-button'])
    expect(vibrate).not.toHaveBeenCalled()
  })
})

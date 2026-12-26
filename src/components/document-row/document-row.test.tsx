// The tests of the Document row. Each name starts with the id of a clause of ir/contracts/document-row.json. The cut of
// the name in a narrow row and the height are in the browser test.
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { DocumentList, DocumentRow } from './document-row'
import { fileType, formatAmount, formatFileSize, formatPercent, isViewable, splitFileName, uploadFraction } from './document-row.format'

const contract = loadContract('document-row')
const part = (name: string, root: ParentNode = document) => root.querySelector(`[data-part="${name}"]`) as HTMLElement | null

describe('DocumentRow', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'details', 'name-cut', 'direction', 'view', 'action-name', 'uploading', 'not-done', 'examining', 'refused', 'failed',
        'announce', 'focus', 'size', 'page', 'density', 'no-direct-feedback', 'forced-colors',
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
        <DocumentRow key="4" name="list.docx" state="refused" error="You cannot use this file type. Use PDF, JPG, or PNG." onRemove={() => {}} />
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

  it('document-row/action-name: the app gives the texts in the language of the user', () => {
    render(<DocumentRow name="rapport.pdf" state="failed" onRemove={() => {}} messages={{ failed: 'Envoi incomplet.', remove: 'Retirer', removeName: (name) => `Retirer ${name}` }} />)
    expect(part('message')?.textContent).toBe('Envoi incomplet.')
    expect(screen.getByRole('button', { name: 'Retirer rapport.pdf' }).textContent).toBe('Retirer')
  })

  it('document-row/action-name: a translation that is missing keeps the English text', () => {
    render(<DocumentRow name="report.pdf" state="failed" onRemove={() => {}} messages={{ remove: undefined, removeName: undefined }} />)
    expect(screen.getByRole('button', { name: 'Remove report.pdf' }).textContent).toBe('Remove')
  })

  it('document-row/details: the size has the unit and the digits of the language of the user', () => {
    expect([0, 1, 999, 18_000, 1_440_000, 15_000_000, 2_000_000_000].map((b) => formatFileSize(b, { locale: 'en' }))).toEqual([
      '0 KB', '1 KB', '1 KB', '18 KB', '1.4 MB', '15 MB', '2 GB',
    ])
    expect([999_499, 999_999, 999_999_999].map((b) => formatFileSize(b, { locale: 'en' }))).toEqual(['999 KB', '1 MB', '1 GB'])
    expect(formatFileSize(1_440_000, { locale: 'fr' })).toMatch(/^1,4.Mo$/)
    expect(formatFileSize(15_040_000, { locale: 'en', up: true })).toBe('15.1 MB')
    expect(fileType('photo.final.jpeg')).toBe('JPEG')
    expect(fileType('README')).toBe('')
  })

  it('document-row/name-cut: a copy of the name gives the full name one time', () => {
    const name = 'payout-statement-october-2026.pdf'
    render(<DocumentRow name={name} size={240_000} locale="en" />)
    const [start, kept, extension] = [...(part('name')?.querySelectorAll('[aria-hidden]') ?? [])].map((el) => (el.querySelector('span') ?? el).firstChild as Text) as [Text, Text, Text]
    const details = part('details')?.querySelector('bdi')?.firstChild as Text
    /** The text that the row puts in the copy. With null, the browser copies the selection. */
    const copy = (from: Text, at: number, to: Text, end: number) => {
      getSelection()?.setBaseAndExtent(from, at, to, end)
      const setData = vi.fn()
      const byBrowser = fireEvent.copy(part('name') as HTMLElement, { clipboardData: { setData } })
      return byBrowser ? null : setData.mock.calls
    }
    const full = [['text/plain', name]]
    // The full name, and three clicks on each part: the selection ends at the start of the next element.
    expect(copy(start, 0, extension, 4)).toEqual(full)
    expect([copy(start, 0, kept, 0), copy(kept, 0, extension, 0), copy(extension, 0, details, 0), copy(kept, 0, kept, 4)]).toEqual([full, full, full, full])
    // Some letters of one part, and a selection with more than the name.
    expect([copy(start, 0, start, 6), copy(start, 0, details, 3)]).toEqual([null, null])
  })

  it('document-row/name-cut: the last characters and the extension are parts of their own', () => {
    const parts = (name: string) => {
      const { start, kept, extension, canCut } = splitFileName(name)
      return [start, kept, extension, canCut]
    }
    expect(parts('payout-statement-october-2026.pdf')).toEqual(['payout-statement-october-', '2026', '.pdf', true])
    expect(parts('no extension here')).toEqual(['no extension ', 'here', '', true])
    // A letter with an accent is one letter.
    expect(parts('re\u0301sume\u0301-04.pdf')).toEqual(['re\u0301sum', 'e\u0301-04', '.pdf', true])
    // A name with no space for a start: the three dots come before the extension. A name of five letters is not cut.
    expect([parts('photo12.pdf'), parts('clips.mp4')]).toEqual([['photo12', '', '.pdf', true], ['clips', '', '.mp4', false]])
  })

  it('document-row/name-cut: the letters of an Arabic word stay joined at the place of the cut', () => {
    const joined = (name: string) => {
      const { start, kept } = splitFileName(name)
      return [start.endsWith('\u200d'), kept.startsWith('\u200d')]
    }
    const [meem, dal, heh] = ['\u0645', '\u062f', '\u0647']
    expect(joined(`${meem.repeat(6)}${heh}${meem.repeat(3)}.pdf`)).toEqual([true, true])
    // A sign on the letter does not change the letter.
    expect(joined(`${meem.repeat(6)}\u064e${heh}${meem.repeat(3)}.pdf`)).toEqual([true, true])
    // This letter does not join the letter after it.
    expect(joined(`${meem.repeat(5)}${dal}${heh}${meem.repeat(3)}.pdf`)).toEqual([false, false])
    expect(joined('statement-2026.pdf')).toEqual([false, false])
    // The writer can end the join, for example in a Persian word, or can make it longer.
    expect(joined(`${meem.repeat(6)}\u200c${heh}${meem.repeat(3)}.pdf`)).toEqual([false, false])
    expect(joined(`${meem.repeat(6)}\u0640${meem.repeat(4)}.pdf`)).toEqual([true, true])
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

  it('document-row/direction: each fact, the amount, and the message have their own direction', () => {
    const { rerender } = render(<DocumentRow name="report.pdf" size={240_000} details="3 pages" locale="en" />)
    const isolated = (name: string) => [...(part(name)?.querySelectorAll('bdi') ?? [])].map((el) => el.textContent)
    expect(isolated('details')).toEqual(['PDF', '240 KB', '3 pages'])
    rerender(<DocumentRow name="report.pdf" size={240_000} state="uploading" uploaded={96_000} locale="en" />)
    expect(part('amount')?.tagName).toBe('BDI')
    rerender(<DocumentRow name="report.pdf" state="refused" error="Use PDF, JPG, or PNG." />)
    expect(isolated('message')).toEqual(['Use PDF, JPG, or PNG.'])
  })

  it('document-row/view: PDF files and images have the view action; the other types have only download', () => {
    const { rerender } = render(<DocumentRow name="report.pdf" onView={() => {}} onDownload={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['View report.pdf', 'Download report.pdf'])
    rerender(<DocumentRow name="orders.csv" onView={() => {}} onDownload={() => {}} />)
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Download orders.csv'])
    expect(['PDF', 'JPG', 'PNG', 'DOCX', 'SVG'].map(isViewable)).toEqual([true, true, true, false, false])
  })

  it('document-row/view: with a type in words, the extension of the name also gives the action', () => {
    const views = (name: string, type: string) => {
      const { unmount } = render(<DocumentRow name={name} type={type} onView={() => {}} onDownload={() => {}} />)
      const count = screen.queryAllByRole('button', { name: `View ${name}` }).length
      unmount()
      return count
    }
    expect([views('photo.jpg', 'Image'), views('contract.pdf', 'Vertrag'), views('scan', 'pdf'), views('logo.svg', 'Image')]).toEqual([1, 1, 1, 0])
  })

  it('document-row/action-name: each action has the verb and the file name, and calls the app', async () => {
    const calls: string[] = []
    const { rerender } = render(<DocumentRow name="report.pdf" onView={() => calls.push('view')} onDownload={() => calls.push('download')} />)
    await userEvent.click(screen.getByRole('button', { name: 'View report.pdf' }))
    await userEvent.click(screen.getByRole('button', { name: 'Download report.pdf' }))
    rerender(<DocumentRow name="report.pdf" size={10} state="uploading" uploaded={1} onCancel={() => calls.push('cancel')} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel the upload of report.pdf' }))
    rerender(<DocumentRow name="report.pdf" state="failed" onRetry={() => calls.push('retry')} onRemove={() => calls.push('remove')} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again: report.pdf' }))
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

  it('document-row/not-done: when the server has each byte, the row shows 99 % until the app gives the next state', () => {
    const { rerender, container } = render(<DocumentRow name="note.pdf" size={9_990_000} state="uploading" uploaded={9_990_000} locale="en" />)
    expect([screen.getByRole('progressbar').getAttribute('aria-valuenow'), part('amount')?.textContent]).toEqual(['99', '99% \u00b7 10 of 10 MB'])
    expect((part('bar')?.firstElementChild as HTMLElement).style.getPropertyValue('--document-fraction')).toBe('0.99')
    expect([uploadFraction(5, 0), uploadFraction(-1, 10), uploadFraction(4, 10)]).toEqual([0, 0, 0.4])
    rerender(<DocumentRow name="note.pdf" size={9_990_000} state="examining" locale="en" />)
    expect(container.textContent).not.toContain('99')
  })

  it('document-row/examining: the text shows, and no action opens the file', () => {
    render(<DocumentRow name="photo.jpg" state="examining" onView={() => {}} onDownload={() => {}} />)
    expect(screen.getByText('Examining the file')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('document-row/refused: the problem is in the text, and the row has the action Remove', () => {
    render(<DocumentRow name="list.docx" state="refused" error="You cannot use this file type. Use PDF, JPG, or PNG." onView={() => {}} onRemove={() => {}} />)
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

  it('document-row/announce: a file that is ready from the start is not a live region, until the user replaces it', () => {
    const { rerender } = render(<DocumentRow name="scan.pdf" size={10} />)
    expect(screen.queryByRole('status')).toBeNull()
    rerender(<DocumentRow name="scan.pdf" size={10} state="uploading" uploaded={1} />)
    rerender(<DocumentRow name="scan.pdf" state="refused" error="Use PDF, JPG, or PNG." />)
    expect(screen.getByRole('status').textContent).toContain('Use PDF, JPG, or PNG.')
    rerender(<DocumentRow name="scan.pdf" size={10} />)
    expect(screen.getByRole('status')).toBe(part('text'))
  })

  it('document-row/focus: at a new state, the focus goes to the first action of the row, or to the row', () => {
    const actions = { onDownload: () => {}, onCancel: () => {}, onRetry: () => {}, onRemove: () => {} }
    const { rerender } = render(<DocumentRow name="scan.pdf" size={10} state="uploading" uploaded={1} {...actions} />)
    screen.getByRole('button', { name: 'Cancel the upload of scan.pdf' }).focus()
    rerender(<DocumentRow name="scan.pdf" state="failed" {...actions} />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again: scan.pdf' }))
    rerender(<DocumentRow name="scan.pdf" state="examining" {...actions} />)
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'scan.pdf' }))
    // The row is not a stop of the Tab key.
    expect(screen.getByRole('group').tabIndex).toBe(-1)
  })

  it('document-row/focus: a change of the state does not take the focus', () => {
    const { rerender } = render(<DocumentRow name="scan.pdf" size={10} state="uploading" uploaded={1} onCancel={() => {}} />)
    rerender(<DocumentRow name="scan.pdf" size={10} onDownload={() => {}} />)
    expect(document.activeElement).toBe(document.body)
  })

  it('document-row/focus: when a row goes away, the focus goes to the next row, then to the previous row, then out of the list', async () => {
    function Files() {
      const [names, setNames] = useState(['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf'])
      return (
        <>
          <DocumentList label="Files">
            {names.map((name) => (
              <DocumentRow key={name} name={name} state="failed" onRemove={() => setNames((all) => all.filter((n) => n !== name))} />
            ))}
          </DocumentList>
          <button type="button">Add a file</button>
        </>
      )
    }
    render(<Files />)
    const remove = (name: string) => screen.getByRole('button', { name: `Remove ${name}` })
    await userEvent.click(remove('a.pdf'))
    expect(document.activeElement).toBe(remove('b.pdf'))
    await userEvent.click(remove('d.pdf'))
    expect(document.activeElement).toBe(remove('c.pdf'))
    await userEvent.keyboard('{Enter}')
    expect(document.activeElement).toBe(remove('b.pdf'))
    await userEvent.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add a file' }))
  })

  it('document-row/size and document-row/density: the page has the height of the contract, and the actions have the control size', () => {
    render(<DocumentRow name="report.pdf" onDownload={() => {}} />)
    expect(part('page')?.className).toContain('h-(--mono-document-row-page-height)')
    expect(contract.geometry['page.height']).toEqual({ value: 44, unit: 'px' })
    expect(screen.getByRole('button').className).toContain('h-(--mono-size-control-md)')
  })

  it('document-row/direction: the texts start at the start side, also in a parent that centers its text', () => {
    const { container } = render(<DocumentRow name="report.pdf" />)
    expect(container.querySelector('[data-mono="document-row"]')?.className).toContain('text-start')
  })

  it('document-row/no-direct-feedback: only the buttons emit a moment, and nothing starts a haptic or a sound', async () => {
    const feedback = watchFeedback()
    const events: MomentEvent[] = []
    render(
      <MomentProvider onMoment={(e) => events.push(e)}>
        <DocumentRow name="report.pdf" onDownload={() => {}} />
      </MomentProvider>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(events.map((e) => e.source)).toEqual(['icon-button'])
    feedback.expectNone()
  })
})

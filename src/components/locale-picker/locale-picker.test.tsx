// The tests of the Locale picker. Each name starts with the id of a clause of ir/contracts/locale-picker.json. The browser
// test (test/browser/locale-picker.browser.test.tsx) measures the clauses that jsdom cannot compute.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { LocalePicker, type LocalePickerProps } from '.'

const contract = loadContract('locale-picker')
const languages = ['en', 'de', 'fr', 'ar', 'zh-Hans', { value: 'ak', name: 'Akan' }]
const Picker = (props: Partial<LocalePickerProps>) => (
  <LocalePicker languages={languages} regions={['US', 'DE', 'GH', 'EG']} systemLocales={['fr-CA', 'de-DE']} locale="en" name="locale" {...props} />
)

const input = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Language' })
const list = () => screen.getByRole('listbox', { name: 'Language' })
const names = () => [...list().querySelectorAll('[data-part="name"]')].map((name) => name.textContent)
const chosen = () => within(list()).queryAllByRole('option', { selected: true }).map((option) => option.querySelector('[data-part="name"]')?.textContent)
const sent = () => document.querySelector<HTMLInputElement>('input[name="locale"]')
const status = () => document.querySelector('[data-part="status"]')?.textContent
const rows = () =>
  Object.fromEntries(
    [...document.querySelectorAll('[data-part="preview"] [data-part="row"]')].map((row) => [row.querySelector('dt')?.textContent, row.querySelector('dd')?.textContent]),
  )
const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)))
/** The user types in the HTML of the server before the page runs. The focus is in the field, or the user moved on. */
const typeEarly = (field: ReactNode, text: string, stays: boolean) => {
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = renderToString(field)
  const control = container.querySelector<HTMLInputElement>('[data-part="input"]') as HTMLInputElement
  if (stays) control.focus()
  control.value = text
  return Object.assign(render(field, { container, hydrate: true }), { control })
}
async function region(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole('combobox', { name: 'Region of the formats' }))
  await user.click(await screen.findByRole('option', { name }))
}
const Form = ({ onSend, children }: { onSend?: () => void; children: ReactNode }) => (
  <form
    aria-label="Form"
    onSubmit={(event) => {
      event.preventDefault()
      onSend?.()
    }}
  >
    {children}
    <button type="submit">Send</button>
    <button type="reset">Reset</button>
  </form>
)

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
})

describe('LocalePicker', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = [
      'two-choices', 'early-text', 'value', 'system', 'own-name', 'sequence', 'search', 'keyboard', 'role', 'quiet', 'preview', 'no-flag', 'list', 'layout',
      'density', 'direction', 'moment', 'no-direct-feedback', 'forced-colors', 'disabled', 'disabled-focus', 'field-focus', 'reset', 'platform', 'watch',
    ].map((id) => `locale-picker/${id}`)
    expect(contract.clauses.map((clause) => clause.id).filter((id) => !tested.includes(id))).toEqual([])
  })

  it('locale-picker/two-choices: a new language keeps the region, and a new region keeps the language', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Picker defaultValue="en-DE" onValueChange={change} />)
    await user.click(screen.getByRole('option', { name: /Fran\u00e7ais/ }))
    expect(change).toHaveBeenLastCalledWith('fr-DE', { language: 'fr', region: 'DE' })
    await region(user, 'Ghana')
    expect(change).toHaveBeenLastCalledWith('fr-GH', { language: 'fr', region: 'GH' })
    expect(chosen()).toEqual(['Fran\u00e7ais'])
    expect(screen.getByText('The region sets the formats. It does not change the language.')).not.toBeNull()
  })

  it('locale-picker/value: one tag, with the script if it is necessary, and the form sends it', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Picker value="zh-Hans-DE" />)
    expect(sent()?.value).toBe('zh-Hans-DE')
    expect(chosen()).toEqual(['\u7b80\u4f53\u4e2d\u6587'])
    // The app owns the value.
    await user.click(screen.getByRole('option', { name: /Deutsch/ }))
    expect(sent()?.value).toBe('zh-Hans-DE')
    rerender(<Picker value="de-GH" />)
    expect(sent()?.value).toBe('de-GH')
    expect(chosen()).toEqual(['Deutsch'])
  })

  it('locale-picker/value: a tag with no script selects the language with the same script', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const chinese = ['en', 'zh-Hans', 'zh-Hant']
    const { rerender } = render(<Picker languages={chinese} value="zh-CN" onValueChange={change} />)
    expect([chosen(), sent()?.value]).toEqual([['\u7b80\u4f53\u4e2d\u6587'], 'zh-CN'])
    rerender(<Picker languages={chinese} value="zh-TW" onValueChange={change} />)
    expect(chosen()).toEqual(['\u7e41\u9ad4\u4e2d\u6587'])
    // A press on the selected language is not a change. A new region keeps the language of the option.
    await user.click(within(list()).getByRole('option', { selected: true }))
    expect(change).not.toHaveBeenCalled()
    await region(user, 'Ghana')
    expect(change.mock.calls).toEqual([['zh-Hant-GH', { language: 'zh-Hant', region: 'GH' }]])
  })

  it('locale-picker/system: the first language and the first region of the system that the app has', () => {
    const { rerender } = render(<Picker />)
    expect(sent()?.value).toBe('fr-DE')
    rerender(<Picker systemLocales={['zh-CN', 'en-US']} />)
    expect(sent()?.value).toBe('zh-Hans-US')
    // zh-TW has a different script.
    rerender(<Picker systemLocales={['zh-TW', 'ja']} />)
    expect(sent()?.value).toBe('en-US')
    rerender(<Picker systemLocales={undefined} />)
    expect(sent()?.value).toBe('en-US')
  })

  it.each([
    ['de-GH@posix', 'de-GH'],
    ['de_GH.UTF-8', 'de-GH'],
    ['C', 'en-US'],
    ['*', 'en-US'],
  ])('locale-picker/system: a tag that Intl does not know does not stop the page (%s)', (tag, value) => {
    const { rerender } = render(<Picker systemLocales={[tag]} />)
    expect(sent()?.value).toBe(value)
    rerender(<Picker key="saved" systemLocales={['en-US']} defaultValue={tag} />)
    expect(sent()?.value).toBe(value)
  })

  it('locale-picker/system: a language with no usual region gets the region of the system', () => {
    render(<Picker languages={['en', { value: 'tlh', name: 'Sample' }]} systemLocales={['en-GH']} defaultValue="tlh" />)
    expect([sent()?.value, chosen()]).toEqual(['tlh-GH', ['Sample']])
  })

  it('locale-picker/value: a region that the app does not have stays, and the list of regions shows it', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Picker defaultValue="en-GB" />)
    const control = () => screen.getByRole('combobox', { name: 'Region of the formats' })
    expect([control().textContent, sent()?.value]).toEqual(['United Kingdom', 'en-GB'])
    await user.click(control())
    expect((await screen.findAllByRole('option', { name: 'United Kingdom' })).map((option) => option.getAttribute('aria-selected'))).toEqual(['true'])
    // The app loads its regions.
    rerender(<Picker key="loads" regions={[]} systemLocales={['en-DE']} />)
    expect([control().textContent, sent()?.value]).toEqual(['United States', 'en-US'])
    rerender(<Picker key="loads" systemLocales={['en-DE']} />)
    expect([control().textContent, sent()?.value]).toEqual(['Germany', 'en-DE'])
  })

  it('locale-picker/value: a region that the app has is one time in the list of regions', async () => {
    const user = userEvent.setup()
    render(<Picker defaultValue="en-DE" />)
    await user.click(screen.getByRole('combobox', { name: 'Region of the formats' }))
    expect(await screen.findAllByRole('option', { name: 'Germany' })).toHaveLength(1)
  })

  it('locale-picker/own-name: the own name with its language, and the name in the current language', () => {
    render(<Picker locale="fr" />)
    const option = screen.getByRole('option', { name: /Deutsch/ })
    // A bdi element takes its direction from its text.
    expect(option.querySelector('[data-part="name"] bdi')?.closest('[lang]')?.getAttribute('lang')).toBe('de')
    expect(option.querySelector('[data-part="path"]')?.textContent).toBe('Allemand')
    expect(names()).toContain('\u0627\u0644\u0639\u0631\u0628\u064a\u0629')
    expect(names()).toContain('Akan')
  })

  it('locale-picker/own-name: the locale of the page is a tag, an Intl.Locale, or a list of the two', () => {
    const { rerender } = render(<Picker locale={['de-CH', 'en']} />)
    const row = () => screen.getByRole('option', { name: /Fran\u00e7ais/ }).textContent
    expect(row()).toContain('Franz\u00f6sisch')
    const region = () => screen.getByRole('combobox', { name: 'Region of the formats' }).textContent
    expect(region()).toBe('Deutschland')
    rerender(<Picker locale={new Intl.Locale('en')} />)
    expect([row(), region()]).toEqual([expect.stringContaining('French'), 'Germany'])
    rerender(<Picker locale={new Intl.Locale('de')} />)
    expect([row(), region()]).toEqual([expect.stringContaining('Franz\u00f6sisch'), 'Deutschland'])
    // The first letter of a name follows the rules of the language: in Azerbaijani, the capital of i has a dot.
    rerender(<Picker locale="az" />)
    expect(screen.getByRole('option', { name: /English/ }).querySelector('[data-part="path"]')?.textContent).toBe('\u0130ngilis')
  })

  it('locale-picker/sequence, locale-picker/no-flag: the system language first with its note, then the codes, and no flag', () => {
    render(<Picker />)
    expect(names()).toEqual(['Fran\u00e7ais', 'English', 'Deutsch', '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', '\u7b80\u4f53\u4e2d\u6587', 'Akan'])
    expect([...list().querySelectorAll('[data-part="detail"]')].map((detail) => detail.textContent)).toEqual(['Language of the system', 'en', 'de', 'ar', 'zh-Hans', 'ak'])
    expect(document.body.textContent).not.toMatch(/\p{Regional_Indicator}/u)
    expect(document.querySelector('[role="option"] img')).toBeNull()
  })

  it('locale-picker/search: the own name, the name in the current language, and the start of the code', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    for (const [query, result] of [['francais', ['Fran\u00e7ais']], ['german', ['Deutsch']], ['zh', ['\u7b80\u4f53\u4e2d\u6587']], ['ar', ['\u0627\u0644\u0639\u0631\u0628\u064a\u0629']], ['system', []]] as const) {
      await user.clear(input())
      await user.type(input(), query)
      expect(names()).toEqual(result)
    }
    expect(document.querySelector('[data-part="empty"]')?.textContent).toBe('No language matches. Search by the name or by the code, for example de.')
  })

  it('locale-picker/search: the start of the code comes first, and then the full name', async () => {
    const user = userEvent.setup()
    render(<Picker languages={['ckb', 'ku', 'sma', 'se', 'sv']} locale="en" />)
    const found = async (query: string) => {
      await user.clear(input())
      await user.type(input(), query)
      return screen.queryAllByRole('option').map((option) => option.querySelector('[data-part="path"]')?.textContent)
    }
    expect(await found('kurdish')).toEqual(['Kurdish', 'Central Kurdish'])
    expect(await found('s')).toEqual(['Southern Sami', 'Northern Sami', 'Swedish', 'Central Kurdish', 'Kurdish'])
  })

  it('locale-picker/keyboard: the arrows and Enter select, Escape removes the query only', async () => {
    const user = userEvent.setup()
    render(<Picker defaultValue="en-US" />)
    await user.click(input())
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(document.activeElement).toBe(input())
    expect(sent()?.value).toBe('en-US')
    const active = document.getElementById(input().getAttribute('aria-activedescendant') ?? '')
    await user.keyboard('{Enter}')
    expect(chosen()).toEqual([active?.querySelector('[data-part="name"]')?.textContent])
    await user.keyboard('deu{Enter}')
    expect(sent()?.value).toBe('de-US')
    expect(input().value).toBe('deu')
    await user.keyboard('{Escape}')
    expect(input().value).toBe('')
    expect(names()).toHaveLength(6)
    await user.keyboard('{Escape}')
    expect(sent()?.value).toBe('de-US')
  })

  it('locale-picker/keyboard: Escape in an input method corrects only its characters', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    await user.type(input(), 'deu')
    fireEvent.keyDown(input(), { key: 'Escape', isComposing: true })
    expect(input().value).toBe('deu')
  })

  it('locale-picker/keyboard: Enter with no result keeps the query and does not send the form, and Enter that selects does not send it', async () => {
    const user = userEvent.setup()
    const onSend = vi.fn()
    render(
      <Form onSend={onSend}>
        <Picker defaultValue="en-US" />
      </Form>,
    )
    await user.type(input(), 'zzz{Enter}')
    expect([input().value, sent()?.value]).toEqual(['zzz', 'en-US'])
    await user.clear(input())
    await user.type(input(), 'deu{Enter}')
    expect(sent()?.value).toBe('de-US')
    expect(onSend).not.toHaveBeenCalled()
  })

  it('locale-picker/keyboard: Enter goes to an input method that completes a word', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    await user.type(input(), 'zzz')
    // The result of fireEvent is false when the picker stops the default action of the key.
    expect(fireEvent.keyDown(input(), { key: 'Enter', keyCode: 229, isComposing: true })).toBe(true)
    expect(fireEvent.keyDown(input(), { key: 'Enter', keyCode: 13 })).toBe(false)
  })

  it('locale-picker/role: the ref, the id, the description, and the data attributes arrive at the input of the languages', () => {
    const ref = createRef<HTMLElement>()
    render(
      <>
        <Picker ref={ref} id="locale" aria-describedby="note" data-testid="locale" className="mine" />
        <p id="note">Note</p>
      </>,
    )
    expect(ref.current).toBe(input())
    expect([input().id, input().dataset.testid]).toEqual(['locale', 'locale'])
    expect(input().getAttribute('aria-describedby')).toContain('note')
    expect(document.querySelector('.mine')?.getAttribute('data-mono')).toBe('locale-picker')
  })

  it.each([undefined, 'own'])('locale-picker/role: a press on the label gives the focus to the input (id: %s)', async (id) => {
    const user = userEvent.setup()
    render(<Picker id={id} />)
    await user.click(screen.getByText('Language'))
    expect(document.activeElement).toBe(input())
  })

  it('locale-picker/field-focus: the languages, the region, and its list are one field', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <>
        <Picker onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">Next</button>
      </>,
    )
    await user.click(input())
    await user.keyboard('{ArrowDown}{Enter}')
    await region(user, 'Ghana')
    await waitFor(() => expect(screen.getAllByRole('listbox')).toHaveLength(1))
    await wait(50)
    expect(calls).toEqual(['focus'])
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(calls).toEqual(['focus', 'blur']))
  })

  it('locale-picker/field-focus: when the list of the region closes after the focus went to the languages, there is no message', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(<Picker onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />)
    const languages = input()
    await user.click(screen.getByRole('combobox', { name: 'Region of the formats' }))
    await waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('option'))
    await wait(20)
    // The region tells its end when its list goes away. At that time, the focus is already in the languages.
    act(() => languages.focus())
    await user.keyboard('{Escape}')
    await wait(100)
    expect([document.activeElement === languages, calls]).toEqual([true, ['focus']])
  })

  it('locale-picker/field-focus: the end of the focus goes to the handler of the last render', async () => {
    const [first, last] = [vi.fn(), vi.fn()]
    const { rerender } = render(<Picker onBlur={first} />)
    act(() => input().focus())
    rerender(<Picker onBlur={last} />)
    act(() => input().blur())
    await waitFor(() => expect(last).toHaveBeenCalledTimes(1))
    expect(first).not.toHaveBeenCalled()
  })

  it('locale-picker/early-text: the text that the user typed before the page runs stays, and the list shows its results', async () => {
    const { control } = typeEarly(<Picker />, 'deu', true)
    await waitFor(() => expect([control.value, names()]).toEqual(['deu', ['Deutsch']]))
  })

  it('locale-picker/reset: the first language and the first region come back, the app gets them one time, and there is no moment', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    const moments: string[] = []
    const { rerender } = render(
      <MomentProvider onMoment={({ moment }) => moments.push(moment)}>
        <Form>
          <Picker defaultValue="en-US" onValueChange={change} />
        </Form>
      </MomentProvider>,
    )
    const reset = async () => {
      await user.type(input(), 'deu{Enter}')
      await region(user, 'Ghana')
      expect(sent()?.value).toBe('de-GH')
      await waitFor(() => expect(screen.getAllByRole('listbox')).toHaveLength(1))
      change.mockClear()
      moments.length = 0
      await user.click(screen.getByRole('button', { name: 'Reset' }))
      await wait(20)
    }
    await reset()
    expect([sent()?.value, input().value, chosen()]).toEqual(['en-US', '', ['English']])
    expect([change.mock.calls, moments]).toEqual([[['en-US', { language: 'en', region: 'US' }]], []])
    // With no first value, the languages of the system come back.
    rerender(
      <Form>
        <Picker key="system" onValueChange={change} />
      </Form>,
    )
    await reset()
    expect([sent()?.value, change.mock.calls]).toEqual(['fr-DE', [['fr-DE', { language: 'fr', region: 'DE' }]]])
  })

  it('locale-picker/reset: a reset that changes no choice sends no message to the app', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(
      <Form>
        <Picker onValueChange={change} />
      </Form>,
    )
    // The user selects a language, and then the language of the system again.
    await user.type(input(), 'deu{Enter}')
    await user.clear(input())
    await user.type(input(), 'fran{Enter}')
    expect([sent()?.value, change.mock.calls.length]).toEqual(['fr-DE', 2])
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await wait(20)
    expect([sent()?.value, change.mock.calls.length]).toEqual(['fr-DE', 2])
  })

  it('locale-picker/value and locale-picker/reset: also for a picker that is outside its form', async () => {
    const user = userEvent.setup()
    render(
      <>
        <form id="settings" aria-label="Settings">
          <button type="reset">Reset</button>
        </form>
        <Picker form="settings" defaultValue="en-US" />
      </>,
    )
    const values = () => new FormData(screen.getByRole<HTMLFormElement>('form')).getAll('locale')
    await user.type(input(), 'deu{Enter}')
    expect(values()).toEqual(['de-US'])
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(values()).toEqual(['en-US']))
  })

  it('locale-picker/role: a text that the app does not have keeps its default in English', () => {
    render(<Picker messages={{ language: undefined, count: undefined, region: 'Formats' }} />)
    expect(input()).not.toBeNull()
    expect(screen.getByRole('combobox', { name: 'Formats' })).not.toBeNull()
    expect(document.querySelector('[data-part="count"]')?.textContent).toBe('6 languages')
  })

  it('locale-picker/role: axe finds no violation', async () => {
    render(<Picker currency="EUR" />)
    expect(await violations(document.body)).toEqual([])
    expect(within(list()).getByRole('option', { selected: true }).querySelector('[data-part="check"]')).not.toBeNull()
  })

  it('locale-picker/quiet: the live region tells the number only after the user types', async () => {
    const user = userEvent.setup()
    render(<Picker />)
    await wait(350)
    expect(status()).toBe('')
    await user.type(input(), 'deu')
    await wait(350)
    expect(status()).toBe('1 language')
  })

  it('locale-picker/preview: a server with different data gives a different text, and the page and its focus stay', () => {
    const field = <Picker defaultValue="en-DE" />
    const container = document.body.appendChild(document.createElement('div'))
    container.innerHTML = renderToString(field).replace('18:30', '18.30 h')
    const control = container.querySelector<HTMLInputElement>('[data-part="input"]')
    control?.focus()
    expect([screen.queryByText('18.30 h'), screen.queryByText('18:30')]).toEqual([expect.anything(), null])
    const onRecoverableError = vi.fn()
    render(field, { container, hydrate: true, onRecoverableError })
    expect([screen.queryByText('18.30 h'), screen.queryByText('18:30')]).toEqual([null, expect.anything()])
    expect([document.activeElement, onRecoverableError.mock.calls]).toEqual([control, []])
  })

  it('locale-picker/preview: the formats of the two choices, and the currency of the app', () => {
    const { rerender } = render(<Picker value="de-DE" currency="GHS" />)
    expect(rows()).toMatchObject({ 'Locale tag, BCP 47': 'de-DE', Date: '15. November 2026', Time: '18:30', Number: '1.234.567,5', 'Week starts': 'Montag' })
    expect(rows()['Amount in GHS']).toMatch(/^1\.234,50\sGHS$/)
    rerender(<Picker value="en-US" currency="GHS" />)
    expect(rows()).toMatchObject({ Date: 'November 15, 2026', Number: '1,234,567.5', 'Week starts': 'Sunday' })
    expect(rows()['Amount in GHS']).toMatch(/^GHS\s1,234\.50$/)
    rerender(<Picker value="en-US" />)
    expect(Object.keys(rows())).toHaveLength(5)
    rerender(<Picker value="en-US" preview={false} />)
    expect(screen.queryByRole('group', { name: 'Preview of the formats' })).toBeNull()
  })

  it('locale-picker/moment, locale-picker/no-direct-feedback: one moment for a different language', async () => {
    const user = userEvent.setup()
    const feedback = watchFeedback()
    const moments: string[] = []
    render(
      <MomentProvider onMoment={(event: MomentEvent) => moments.push(event.moment)}>
        <Picker defaultValue="en-US" />
      </MomentProvider>,
    )
    await user.type(input(), 'de')
    await user.keyboard('{ArrowDown}{ArrowUp}')
    expect(moments).toEqual([])
    await user.click(screen.getByRole('option', { name: /Deutsch/ }))
    expect(moments).toEqual(['select'])
    await user.click(screen.getByRole('option', { name: /Deutsch/ }))
    expect(moments).toEqual(['select'])
    feedback.expectNone()
  })

  it('locale-picker/disabled: no selection, and no value for the form', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Picker disabled disabledReason="The administrator sets the language" onValueChange={change} />)
    expect(input().disabled).toBe(true)
    expect(document.getElementById(input().getAttribute('aria-describedby') ?? '')?.textContent).toBe('The administrator sets the language')
    await user.click(screen.getByRole('option', { name: /Deutsch/ }))
    expect(change).not.toHaveBeenCalled()
    expect(sent()?.disabled).toBe(true)
    expect(screen.getByRole('combobox', { name: 'Region of the formats' }).matches(':disabled, [data-disabled], [aria-disabled="true"]')).toBe(true)
  })

  it('locale-picker/disabled-focus: a picker that becomes disabled keeps the focus, and the user cannot change or send it', async () => {
    const user = userEvent.setup()
    const [onSend, onValueChange, onBlur] = [vi.fn(), vi.fn(), vi.fn()]
    const sample = (disabled: boolean) => (
      <Form onSend={onSend}>
        <Picker defaultValue="en-US" disabled={disabled} onValueChange={onValueChange} onBlur={onBlur} />
      </Form>
    )
    const { rerender } = render(sample(false))
    const values = () => [...new FormData(screen.getByRole<HTMLFormElement>('form')).values()]
    const place = () => screen.getByRole('combobox', { name: 'Region of the formats' })
    const state = (control: HTMLElement) => [document.activeElement === control, control.matches(':disabled'), control.getAttribute('aria-disabled'), values()]
    act(() => input().focus())
    rerender(sample(true))
    expect(state(input())).toEqual([true, false, 'true', []])
    expect(document.querySelector('[data-part="box"]')?.hasAttribute('data-disabled')).toBe(true)
    await user.keyboard('de{ArrowDown}{Enter}')
    await user.click(screen.getByRole('option', { name: /Deutsch/ }))
    expect([input().value, chosen(), onSend.mock.calls, onValueChange.mock.calls]).toEqual(['', ['English'], [], []])
    rerender(sample(false))
    expect(state(input())).toEqual([true, false, null, ['en-US']])
    act(() => place().focus())
    rerender(sample(true))
    expect(state(place()).slice(0, 2)).toEqual([true, false])
    expect([values(), onBlur.mock.calls.length]).toEqual([[], 0])
    act(() => place().blur())
    await wait(20)
    expect([input().disabled, onBlur.mock.calls.length]).toEqual([true, 1])
  })

  it('locale-picker/disabled-focus: a picker that becomes disabled has the disabled look while it keeps the focus', () => {
    const look = () => document.querySelector('[data-part="box"]')?.hasAttribute('data-disabled')
    const { rerender } = render(<Picker />)
    act(() => input().focus())
    expect(look()).toBe(false)
    rerender(<Picker disabled />)
    expect([document.activeElement === input(), look()]).toEqual([true, true])
  })
})

// The tests of the Key-value list. Each name starts with the id of a clause of ir/contracts/key-value-list.json.
import fs from 'node:fs'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { KeyValueList } from '.'

const contract = loadContract('key-value-list')
const sources = ['src/components/key-value-list/key-value-list.test.tsx', 'test/browser/key-value-list.browser.test.tsx'].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
const items = [
  { label: 'Customer', value: 'Alex Kim' },
  { label: 'Delivery', value: 'Courier' },
  { label: 'Note' },
  { label: 'Total', value: '120.00', numeric: true, strong: true },
]
const valueOf = (key: string) => screen.getByText(key).closest('dt')?.nextElementSibling as HTMLElement

describe('Key-value list', () => {
  it('the tests cover each MUST and NEVER clause of the contract', () => {
    const missing = contract.clauses.filter((c) => c.level !== 'SHOULD' && !sources.includes(`it('${c.id}:`)).map((c) => c.id)
    expect(missing).toEqual([])
  })

  it('key-value-list/role: a description list connects each name with its value, and axe finds no violation', async () => {
    const { container } = render(<KeyValueList items={items} />)
    expect(screen.getAllByRole('term').map((el) => el.textContent)).toEqual(['Customer', 'Delivery', 'Note', 'Total'])
    expect(screen.getAllByRole('definition')[0]?.textContent).toBe('Alex Kim')
    expect(await violations(container)).toEqual([])
  })

  it('key-value-list/strong: only the most important value has the strong weight', () => {
    render(<KeyValueList items={items} />)
    expect(valueOf('Total').className).toContain('font-mono-strong')
    expect(valueOf('Customer').className).not.toContain('font-mono-strong')
  })

  it('key-value-list/number: a number has tabular figures on one line', () => {
    render(<KeyValueList items={items} />)
    expect(valueOf('Total').className).toContain('tabular-nums')
    expect(valueOf('Total').className).toContain('whitespace-nowrap')
    expect(valueOf('Customer').className).not.toContain('tabular-nums')
  })

  it('key-value-list/empty-value: a row with no value tells it, and the number 0 is a value', () => {
    const { rerender } = render(<KeyValueList items={[...items, { label: 'Discount', value: 0, numeric: true }]} />)
    expect(valueOf('Note').textContent).toBe('Not set')
    expect(valueOf('Discount').textContent).toBe('0')
    rerender(<KeyValueList items={[{ label: 'Note', value: '' }]} emptyLabel="No note" />)
    expect(valueOf('Note').textContent).toBe('No note')
  })

  it('key-value-list/control: only a link in a value gets the focus', async () => {
    render(<KeyValueList items={[...items, { label: 'Tracking', value: <a href="#track">Open</a> }]} />)
    await userEvent.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Open' }))
    await userEvent.tab()
    expect(document.activeElement).toBe(document.body)
  })

  it('the id, the class, the description, and the other attributes are on the root', () => {
    const ref = createRef<HTMLDListElement>()
    render(<KeyValueList items={items} ref={ref} id="one" className="order-1" aria-describedby="note" data-testid="root" />)
    const root = screen.getByTestId('root')
    expect([root === ref.current, root.id, root.classList.contains('order-1'), root.getAttribute('aria-describedby'), root.dataset.mono]).toEqual([true, 'one', true, 'note', 'key-value-list'])
  })
})

// @vitest-environment node
// The components in a row of an app, in a real Chrome. A row or a grid stretches its items to the height of the highest item.
// The heights of the controls are minimum heights, because a larger text of a user needs more space (text/user-size). Thus each
// control must keep its own height in a high row.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Avatar } from '@monorithm/react/components/avatar'
import { Badge, BadgeCount } from '@monorithm/react/components/badge'
import { Breadcrumb } from '@monorithm/react/components/breadcrumb'
import { Button } from '@monorithm/react/components/button'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { Chip } from '@monorithm/react/components/chip'
import { Combobox } from '@monorithm/react/components/combobox'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { Menu } from '@monorithm/react/components/menu'
import { MultiCombobox } from '@monorithm/react/components/multi-combobox'
import { OptionGroup } from '@monorithm/react/components/option-group'
import { Pagination } from '@monorithm/react/components/pagination'
import { PhoneField } from '@monorithm/react/components/phone-field'
import { ProgressBar } from '@monorithm/react/components/progress'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Select } from '@monorithm/react/components/select'
import { Slider } from '@monorithm/react/components/slider'
import { Stepper } from '@monorithm/react/components/stepper'
import { Steps } from '@monorithm/react/components/steps'
import { Switch } from '@monorithm/react/components/switch'
import { Tabs } from '@monorithm/react/components/tabs'
import { TextField } from '@monorithm/react/components/text-field'
import { openPage } from './harness'

let browser: Browser
let page: Page

const options = [{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }]
const components: Record<string, React.ReactNode> = {
  avatar: <Avatar name="Sam Lee" />,
  badge: <Badge tone="success">Paid</Badge>,
  'badge-count': <BadgeCount value={12} />,
  breadcrumb: <Breadcrumb items={[{ label: 'Orders', href: '#' }, { label: 'Order 1' }]} />,
  button: <Button>Save</Button>,
  'button-small': <Button size="sm" variant="primary">Save</Button>,
  'button-large': <Button size="lg" variant="outline">Save</Button>,
  checkbox: <Checkbox label="Send me a copy" />,
  chip: <Chip variant="filter">Category</Chip>,
  'input-chip': <Chip variant="input" onRemove={() => {}}>Blue</Chip>,
  combobox: <Combobox label="Country" options={options} />,
  'date-picker': <DatePicker label="Start date" native={false} />,
  'date-range-picker': <DateRangePicker label="Period" />,
  'icon-button': <IconButton label="Search" icon={<svg />} />,
  'identity-line': <IdentityLine name="Alex Kim" />,
  menu: <Menu label="Actions" items={[{ label: 'Edit' }]} />,
  'multi-combobox': <MultiCombobox label="Regions" options={options} defaultValue={['s']} />,
  'option-group': <OptionGroup label="Size" options={options} defaultValue="m" />,
  pagination: <Pagination layout="pages" page={3} pageCount={12} onPageChange={() => {}} />,
  'phone-field': <PhoneField label="Phone number" />,
  progress: <ProgressBar label="Files" value={40} />,
  'radio-group': <RadioGroup label="Plan"><Radio value="s" label="Small" /></RadioGroup>,
  'segmented-control': <SegmentedControl label="Period" segments={[{ value: 'd', label: 'Day' }, { value: 'w', label: 'Week' }]} defaultValue="d" />,
  select: <Select label="Category" options={options} native={false} />,
  slider: <Slider label="Volume" defaultValue={40} />,
  stepper: <Stepper label="Quantity" defaultValue={1} />,
  steps: <Steps label="Order" steps={[{ label: 'Paid' }, { label: 'Shipped' }]} current={1} />,
  switch: <Switch label="Alerts" />,
  tabs: <Tabs label="Files" tabs={[{ value: 'a', label: 'Files', panel: 'x' }, { value: 'b', label: 'Photos', panel: 'y' }]} />,
  'text-field': <TextField label="Name" />,
}
const rows = { start: 'display:flex;align-items:flex-start', row: 'display:flex', grid: 'display:grid;grid-template-columns:1fr 1fr' } as const

beforeAll(async () => {
  const cells = Object.entries(components).flatMap(([id, element]) =>
    Object.entries(rows).map(([row, style]) => `<section id="${id}-in-${row}" style="${style};gap:16px"><div style="height:240px;width:40px"></div>${renderToStaticMarkup(<>{element}</>)}</section>`),
  )
  ;({ browser, page } = await openPage(cells.join('\n')))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

/** The height of each control and of each box with a border, a fill, or a shadow. The root of a component is a box too. */
const heights = (id: string) =>
  page.locator(`[id="${id}"]`).evaluate((cell) =>
    [...cell.querySelectorAll<HTMLElement>('[data-mono], [data-mono] *')].flatMap((e, i) => {
      const s = getComputedStyle(e)
      const box = s.borderTopWidth !== '0px' || s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || e.matches('button, a, input, [role]:not([role="group"], [role="radiogroup"], [role="tabpanel"], [role="presentation"])')
      return box && e.offsetHeight > 0 ? [[`${i} ${e.closest<HTMLElement>('[data-mono]')?.dataset.mono}/${e.dataset.part ?? e.getAttribute('role') ?? e.tagName.toLowerCase()}`, Math.round(e.getBoundingClientRect().height)]] : []
    }),
  ) as Promise<[string, number][]>

describe('The components in a high row in Chrome', () => {
  it.each(Object.keys(components))('text/user-size: a high row does not change the height of the controls (%s)', async (id) => {
    const own = await heights(`${id}-in-start`)
    expect(own.length).toBeGreaterThan(0)
    for (const row of ['row', 'grid']) expect(await heights(`${id}-in-${row}`), row).toEqual(own)
  })
})

// @vitest-environment node
// The larger text of a user (WCAG 1.4.4, Resize Text) in a real Chrome: at 200 %, no text of a component is cut, and no text
// goes out of its box. The name of the test starts with the id of a clause of ir/contracts/text.json.
import type { Browser, Page } from 'playwright-core'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Alert } from '@monorithm/react/components/alert'
import { AvatarButton } from '@monorithm/react/components/avatar'
import { Badge, BadgeCount } from '@monorithm/react/components/badge'
import { Button } from '@monorithm/react/components/button'
import { Checkbox } from '@monorithm/react/components/checkbox'
import { Chip } from '@monorithm/react/components/chip'
import { Combobox } from '@monorithm/react/components/combobox'
import { DatePicker } from '@monorithm/react/components/date-picker'
import { DateRangePicker } from '@monorithm/react/components/date-range-picker'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { KeyValueList } from '@monorithm/react/components/key-value-list'
import { Menu } from '@monorithm/react/components/menu'
import { OptionGroup } from '@monorithm/react/components/option-group'
import { Pagination } from '@monorithm/react/components/pagination'
import { PhoneField } from '@monorithm/react/components/phone-field'
import { ProgressBar } from '@monorithm/react/components/progress'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { SegmentedControl } from '@monorithm/react/components/segmented-control'
import { Select } from '@monorithm/react/components/select'
import { Slider } from '@monorithm/react/components/slider'
import { Steps } from '@monorithm/react/components/steps'
import { Switch } from '@monorithm/react/components/switch'
import { Tabs } from '@monorithm/react/components/tabs'
import { TextField } from '@monorithm/react/components/text-field'
import { misfits } from './fits'
import { openPage } from './harness'

let browser: Browser
let page: Page

const long = 'Benachrichtigungen zur Lieferung einschalten'
const sizes = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium size' },
  { value: 'l', label: 'Large', disabled: true, disabledReason: 'Not in stock' },
]
/** One element for each component that has a text in a box. */
const components: Record<string, React.ReactNode> = {
  alert: <Alert title="A new version is available" action={{ label: 'Update' }} text={long} />,
  avatar: <AvatarButton name="Molly Wood" />,
  badge: (
    <>
      <Badge tone="success" dot>In stock</Badge> <Badge>{long}</Badge> <BadgeCount value={12} />
    </>
  ),
  button: (
    <>
      {(['sm', 'md', 'lg'] as const).map((size) => <Button key={size} size={size}>Save the order</Button>)}
      <Button variant="primary">{long}</Button>
      <Button loading loadingLabel="Saving the order">Save</Button>
    </>
  ),
  checkbox: <Checkbox label={long} help="One message for each order" />,
  chip: <Chip variant="filter">Category</Chip>,
  combobox: <Combobox label="Country" options={sizes} defaultValue="m" help="Find a country" />,
  'date-picker': <DatePicker label="Start date" defaultValue="2026-10-27" native={false} help="The first day" />,
  'date-range-picker': <DateRangePicker label="Period" defaultValue={{ start: '2026-10-06', end: '2026-10-15' }} />,
  'empty-state': <EmptyState title="No orders" action={{ label: 'Add an order' }} text="The orders of the shop show here." />,
  // The handle has an ellipsis in a narrow line (identity-line/long), thus it is not in this test.
  'identity-line': <IdentityLine name="Alexandra Montgomery-Featherstone" />,
  'key-value-list': <KeyValueList items={[{ label: 'Reference', value: 'ORD-2026-000123' }, { label: 'Delivery', value: long }]} />,
  menu: <Menu label="Actions" items={[{ label: 'Edit', onSelect: () => {} }]} />,
  'option-group': <OptionGroup label="Size" options={sizes} defaultValue="m" />,
  pagination: <Pagination layout="pages" page={3} pageCount={12} onPageChange={() => {}} />,
  'phone-field': <PhoneField label="Phone number" defaultValue="+14155550123" help="We send a code" />,
  progress: <ProgressBar label="Files" value={40} />,
  'radio-group': (['list', 'cards'] as const).map((variant) => (
    <RadioGroup key={variant} label="Plan" variant={variant} defaultValue="s">
      <Radio value="s" label="Small" description={long} />
      <Radio value="m" label={long} />
    </RadioGroup>
  )),
  'segmented-control': <SegmentedControl label="Period" segments={[{ value: 'd', label: 'Day' }, { value: 'w', label: 'Week' }, { value: 'm', label: 'Month' }]} defaultValue="w" />,
  select: (
    <>
      {(['sm', 'md', 'lg'] as const).map((size) => <Select key={size} size={size} label={`Size ${size}`} options={sizes} defaultValue="m" native={false} />)}
      <Select label="Native" options={sizes} defaultValue="m" native />
    </>
  ),
  slider: <Slider label="Volume" defaultValue={40} />,
  steps: <Steps label="Order" steps={[{ label: 'Address' }, { label: 'Payment' }]} current={1} />,
  switch: <Switch label={long} help="A message for each order" />,
  tabs: <Tabs label="Views" tabs={[{ value: 'a', label: 'Open', count: 12, panel: 'Files' }, { value: 'b', label: 'Closed', panel: 'Files' }]} />,
  'text-field': (
    <>
      <TextField label="Name" defaultValue="Sam Rivera" help="As on the document" />
      <TextField label="Find" type="search" hint="/" />
      <TextField label="Note" variant="multi-line" defaultValue={long} />
    </>
  ),
}

/** The fields with a native input. An input has the width of 20 characters, also in a column that is narrower. */
const fields: Record<string, React.ReactNode> = {
  'text-field': <TextField label="Name" defaultValue="Sam Rivera" />,
  'text-field-price': <TextField label="Price" prefix="$" defaultValue="25.00" />,
  combobox: <Combobox label="Country" options={sizes} defaultValue="m" />,
  'phone-field': <PhoneField label="Phone number" defaultValue="+14155550123" />,
}

beforeAll(async () => {
  const columns = Object.entries(fields).map(([id, node]) => `<div id="column-${id}" style="display:grid;width:240px"><div style="display:flex;flex-direction:column;align-items:flex-start">${renderToStaticMarkup(<>{node}</>)}</div></div>`)
  const cells = (density: string, width: number) =>
    Object.entries(components).map(([id, node]) => `<div id="${density}-${id}" data-density="${density}" style="width:${width}px;padding:8px">${renderToStaticMarkup(<>{node}</>)}</div>`)
  ;({ browser, page } = await openPage([...cells('pointer', 720), ...cells('touch', 358), ...columns].join('')))
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
}, 60_000)
afterAll(async () => {
  await browser?.close()
})

describe('The larger text of a user in Chrome', () => {
  it.each(Object.keys(components))('text/user-size: at two times the size, no text of the component is cut or out of its box: %s', async (id) => {
    expect({ pointer: await misfits(page, `#pointer-${id}`), touch: await misfits(page, `#touch-${id}`) }).toEqual({ pointer: [], touch: [] })
  })

  it.each(Object.keys(fields))('text/user-size: a field does not make a narrow column wider: %s', async (id) => {
    expect(await page.locator(`#column-${id} > div`).evaluate((el) => el.getBoundingClientRect().width)).toBe(240)
  })
})

// The browser test of useFormReset. The sequence is different for a real press: the browser runs the microtasks between the
// listeners, before it resets the native controls. jsdom cannot show this.
import { afterAll, beforeAll, expect, it } from 'vitest'
import { type Client, openClient } from './bundle'

let client: Client

beforeAll(async () => {
  client = await openClient(
    { form: '' },
    `
import { useRef, useState } from 'react'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'

function Field() {
  const [value, setValue] = useState('b')
  const select = useRef(null)
  const native = useRef(null)
  useFormReset(select, () => {
    document.body.dataset.native = native.current.value
    setValue('b')
  })
  return (
    <form>
      <input ref={native} aria-label="Native" defaultValue="one" />
      <select ref={select} aria-label="Size" value={value} onChange={(event) => setValue(event.target.value)}>
        <option value="a">A</option>
        <option value="b">B</option>
        <option value="c">C</option>
      </select>
      <button type="reset">Reset</button>
      <button type="button" onClick={(event) => event.currentTarget.form.reset()}>Script</button>
    </form>
  )
}
const cells = { form: <Field /> }
`,
  )
})

afterAll(() => client?.browser.close())

it.each(['Reset', 'Script'])('the field resets after the native controls, with the button %s', async (button) => {
  const page = await client.open()
  await page.getByLabel('Native').fill('two')
  await page.getByLabel('Size').selectOption('c')
  await page.getByRole('button', { name: button }).click()
  await page.waitForSelector('body[data-native]', { state: 'attached' })
  expect(await page.locator('body').getAttribute('data-native')).toBe('one')
  await expect.poll(() => page.getByLabel('Size').inputValue()).toBe('b')
  await page.close()
})

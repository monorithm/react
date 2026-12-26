// The press on a button below a field, when the app examines the value at the blur: the error comes or goes away at the start of
// the press. test/error-at-blur.tsx examines the same with no layout, for each field.
import { expect } from 'vitest'
import type { Client } from './bundle'
import { box } from './harness'

/** The client code. Each field has two cells: with "comes" and with "goes" before its name. The code must import useState. */
export const AT_BLUR = `
function AtBlur({ of: Field, error: first, ...props }) {
  const [error, setError] = useState(first)
  const [clicks, setClicks] = useState(0)
  return (
    <>
      <Field label="Value" error={error} onBlur={() => setError(first ? undefined : 'Write a different value.')} {...props} />
      <button type="button" data-clicks={clicks} onClick={() => setClicks(clicks + 1)} style={{ height: 20 }}>Next</button>
    </>
  )
}
const atBlur = (name, props) => ({ ['comes-' + name]: <AtBlur {...props} />, ['goes-' + name]: <AtBlur {...props} error="Write a different value." /> })
`

/** The attributes of the cells of a field. */
export const atBlurCells = (name: string, attributes: string) => ({ [`comes-${name}`]: attributes, [`goes-${name}`]: attributes })

/** Examines that nothing moves during the press, that one press operates, and that the page then has the new error. */
export async function expectOnePress(client: Client, name: string, control: string): Promise<void> {
  for (const hasTouch of [false, true]) {
    for (const way of ['comes', 'goes']) {
      const id = `${way}-${name}`
      const page = await client.open({ hasTouch, only: [id] })
      const old = way === 'goes' ? 1 : 0
      const error = page.locator(`#${id} [data-part="error"]`)
      await page.focus(`#${id} ${control}`)
      const button = `#${id} button[data-clicks]`
      await page.locator(button).scrollIntoViewIfNeeded()
      const before = await box(page, button)
      const [x, y] = [before.x + before.width / 2, before.y + 4] as const
      expect([id, await error.count()]).toEqual([id, old])
      if (hasTouch) await page.touchscreen.tap(x, y)
      else {
        await page.mouse.move(x, y)
        await page.mouse.down()
        // The user holds the button for some frames, and the pointer moves a small distance.
        await page.mouse.move(x + 3, y + 2)
        await page.waitForTimeout(100)
        expect([id, (await box(page, button)).y, await error.count()]).toEqual([id, before.y, old])
        await page.mouse.up()
      }
      await page.waitForSelector(`#${id} button[data-clicks="1"]`)
      await error.waitFor({ state: way === 'comes' ? 'attached' : 'detached' })
      await page.close()
    }
  }
}

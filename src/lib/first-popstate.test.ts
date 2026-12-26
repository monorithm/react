import { expect, it, vi } from 'vitest'

it('bottom-sheet/web-back: a component with no sheet loads the first listener of popstate, and a sheet that loads later uses it', async () => {
  vi.resetModules()
  const add = vi.spyOn(window, 'addEventListener')
  const listeners = () => add.mock.calls.filter(([type]) => type === 'popstate').length
  await import('@monorithm/react/components/button/button')
  expect(listeners()).toBe(1)
  await import('@monorithm/react/components/bottom-sheet/bottom-sheet')
  expect(listeners()).toBe(1)
})

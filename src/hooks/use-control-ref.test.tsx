// The test of useControlRef and giveRef: the ref of the app, and the focus when React replaces the element of a control.
import { cleanup, render, screen } from '@testing-library/react'
import { createRef, type Ref, useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { giveRef } from '../lib/give-ref'
import { useControlRef } from './use-control-ref'

afterEach(cleanup)

function Control({ native, ref }: { native?: boolean; ref?: Ref<HTMLElement> }) {
  const own = useRef<HTMLElement>(null)
  const setControl = useControlRef(own, ref)
  return native ? <select ref={setControl} aria-label="Control" /> : <button ref={setControl} type="button" aria-label="Control" />
}
const control = () => screen.getByLabelText('Control')

describe('useControlRef', () => {
  it('gives the element to a ref object and to a ref function, and clears them', () => {
    const object = createRef<HTMLElement>()
    const view = render(<Control ref={object} />)
    expect(object.current).toBe(control())
    view.rerender(<Control native ref={object} />)
    expect(object.current).toBe(control())
    view.unmount()
    expect(object.current).toBeNull()
    const end = vi.fn()
    const start = vi.fn(() => end)
    render(<Control ref={start} />).unmount()
    expect([start.mock.calls.length, end.mock.calls.length]).toEqual([1, 1])
  })

  it('gives the focus to the new element only when the old element had it', () => {
    const view = render(<Control />)
    view.rerender(<Control native />)
    expect(document.activeElement).toBe(document.body)
    control().focus()
    view.rerender(<Control />)
    expect(control().tagName).toBe('BUTTON')
    expect(document.activeElement).toBe(control())
  })
})

describe('giveRef', () => {
  it('calls a ref function with null at the end when it gave no cleanup function', () => {
    const calls: unknown[] = []
    const element = document.createElement('div')
    giveRef((el: HTMLElement | null) => void calls.push(el), element)()
    expect(calls).toEqual([element, null])
    giveRef(undefined, element)()
  })
})

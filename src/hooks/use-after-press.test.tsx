import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAfterPress } from './use-after-press'

function Field({ run }: { run: () => void }) {
  const afterPress = useAfterPress()
  return (
    <>
      <input onBlur={() => afterPress(run)} />
      <button type="button">Save</button>
    </>
  )
}
const input = () => screen.getByRole('textbox')
const save = () => screen.getByRole('button')
const task = () => act(() => new Promise((resolve) => setTimeout(resolve)))

describe('useAfterPress', () => {
  it('runs at once when no press is in progress', () => {
    const run = vi.fn()
    render(<Field run={run} />)
    input().focus()
    input().blur()
    expect(run).toHaveBeenCalledTimes(1)
  })

  it.each(['mouseUp', 'dragEnd', 'contextMenu'] as const)('runs one time after the end of the press: %s', async (end) => {
    const calls: string[] = []
    render(<Field run={() => calls.push('run')} />)
    save().addEventListener('click', () => calls.push('click'))
    input().focus()
    fireEvent.mouseDown(save(), { button: 0 })
    input().blur()
    await task()
    expect(calls).toEqual([])
    fireEvent[end](save())
    fireEvent.click(save())
    expect(calls).toEqual(['click'])
    await task()
    expect(calls).toEqual(['click', 'run'])
    // The press ended: the next blur does not wait.
    input().focus()
    input().blur()
    expect(calls).toEqual(['click', 'run', 'run'])
  })

  it('does not wait for a press of a different button', () => {
    const run = vi.fn()
    render(<Field run={run} />)
    input().focus()
    fireEvent.mouseDown(save(), { button: 2 })
    input().blur()
    expect(run).toHaveBeenCalledTimes(1)
  })
})

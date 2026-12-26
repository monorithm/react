// The tests of the shell of the playground: a component page shows in the shell, and a screen shows alone in the window.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './app'

vi.mock(import('./pages'), async (original) => {
  const page = (id: string, group: 'Actions' | 'Inputs' | 'Screens', text: string) => ({
    id,
    module: { title: id, group, default: () => (group === 'Screens' ? <main>{text}</main> : <p>{text}</p>) },
  })
  return {
    ...(await original()),
    loadPages: async () => [page('button', 'Actions', 'The buttons'), page('field', 'Inputs', 'The fields'), page('screen-sample', 'Screens', 'The full screen')],
  }
})

const go = async (hash: string) => {
  await act(async () => {
    location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}
const shell = () => ['navigation', 'banner', 'contentinfo'].filter((role) => screen.queryByRole(role))

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', location.pathname)
})
afterEach(() => {
  for (const name of ['data-theme', 'data-density', 'data-motion', 'dir']) document.documentElement.removeAttribute(name)
})

describe('the shell of the playground', () => {
  it('a component page shows in the shell, and the navigation has a link to each page and each screen', async () => {
    render(<App />)
    expect(await screen.findByText('The buttons')).toBeTruthy()
    expect(shell()).toEqual(['navigation', 'banner', 'contentinfo'])
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['#button', '#field', '#screen-sample'])
  })

  it('on a phone, a button opens the list of the pages, and a link of the list closes it', async () => {
    render(<App />)
    await screen.findByText('The buttons')
    const button = screen.getByRole('button', { name: 'All components' })
    const list = document.getElementById(button.getAttribute('aria-controls') as string) as HTMLElement
    const isOpen = () => [button.getAttribute('aria-expanded') === 'true', !list.classList.contains('max-md:hidden')]
    expect(isOpen()).toEqual([false, false])
    fireEvent.click(button)
    expect(isOpen()).toEqual([true, true])
    fireEvent.click(screen.getByRole('link', { name: 'field' }))
    expect(isOpen()).toEqual([false, false])
    expect(await screen.findByText('The fields')).toBeTruthy()
  })

  it('a screen shows alone: no navigation, no bar, no title, and only its own main', async () => {
    location.hash = 'screen-sample'
    const { container } = render(<App />)
    expect((await screen.findByRole('main')).textContent).toBe('The full screen')
    expect(shell()).toEqual([])
    expect(container.innerHTML).toBe('<main>The full screen</main>')
  })

  it('the saved settings apply to a screen', async () => {
    localStorage.setItem('monorithm-playground', JSON.stringify({ theme: 'light', density: 'touch', dir: 'rtl', motion: 'reduced' }))
    location.hash = 'screen-sample'
    render(<App />)
    await screen.findByText('The full screen')
    const root = document.documentElement
    expect([root.dir, root.dataset.theme, root.dataset.density, root.dataset.motion]).toEqual(['rtl', 'light', 'touch', 'reduced'])
  })

  it('the navigation opens a screen, and the previous hash gives the shell again', async () => {
    location.hash = 'field'
    render(<App />)
    await screen.findByText('The fields')
    await go('screen-sample')
    expect(shell()).toEqual([])
    await go('field')
    expect(screen.getByText('The fields')).toBeTruthy()
    expect(shell()).toHaveLength(3)
  })

  it('a hash that is not a page does not close the screen', async () => {
    location.hash = 'screen-sample'
    render(<App />)
    await screen.findByText('The full screen')
    await go('orders')
    expect(screen.getByText('The full screen')).toBeTruthy()
    await go('')
    expect(screen.getByText('The full screen')).toBeTruthy()
  })
})

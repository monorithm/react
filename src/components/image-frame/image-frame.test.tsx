// The tests of the Image frame. Each name starts with the id of a clause of ir/contracts/image-frame.json. The ratios,
// the fade, and the small frame are in the browser test.
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { tokens } from '@monorithm/react/tokens/values'
import { ImageFrame } from './image-frame'
import { SHARED_RULES, sharedName } from './image-frame.shared'
import { frameActionIcon, frameActionLabel, frameWide } from './image-frame.variants'

const contract = loadContract('image-frame')
const frameOf = (container: HTMLElement) => container.querySelector('[data-mono="image-frame"]') as HTMLElement
const part = (container: HTMLElement, name: string) => container.querySelector(`[data-part="${name}"]`) as HTMLElement | null

describe('ImageFrame', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      ['ratio', 'no-shift', 'fill', 'radius', 'loading', 'thumbnail', 'lazy', 'source', 'failed', 'retry', 'processing', 'name', 'motion', 'shared-element', 'density', 'no-direct-feedback', 'forced-colors'].map(
        (c) => `image-frame/${c}`,
      ),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('image-frame/ratio: the frame has the ratio of its variant', () => {
    for (const ratio of ['square', 'portrait', 'story', 'wide'] as const) {
      const { container, unmount } = render(<ImageFrame alt="Blue bag" src="bag.jpg" ratio={ratio} />)
      expect(frameOf(container).className).toContain(`aspect-(--mono-ratio-${ratio})`)
      unmount()
    }
  })

  it('image-frame/no-shift: each part is out of the flow, thus no state changes the size of the frame', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" thumbnail="small.jpg" />)
    for (const name of ['thumbnail', 'image']) expect(part(container, name)?.className).toContain('absolute inset-0')
    fireEvent.error(part(container, 'image') as HTMLElement)
    expect(part(container, 'message')?.className).toContain('absolute inset-0')
  })

  it('image-frame/fill: the image covers the frame and has no mirror in right-to-left', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    const cls = part(container, 'image')?.className ?? ''
    expect(cls).toContain('object-cover')
    expect(cls).not.toContain('rtl:')
  })

  it('image-frame/radius: large for a card, medium for a thumbnail, none for the feed', () => {
    const radii = { lg: 'rounded-mono-lg', md: 'rounded-mono-md', none: 'rounded-none' } as const
    for (const [radius, cls] of Object.entries(radii)) {
      const { container, unmount } = render(<ImageFrame alt="Blue bag" src="bag.jpg" radius={radius as 'lg'} />)
      expect(frameOf(container).className).toContain(cls)
      unmount()
    }
  })

  it('image-frame/loading: the shape shows until an image is loaded', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    expect(frameOf(container).dataset.state).toBe('loading')
    expect(part(container, 'shape')).toBeTruthy()
    fireEvent.load(part(container, 'image') as HTMLElement)
    expect(frameOf(container).dataset.state).toBe('loaded')
    expect(part(container, 'shape')).toBeNull()
  })

  it('image-frame/loading: the shimmer of the shape stops after 5 s (measured in Chrome)', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    const shape = part(container, 'shape') as HTMLElement
    expect(contract.tokens['shape.shimmer.limit']).toBe('duration.shimmer-limit')
    expect(tokens['duration.shimmer-limit'].value.value).toBe(5000)
    expect(Number(shape.style.getPropertyValue('--progress-shimmer-count')) * tokens['duration.shimmer'].value.value).toBeCloseTo(5000)
    // The region that loads the photos tells the status. A photo has no text for it.
    expect(frameOf(container).textContent).toBe('')
  })

  it('image-frame/loading: an image that ended its load before the events also calls the app, one time', async () => {
    // The state of an element that the server sent: the browser loaded the image before React added the events.
    let width = 200
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
    vi.spyOn(HTMLImageElement.prototype, 'currentSrc', 'get').mockReturnValue('https://media.test/bag.jpg')
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockImplementation(() => width)
    const decode = vi.fn(() => Promise.reject(new Error('No image')))
    Object.defineProperty(HTMLImageElement.prototype, 'decode', { configurable: true, value: decode })
    const calls: string[] = []
    const events = { onLoad: () => calls.push('load'), onError: () => calls.push('error') }
    try {
      const { container, rerender } = render(<ImageFrame alt="Blue bag" src="bag.jpg" {...events} />)
      expect([frameOf(container).dataset.state, calls]).toEqual(['loaded', ['load']])
      // The event of the same load comes later.
      fireEvent.load(part(container, 'image') as HTMLElement)
      expect(calls).toEqual(['load'])
      width = 0
      rerender(<ImageFrame alt="Blue bag" src="none.jpg" {...events} />)
      await screen.findByRole('button', { name: 'Try again' })
      expect(calls).toEqual(['load', 'error'])
    } finally {
      vi.restoreAllMocks()
      Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
    }
  })

  it('image-frame/loading: with no address, the frame waits in the loading state', () => {
    const { container } = render(<ImageFrame alt="Blue bag" />)
    expect(frameOf(container).dataset.state).toBe('loading')
    expect(container.querySelector('img')).toBeNull()
  })

  it('image-frame/thumbnail: the thumbnail replaces the shape, and the sharp image covers it', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" thumbnail="small.jpg" />)
    fireEvent.load(part(container, 'thumbnail') as HTMLElement)
    expect(part(container, 'shape')).toBeNull()
    expect(part(container, 'image')?.hasAttribute('data-shown')).toBe(false)
    fireEvent.load(part(container, 'image') as HTMLElement)
    expect(part(container, 'image')?.hasAttribute('data-shown')).toBe(true)
    expect(part(container, 'thumbnail')?.hasAttribute('data-covered')).toBe(true)
    expect(part(container, 'image')?.className).toContain('duration-(--mono-duration-fast)')
  })

  it('image-frame/lazy: the first image loads immediately, the other images near the screen', () => {
    const { container } = render(
      <div>
        <ImageFrame alt="Blue bag" src="1.jpg" first />
        <ImageFrame alt="Red bag" src="2.jpg" />
      </div>,
    )
    const [first, second] = [...container.querySelectorAll('img')]
    expect(first?.getAttribute('loading')).toBe('eager')
    expect(first?.getAttribute('fetchpriority')).toBe('high')
    expect(second?.getAttribute('loading')).toBe('lazy')
  })

  it('image-frame/source: with more than one size, the browser gets the sizes and the width of the frame', () => {
    const { container, rerender } = render(<ImageFrame alt="Blue bag" src="960.jpg" srcSet="480.jpg 480w, 960.jpg 960w" />)
    const img = () => part(container, 'image') as HTMLImageElement
    expect(img().getAttribute('srcset')).toBe('480.jpg 480w, 960.jpg 960w')
    expect(img().getAttribute('sizes')).toBe('auto, 100vw')
    rerender(<ImageFrame alt="Blue bag" src="960.jpg" srcSet="480.jpg 480w, 960.jpg 960w" sizes="50vw" />)
    expect(img().getAttribute('sizes')).toBe('50vw')
  })

  it('image-frame/failed: a failed image shows the sign, the text, and the action', () => {
    const onError = vi.fn()
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" onError={onError} />)
    fireEvent.error(part(container, 'image') as HTMLElement)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(part(container, 'sign')).toBeTruthy()
    expect(screen.getByText('Cannot show the image')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('image-frame/failed: the limit of a small frame is the geometry of the contract', () => {
    const limit = `${contract.geometry['compact.below-width']?.value}px`
    for (const cls of [frameWide, frameActionLabel]) expect(cls).toContain(`@max-[${limit}]`)
    expect(frameActionIcon).toContain(`@min-[${limit}]`)
  })

  it('image-frame/failed: a thumbnail that fails does not stop the sharp image', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" thumbnail="small.jpg" />)
    fireEvent.error(part(container, 'thumbnail') as HTMLElement)
    expect(frameOf(container).dataset.state).toBe('loading')
    expect(part(container, 'shape')).toBeTruthy()
  })

  it('image-frame/retry: Try again loads the image again, and the focus stays in the frame', async () => {
    const onRetry = vi.fn()
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" onRetry={onRetry} />)
    const before = part(container, 'image')
    fireEvent.error(before as HTMLElement)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(frameOf(container).dataset.state).toBe('loading')
    expect(part(container, 'image')).not.toBe(before)
    expect(document.activeElement).toBe(frameOf(container))
    fireEvent.error(part(container, 'image') as HTMLElement)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Try again' }))
  })

  it('image-frame/retry: a new address after a failure keeps the focus in the frame', () => {
    const { container, rerender } = render(<ImageFrame alt="Blue bag" src="1.jpg" />)
    fireEvent.error(part(container, 'image') as HTMLElement)
    screen.getByRole('button', { name: 'Try again' }).focus()
    rerender(<ImageFrame alt="Blue bag" src="2.jpg" />)
    expect(document.activeElement).toBe(frameOf(container))
  })

  it('image-frame/retry: a new address starts a new load', () => {
    const { container, rerender } = render(<ImageFrame alt="Blue bag" src="1.jpg" />)
    fireEvent.load(part(container, 'image') as HTMLElement)
    rerender(<ImageFrame alt="Blue bag" src="2.jpg" />)
    expect(frameOf(container).dataset.state).toBe('loading')
  })

  it('image-frame/loading: with a new address, the old picture goes away immediately, also in the first image', () => {
    const { container, rerender } = render(<ImageFrame first alt="Blue bag" src="1.jpg" />)
    const old = part(container, 'image') as HTMLElement
    // The browser does not write the alternative text on the shape of the skeleton.
    expect(old.className.split(' ')).toContain('text-transparent')
    fireEvent.load(old)
    rerender(<ImageFrame first alt="Red bag" src="2.jpg" />)
    // The browser shows the old picture in the same element until the new one is there.
    expect([part(container, 'image') === old, old.isConnected]).toEqual([false, false])
  })

  it('image-frame/processing: the frame shows the spinner and the text, and no image', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" processing />)
    expect(frameOf(container).dataset.state).toBe('processing')
    expect(screen.getByText('Processing')).toBeTruthy()
    expect(container.querySelector('[data-part="spinner"]')).toBeTruthy()
    expect(container.querySelector('img')).toBeNull()
  })

  it('image-frame/processing: an image that failed before the processing loads again after it', () => {
    const image = (processing: boolean) => <ImageFrame alt="Blue bag" src="bag.jpg" processing={processing} />
    const { container, rerender } = render(image(false))
    fireEvent.error(part(container, 'image') as HTMLElement)
    const state = () => [frameOf(container).dataset.state, part(container, 'image') !== null]
    expect(state()).toEqual(['failed', false])
    rerender(image(true))
    expect(state()).toEqual(['processing', false])
    rerender(image(false))
    expect(state()).toEqual(['loading', true])
    // The frame does not have the focus, thus only the image has the name.
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('image-frame/lazy: the first image shows as soon as the browser has it, also in a page with no script', () => {
    const shows = (props: object) => renderToStaticMarkup(<ImageFrame alt="Blue bag" src="bag.jpg" {...props} />).includes('data-shown')
    // The thumbnail shows first, and then the sharp image fades in.
    expect([shows({ first: true }), shows({ first: true, thumbnail: 'small.jpg' }), shows({})]).toEqual([true, false, false])
  })

  it('image-frame/name: the alternative text is the name in each state', () => {
    const { container, rerender } = render(<ImageFrame alt="Blue bag" src="bag.jpg" thumbnail="small.jpg" />)
    expect(screen.getAllByRole('img')).toHaveLength(1)
    expect(screen.getByRole('img', { name: 'Blue bag' })).toBeTruthy()
    fireEvent.error(part(container, 'image') as HTMLElement)
    expect(screen.getByRole('group', { name: 'Blue bag' })).toBeTruthy()
    rerender(<ImageFrame alt="Blue bag" processing />)
    expect(screen.getByRole('group', { name: 'Blue bag' })).toBeTruthy()
    rerender(<ImageFrame alt="" src="line.jpg" />)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('image-frame/name: the frame has the name with no address, and after Try again, when it has the focus', async () => {
    const { rerender, container } = render(<ImageFrame alt="Blue bag" />)
    expect(screen.getByRole('group', { name: 'Blue bag' })).toBeTruthy()
    rerender(<ImageFrame alt="" />)
    expect(screen.queryByRole('group')).toBeNull()
    rerender(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    expect(screen.queryByRole('group')).toBeNull()
    fireEvent.error(part(container, 'image') as HTMLElement)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Blue bag' }))
  })

  it('image-frame/name: the description of the app is on the element that has the name', () => {
    const { container, rerender } = render(<ImageFrame alt="Blue bag" src="bag.jpg" aria-describedby="more" />)
    const described = () => [...container.querySelectorAll('[aria-describedby]')]
    expect(described()).toEqual([screen.getByRole('img', { name: 'Blue bag' })])
    fireEvent.error(part(container, 'image') as HTMLElement)
    expect(described()).toEqual([screen.getByRole('group', { name: 'Blue bag' })])
    rerender(<ImageFrame alt="Blue bag" processing aria-describedby="more" />)
    expect(described()).toEqual([screen.getByRole('group', { name: 'Blue bag' })])
  })

  it('image-frame/name: axe finds no violation in the states', async () => {
    const { container } = render(
      <div>
        <ImageFrame alt="Blue bag" src="1.jpg" thumbnail="s.jpg" />
        <ImageFrame alt="Red bag" src="2.jpg" />
        <ImageFrame alt="Green bag" processing />
        <ImageFrame alt="" src="4.jpg" />
      </div>,
    )
    fireEvent.error(container.querySelectorAll('[data-part="image"]')[1] as HTMLElement)
    expect(await violations(container)).toEqual([])
  })

  it('image-frame/motion: reduced motion removes the fade and the delay of the thumbnail', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" thumbnail="small.jpg" />)
    const image = part(container, 'image')?.className ?? ''
    expect(image).toContain('motion-reduce:transition-none')
    expect(image).toContain('[[data-motion=reduced]_&]:transition-none')
    expect(part(container, 'thumbnail')?.className).toContain('motion-reduce:data-[covered]:delay-0')
  })

  it('image-frame/shared-element: the frame gives the name and the class to the browser, and with no name it gives nothing', () => {
    const markup = (name?: string, radius?: 'none') => renderToStaticMarkup(<ImageFrame alt="Blue bag" src="bag.jpg" transitionName={name} radius={radius} />)
    expect(markup('bag-1')).toContain('style="view-transition-name:mono-bag-1;view-transition-class:mono-shared mono-shared-lg var(--shared-still,)"')
    expect(markup('bag-1', 'none')).toContain('view-transition-class:mono-shared mono-shared-none')
    for (const name of [undefined, '']) expect(markup(name)).not.toMatch(/data-mono="image-frame"[^>]* style=|view-transition|mono-shared/)
    // The browser makes the same name as the server.
    const { container, rerender } = render(<ImageFrame alt="Blue bag" src="bag.jpg" transitionName="bag-1" />)
    expect(frameOf(container).style.viewTransitionName).toBe('mono-bag-1')
    rerender(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    expect(frameOf(container).style.viewTransitionName).toBe('')
  })

  it('image-frame/shared-element: CSS permits the name of each id, and two ids do not get the same name', () => {
    const ids = ['42', '-1', 'none', 'auto', 'blue bag', 'bag/blue', 'bag_2f_blue', 'bag_blue', 'bag.blue', 'caf\u00e9', '\u{1f45c}']
    const names = ids.map(sharedName)
    for (const name of names) expect(name).toMatch(/^mono-[a-zA-Z0-9_-]+$/)
    expect(new Set(names).size).toBe(ids.length)
    expect(sharedName('42/blue bag')).toBe('mono-42_2f_blue_20_bag')
  })

  it('image-frame/shared-element: the rules use the tokens of the contract (measured in Chrome)', () => {
    const { 'shared.duration': duration, 'shared.easing': easing, 'shared.reduced.fade': fade } = contract.tokens
    expect([duration, easing, fade]).toEqual(['duration.page', 'easing.in-out', 'duration.fast'])
    expect([tokens['duration.page'].value.value, tokens['duration.fast'].value.value]).toEqual([360, 150])
    expect(SHARED_RULES).toContain('animation-duration:var(--mono-duration-page);animation-timing-function:var(--mono-easing-in-out)')
    // The group has no animation with the option of the system, and with the attribute of the root element.
    const still = '::view-transition-group(.mono-shared){animation-name:none}'
    expect(SHARED_RULES).toContain(`@media (prefers-reduced-motion:reduce){${still}`)
    expect(SHARED_RULES).toContain('::view-transition-group(.mono-shared-still){animation-name:none}')
    // The corners have the radius of the frame.
    for (const radius of ['lg', 'md']) expect(SHARED_RULES).toContain(`::view-transition-image-pair(.mono-shared-${radius}){border-radius:var(--mono-radius-${radius})}`)
    // A browser with no classes for a group: no group has an animation.
    const none = '::view-transition-group(*){animation-name:none}'
    expect(SHARED_RULES).toContain(`@supports not selector(::view-transition-group(.mono-shared)){@media (prefers-reduced-motion:reduce){${none}}:root[data-motion=reduced]${none}}`)
  })

  it('image-frame/shared-element: the head has one copy of the rules, and it stays when the app removes the photos', () => {
    const copies = () => document.head.querySelectorAll('style[data-href="mono-shared-photo"]')
    const { unmount } = render(
      <div>
        <ImageFrame alt="Blue bag" src="1.jpg" transitionName="1" />
        <ImageFrame alt="Red bag" src="2.jpg" transitionName="2" />
      </div>,
    )
    expect(copies()).toHaveLength(1)
    unmount()
    expect(copies()).toHaveLength(1)
    expect(copies()[0]?.textContent).toBe(SHARED_RULES)
  })

  it('image-frame/density: the text has the caption size, and the action has the small control size', () => {
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    fireEvent.error(part(container, 'image') as HTMLElement)
    expect(part(container, 'message')?.className).toContain('text-mono-caption')
    expect(screen.getByRole('button').dataset.size).toBe('sm')
  })

  it('image-frame/no-direct-feedback: a failed image starts no vibration and no audio', () => {
    const feedback = watchFeedback()
    const { container } = render(<ImageFrame alt="Blue bag" src="bag.jpg" />)
    fireEvent.error(part(container, 'image') as HTMLElement)
    feedback.expectNone()
  })
})

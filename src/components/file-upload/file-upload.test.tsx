// The tests of the File upload. Each name starts with the id of a clause of ir/contracts/file-upload.json. The drag with
// a pointer and the motion are in the browser test, because this test document has no layout.
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MomentProvider } from '@monorithm/react/contexts/moment-context'
import type { MomentEvent } from '@monorithm/react/lib/moments'
import { violations } from '@monorithm/react/test/axe'
import { contract as loadContract } from '@monorithm/react/test/contract'
import { expectSteadyError } from '@monorithm/react/test/error-at-blur'
import { watchFeedback } from '@monorithm/react/test/watch-feedback'
import { Dialog } from '../dialog'
import { FileUpload, type FileUploadProps, isFileUploadComplete } from './file-upload'
import { accepts, checkFile, checkSeconds, DEFAULT_LIMITS, kindOf } from './file-upload.check'
import { englishMessages } from './file-upload.messages'
import type { FileUploadControls, FileUploadItem, FileUploadResult } from './file-upload.types'

const contract = loadContract('file-upload')
const part = (name: string, root: ParentNode = document) => root.querySelector(`[data-part="${name}"]`) as HTMLElement | null
const parts = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)]

/** A file with a size, and no real content. */
function file(name: string, size = 1000, type = 'image/jpeg'): File {
  const value = new File(['x'], name, { type })
  Object.defineProperty(value, 'size', { value: size })
  return value
}

/** The uploads that the component started. The test ends each one. */
interface Run extends FileUploadControls {
  file: File
  ready: (result?: FileUploadResult) => Promise<void>
  fail: () => Promise<void>
}
let runs: Run[] = []
const onUpload = vi.fn(
  (sent: File, controls: FileUploadControls) =>
    new Promise<FileUploadResult | void>((resolve, reject) => {
      runs.push({
        file: sent,
        ...controls,
        onProgress: (fraction) => act(() => controls.onProgress(fraction)),
        ready: (result) => act(async () => resolve(result)),
        fail: () => act(async () => reject(new Error('No connection'))),
      })
    }),
)
const run = (name: string): Run => {
  const found = runs.findLast((r) => r.file.name === name)
  if (!found) throw new Error(`No upload of ${name}`)
  return found
}

/** The length of each video in seconds, by its local address. */
const lengths = new Map<string, number>()
let released: string[] = []

beforeEach(() => {
  runs = []
  released = []
  lengths.clear()
  onUpload.mockClear()
  let next = 0
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (blob: File) => {
        next += 1
        const address = `blob:${next}`
        lengths.set(address, Number(/(\d+)s\./.exec(blob.name)?.[1] ?? 10))
        return address
      },
      revokeObjectURL: (address: string) => released.push(address),
    }),
  )
  // The test document cannot read a video, thus the test gives the length.
  vi.spyOn(HTMLMediaElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLMediaElement, address: string) {
    Object.defineProperty(this, 'duration', { configurable: true, value: lengths.get(address) })
    queueMicrotask(() => this.onloadedmetadata?.(new Event('loadedmetadata')))
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const ready = (id: string, name = `${id}.jpg`): FileUploadItem => ({ id, name, kind: 'image', state: 'ready', preview: `https://media.test/${id}` })
const three = [ready('front'), ready('back'), ready('label')]

function setup(props: Partial<FileUploadProps> = {}) {
  const moments: MomentEvent[] = []
  const changes: FileUploadItem[][] = []
  const view = render(
    <MomentProvider onMoment={(m) => moments.push(m)}>
      <FileUpload label="Photos" onUpload={onUpload} locale="en" onValueChange={(items) => changes.push(items)} {...props} />
    </MomentProvider>,
  )
  const names = () => parts('tile').map((t) => t.querySelector('[data-part="handle"], .sr-only')?.getAttribute('aria-label') ?? t.querySelector('.sr-only')?.textContent)
  return {
    ...view,
    changes,
    names,
    sent: () => moments.filter((m) => m.source === 'file-upload').map((m) => (m.variant ? `${m.moment}/${m.variant}` : m.moment)),
    group: () => screen.getByRole('group', { name: 'Photos' }),
  }
}

/** Gives files as a drop. */
const drop = async (group: HTMLElement, ...files: File[]) => {
  await act(async () => {
    fireEvent.drop(group, { dataTransfer: { types: ['Files'], files } })
  })
}
/** The region of the component. A spinner has its own region, which stays empty. */
const region = () => document.querySelector('[data-part="announcer"][aria-relevant]')
const spoken = () => region()?.textContent ?? ''

describe('FileUpload', () => {
  it('the tests cover each clause of the contract', () => {
    const tested = new Set(
      [
        'role', 'add', 'refuse', 'progress', 'failed', 'remove', 'cover', 'drag', 'tap', 'form', 'announce', 'target',
        'direction', 'motion', 'moment', 'no-direct-feedback', 'forced-colors',
      ].map((c) => `file-upload/${c}`),
    )
    expect(contract.clauses.map((c) => c.id).filter((id) => !tested.has(id))).toEqual([])
  })

  it('file-upload/role: a group with a name, and an item with its position for each file', () => {
    const { group } = setup({ defaultValue: three })
    const list = within(group()).getAllByRole('list')[0] as HTMLElement
    expect(within(list).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'front.jpg, 1 of 3' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'label.jpg, 3 of 3' }).getAttribute('aria-describedby')).toBeTruthy()
  })

  it('file-upload/role: a translation that is missing keeps the English text', () => {
    setup({ defaultValue: [ready('front')], messages: { removeName: undefined, item: undefined, addMore: 'Ajouter' } })
    expect([screen.getByRole('button', { name: 'Remove front.jpg' }) !== null, screen.getByText('front.jpg, 1 of 1') !== null, screen.getByRole('button', { name: /Ajouter/ }) !== null]).toEqual([true, true, true])
  })

  it('file-upload/role: axe finds no violation with no file and in each state', async () => {
    const empty = setup()
    expect(await violations(empty.container)).toEqual([])
    empty.unmount()
    const states: FileUploadItem[] = [
      ready('front'),
      { id: 'u', name: 'up.jpg', kind: 'image', state: 'uploading', progress: 0.4 },
      { id: 'p', name: 'work.mp4', kind: 'video', state: 'processing' },
      { id: 'f', name: 'net.jpg', kind: 'image', state: 'failed', file: file('net.jpg') },
      { id: 'd', name: 'note.pdf', kind: 'file', state: 'ready' },
      { id: 'r', name: 'big.jpg', kind: 'image', state: 'refused', problem: 'Too large', message: 'big.jpg is 18 MB. The limit for an image is 15 MB.' },
    ]
    expect(await violations(setup({ defaultValue: states }).container)).toEqual([])
  })

  it('file-upload/add: the file picker, with the types and more than one file', async () => {
    const { container } = setup({ accept: 'image/*' })
    const input = container.querySelector('input') as HTMLInputElement
    expect([input.type, input.accept, input.multiple, input.hidden]).toEqual(['file', 'image/*', true, true])
    const open = vi.spyOn(input, 'click')
    await userEvent.click(screen.getByRole('button', { name: 'Select files' }))
    expect(open).toHaveBeenCalledTimes(1)
    await userEvent.upload(input, [file('a.jpg'), file('b.jpg')])
    expect(runs.map((r) => r.file.name)).toEqual(['a.jpg', 'b.jpg'])
    // The same file can come again.
    expect(input.value).toBe('')
  })

  it('file-upload/add: a drop of files, and no reaction to a drag of text', async () => {
    const { group } = setup()
    fireEvent.dragEnter(group(), { dataTransfer: { types: ['text/plain'], files: [] } })
    expect(group().hasAttribute('data-over')).toBe(false)
    fireEvent.dragEnter(group(), { dataTransfer: { types: ['Files'], files: [] } })
    expect(group().hasAttribute('data-over')).toBe(true)
    await drop(group(), file('a.jpg'))
    expect(group().hasAttribute('data-over')).toBe(false)
    expect(run('a.jpg')).toBeTruthy()
  })

  it('file-upload/add: a paste of an image, but not in a text field', async () => {
    render(<input aria-label="Title" />)
    setup()
    act(() => screen.getByRole('textbox').focus())
    fireEvent.paste(screen.getByRole('textbox'), { clipboardData: { files: [file('in-field.png', 10, 'image/png')] } })
    expect(runs).toHaveLength(0)
    act(() => screen.getByRole('textbox').blur())
    await act(async () => {
      fireEvent.paste(document.body, { clipboardData: { files: [file('image.png', 10, 'image/png')] } })
    })
    expect(runs.map((r) => r.file.name)).toEqual(['image.png'])
  })

  it('file-upload/add: a page with more than one upload gives a paste to the correct one', async () => {
    const upload = (label: string, props: Partial<FileUploadProps> = {}) => <FileUpload label={label} onUpload={onUpload} locale="en" {...props} />
    const { rerender } = render(
      <>
        {upload('Papers', { accept: '.pdf' })}
        {upload('Cover', { limits: { count: 1 }, defaultValue: [ready('front')] })}
        {upload('Photos', { limits: { count: 1 } })}
        <div aria-label="Text" role="textbox" tabIndex={0} contentEditable="plaintext-only" suppressContentEditableWarning />
      </>,
    )
    /** With a selected text, some browsers do not give the event to the element with the focus. */
    const paste = async (focus: HTMLElement | null, target: Element = document.body) => {
      act(() => (focus ? focus.focus() : (document.activeElement as HTMLElement).blur()))
      const event = await act(async () => fireEvent.paste(target, { clipboardData: { files: [file('shot.png', 10, 'image/png')] } }))
      // The result is false when an upload took the file.
      return [event, ...['Papers', 'Cover', 'Photos'].map((label) => screen.queryByRole('group', { name: label })?.querySelectorAll('[data-part="tile"]').length)]
    }
    // An editor keeps its paste.
    expect(await paste(screen.getByRole('textbox'))).toEqual([true, 0, 1, 0])
    // The first upload takes only PDF files, and the second one is full.
    expect(await paste(null)).toEqual([false, 0, 1, 1])
    // No upload can use the file: the first one tells the problem.
    expect(await paste(null)).toEqual([false, 1, 1, 1])
    // The upload with the focus gets the file.
    expect(await paste(screen.getByRole('button', { name: 'Remove front.jpg' }))).toEqual([false, 1, 1, 1])
    expect(screen.getByRole('group', { name: 'Cover' }).textContent).toContain('The limit is 1 file. 1 file was not added.')
    // The first upload of the page is not the last one that the app enabled.
    const two = (disabled: boolean) => (
      <>
        {upload('Papers', { accept: 'image/*', disabled })}
        {upload('Cover', { limits: { count: 3 } })}
      </>
    )
    rerender(two(true))
    rerender(two(false))
    expect(await paste(null)).toEqual([false, 2, 1, undefined])
  })

  it('file-upload/add: an upload behind an open dialog does not get a paste', async () => {
    const { group } = setup()
    render(<Dialog defaultOpen title="Send the photos?" description="The shop gets them." confirmLabel="Send photos" cancelLabel="Keep photos" />)
    await act(async () => {})
    const paste = () => act(async () => fireEvent.paste(document.body, { clipboardData: { files: [file('shot.png', 10, 'image/png')] } }))
    const upload = group()
    for (const focus of [() => screen.getByRole('button', { name: 'Keep photos' }).focus(), () => (document.activeElement as HTMLElement).blur()]) {
      act(focus)
      expect([await paste(), upload.querySelectorAll('[data-part="tile"]').length]).toEqual([true, 0])
    }
  })

  it('file-upload/refuse: the default limits are 15 MB for an image, and 60 seconds and 100 MB for a video', () => {
    const problem = (size: number, type: string) => checkFile(file('a', size, type), 'image/*,video/*', DEFAULT_LIMITS)?.reason ?? null
    expect([problem(15_000_000, 'image/png'), problem(15_000_001, 'image/png')]).toEqual([null, 'size'])
    expect([problem(100_000_000, 'video/mp4'), problem(100_000_001, 'video/mp4')]).toEqual([null, 'size'])
    expect(problem(10, 'application/pdf')).toBe('type')
    expect([checkSeconds(60.4, DEFAULT_LIMITS), checkSeconds(75.2, DEFAULT_LIMITS)]).toEqual([null, { reason: 'time', seconds: 75, limit: 60 }])
    expect(checkSeconds(undefined, DEFAULT_LIMITS)).toBeNull()
  })

  it('file-upload/refuse: the types of the form, by the extension and by the type', () => {
    const png = { name: 'A.PNG', type: 'image/png' }
    expect([accepts('image/*', png), accepts('.png', png), accepts('image/png', png), accepts('', png), accepts('video/*, .pdf', png)]).toEqual([true, true, true, true, false])
    // Some systems give no type for a photo of a phone.
    expect(kindOf({ name: 'photo.HEIC', type: '' })).toBe('image')
    const untyped = (name: string, list: string) => accepts(list, { name, type: '' })
    expect([untyped('photo.heic', 'image/*'), untyped('n.jpg', 'image/jpeg'), untyped('a.mov', 'video/quicktime'), untyped('a.pdf', 'application/pdf')]).toEqual([true, true, true, true])
    expect([untyped('n.jpg', 'image/png'), untyped('n.txt', 'image/*'), accepts('image/jpeg', { name: 'n.jpg', type: 'text/plain' })]).toEqual([false, false, false])
    expect([untyped('n.txt', '*/*'), untyped('n.txt', '.pdf,*')]).toEqual([true, true])
  })

  it('file-upload/refuse: the texts of the area follow the types of the form, also for a list of extensions', () => {
    const texts = (accept: string, limits = {}) => {
      const { drop: title, hint, paste, addMore } = englishMessages(accept, { ...DEFAULT_LIMITS, ...limits }, 'en')
      return [title, hint, paste, addMore]
    }
    const [images, videos, paste] = ['Images up to 15 MB.', 'Videos up to 60 seconds and 100 MB.', 'You can also paste an image.']
    expect(texts('image/*,video/*')).toEqual(['Drag photos and videos here', `${images} ${videos}`, paste, 'Add file'])
    expect(texts('.jpg,.png')).toEqual(['Drag photos here', images, paste, 'Add photo'])
    expect(texts('video/*')).toEqual(['Drag videos here', videos, '', 'Add video'])
    expect(texts('.pdf,image/jpeg', { file: { bytes: 5_000_000 } })).toEqual(['Drag files here', `${images} Files up to 5 MB.`, paste, 'Add file'])
    expect(texts('', { file: { bytes: 5_000_000 } })[1]).toBe(`${images} ${videos} Files up to 5 MB.`)
  })

  it('file-upload/refuse: a file with a problem has a tile and no upload', async () => {
    const { group, changes } = setup()
    await drop(group(), file('back.jpg', 18_000_000), file('front.jpg'), file('demo75s.mp4', 10, 'video/mp4'), file('list.docx', 10, 'application/msword'))
    expect(onUpload).toHaveBeenCalledTimes(1)
    expect(changes.at(-1)?.map((i) => [i.name, i.state, i.problem])).toEqual([
      ['front.jpg', 'uploading', undefined],
      ['demo75s.mp4', 'refused', 'Too long'],
      ['back.jpg', 'refused', 'Too large'],
      ['list.docx', 'refused', 'Wrong type'],
    ])
    // The local picture of a refused video has no use.
    expect(released).toEqual(['blob:2'])
  })

  it('file-upload/refuse: a limit for the number of files', async () => {
    const { group } = setup({ defaultValue: three, limits: { count: 4 } })
    await drop(group(), file('a.jpg'), file('b.jpg'), file('c.jpg'))
    expect(runs.map((r) => r.file.name)).toEqual(['a.jpg'])
    expect(part('problems')?.textContent).toBe('The limit is 4 files. 2 files were not added.')
    expect(part('add')).toBeNull()
  })

  it('file-upload/refuse: a limit with no value keeps its default, and an empty limit removes it', async () => {
    const { group } = setup({ limits: { image: undefined, video: {} } })
    await drop(group(), file('large.jpg', 90_000_000), file('demo75s.mp4', 10, 'video/mp4'))
    expect(runs.map((r) => r.file.name)).toEqual(['demo75s.mp4'])
    expect(part('problems')?.textContent).toContain('The limit for an image is 15 MB.')
  })

  it('file-upload/refuse: the message has the name, the problem, and the limit, with an icon', async () => {
    const { group } = setup()
    await drop(group(), file('back.jpg', 18_000_000), file('demo75s.mp4', 10, 'video/mp4'), file('list.docx', 10, 'application/msword'), file('edge.jpg', 15_000_001))
    const lines = within(part('problems') as HTMLElement).getAllByRole('listitem')
    expect(lines.map((l) => l.textContent)).toEqual([
      'demo75s.mp4 is 75 seconds. The limit for a video is 60 seconds.',
      'back.jpg is 18 MB. The limit for an image is 15 MB.',
      'list.docx has a type that you cannot use. Use an image or a video.',
      // The size rounds up, thus it is not equal to the limit.
      'edge.jpg is 15.1 MB. The limit for an image is 15 MB.',
    ])
    expect(lines.every((l) => l.querySelector('svg'))).toBe(true)
  })

  it('file-upload/progress: a bar and a percentage for each file, less than 100 before the confirmation', async () => {
    const { group, changes } = setup()
    await drop(group(), file('a.jpg'), file('b.jpg'))
    const before = changes.length
    run('a.jpg').onProgress(0.999)
    run('b.jpg').onProgress(0.4)
    const [a, b] = screen.getAllByRole('progressbar')
    expect([a?.getAttribute('aria-valuenow'), a?.getAttribute('aria-label'), part('amount')?.textContent]).toEqual(['99', 'Uploading a.jpg', '99%'])
    expect(b?.getAttribute('aria-valuetext')).toBe('40%')
    // The app does not hear each change of the percentage.
    expect(changes).toHaveLength(before)
    run('a.jpg').onProgress(1)
    expect(changes.at(-1)?.[0]?.state).toBe('processing')
    expect(screen.queryByText('100%')).toBeNull()
  })

  it('file-upload/progress: three uploads at the same time, and the others wait', async () => {
    const { group } = setup()
    await drop(group(), ...['a', 'b', 'c', 'd', 'e'].map((n) => file(`${n}.jpg`)))
    expect(runs.map((r) => r.file.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg'])
    await run('b.jpg').ready()
    expect(runs.map((r) => r.file.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'])
  })

  it('file-upload/progress: the spinner, the text, and the number of files that are not complete', async () => {
    const { group, changes } = setup()
    await drop(group(), file('a.jpg'), file('b.jpg'))
    expect(part('status')?.textContent).toBe('Processing 2 files. You can continue when they are complete.')
    expect(isFileUploadComplete(changes.at(-1) ?? [])).toBe(false)
    run('a.jpg').onProgress(1)
    expect(part('message')?.textContent).toBe('Processing')
    expect(part('message')?.querySelector('svg')).toBeTruthy()
    await run('a.jpg').ready({ value: 'media-1', preview: 'https://media.test/a-small' })
    expect(part('status')?.textContent).toBe('Processing 1 file. You can continue when it is complete.')
    await run('b.jpg').ready()
    expect(part('status')).toBeNull()
    expect(isFileUploadComplete(changes.at(-1) ?? [])).toBe(true)
    expect(changes.at(-1)?.map((i) => [i.state, i.value, i.preview])).toEqual([
      ['ready', 'media-1', 'https://media.test/a-small'],
      ['ready', undefined, 'blob:2'],
    ])
    // The picture of the server took the place of the local picture.
    expect(released).toEqual(['blob:1'])
  })

  it('file-upload/progress: an earlier upload of a file does not change the amount, and an amount that is not a number is 0', async () => {
    const { group, changes } = setup()
    await drop(group(), file('a.jpg'))
    const first = run('a.jpg')
    await first.fail()
    await userEvent.click(screen.getByRole('button', { name: /Try again/ }))
    first.onProgress(1)
    expect(changes.at(-1)?.[0]?.state).toBe('uploading')
    run('a.jpg').onProgress(Number.NaN)
    expect(part('bar')?.getAttribute('aria-valuenow')).toBe('0')
    run('a.jpg').onProgress(0.2)
    expect(part('bar')?.getAttribute('aria-valuenow')).toBe('20')
  })

  it('file-upload/progress: when the component comes back with its files, each picture shows, and the uploads that stopped start again', async () => {
    const { group, changes, unmount } = setup()
    await drop(group(), file('a.jpg'), file('b.jpg'), file('c.jpg'))
    await run('a.jpg').ready({ value: 'a' })
    run('b.jpg').onProgress(1)
    unmount()
    expect([run('b.jpg').signal.aborted, run('c.jpg').signal.aborted, released.length]).toEqual([true, true, 3])
    const saved = changes.at(-1) ?? []
    runs = []
    const again = setup({ defaultValue: saved })
    expect(runs.map((r) => r.file.name)).toEqual(['b.jpg', 'c.jpg'])
    const addresses = parts('picture').map((el) => el.getAttribute('src'))
    expect([addresses.length, addresses.some((address) => released.includes(address ?? ''))]).toEqual([3, false])
    await run('b.jpg').ready({ value: 'b' })
    await run('c.jpg').ready({ value: 'c' })
    expect([isFileUploadComplete(again.changes.at(-1) ?? []), again.changes.at(-1)?.map((i) => i.value)]).toEqual([true, ['a', 'b', 'c']])
  })

  it('file-upload/add: a new file does not get the id of a file from an earlier visit', async () => {
    const first = setup()
    await drop(first.group(), file('a.jpg'))
    const number = Number(first.changes.at(-1)?.[0]?.id.split('-')[1])
    first.unmount()
    // The numbers start again with each load of the page.
    const { group, changes } = setup({ defaultValue: [ready(`local-${number + 1}`, 'old.jpg'), ready(`local-${number + 2}`, 'older.jpg')] })
    await drop(group(), file('new.jpg'))
    await run('new.jpg').ready()
    expect(new Set(changes.at(-1)?.map((i) => i.id)).size).toBe(3)
    await userEvent.click(screen.getByRole('button', { name: 'Remove new.jpg' }))
    expect(changes.at(-1)?.map((i) => i.name)).toEqual(['old.jpg', 'older.jpg'])
  })

  it('file-upload/cover: a video shows the picture of the app, a video of the app, or its name', () => {
    const video = (preview: string): FileUploadItem => ({ id: 'v', name: 'clip.mp4', kind: 'video', state: 'ready', preview })
    const { unmount } = setup({ defaultValue: [video('https://media.test/poster')] })
    const tag = () => part('picture')?.tagName
    expect(tag()).toBe('IMG')
    fireEvent.error(part('picture') as HTMLElement)
    expect(tag()).toBe('VIDEO')
    fireEvent.error(part('picture') as HTMLElement)
    expect([tag(), part('page')?.textContent?.includes('clip.mp4')]).toEqual([undefined, true])
    unmount()
    setup({ defaultValue: [video('blob:clip')] })
    expect(tag()).toBe('VIDEO')
  })

  it('file-upload/failed: the file stays in its position, and the user can try again', async () => {
    const { group, names } = setup({ defaultValue: [ready('front')] })
    await drop(group(), file('a.jpg'), file('b.jpg'))
    await run('a.jpg').fail()
    expect(names()).toEqual(['front.jpg, 1 of 3', 'a.jpg, 2 of 3', 'b.jpg, 3 of 3'])
    expect(part('message')?.textContent).toMatch(/^Not uploaded.*Try again$/)
    await userEvent.click(screen.getByRole('button', { name: 'Try again: a.jpg' }))
    expect(runs.filter((r) => r.file.name === 'a.jpg')).toHaveLength(2)
    await run('a.jpg').ready()
    expect(names()[1]).toBe('a.jpg, 2 of 3')
  })

  it('file-upload/failed: the tile shows the name of the file, because it has no picture', () => {
    setup({ defaultValue: [{ ...ready('front'), state: 'failed', file: file('front.jpg') }] })
    expect(part('message')?.querySelector('[data-part="name"]')?.getAttribute('title')).toBe('front.jpg')
    // The tile can cut a long name. A pointer on each part of the tile shows the full name.
    expect(part('tile')?.title).toBe('front.jpg')
  })

  it('file-upload/failed: a failed file of the app that has no local file can only go away', () => {
    setup({ defaultValue: [{ id: 'x', name: 'old.jpg', kind: 'image', state: 'failed' }] })
    expect(screen.queryByRole('button', { name: /again/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove old.jpg' })).toBeTruthy()
  })

  it('file-upload/remove: a remove during the upload cancels it, and the next file starts', async () => {
    const { group, changes } = setup()
    await drop(group(), ...['a', 'b', 'c', 'd'].map((n) => file(`${n}.jpg`)))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel the upload of a.jpg' }))
    expect(run('a.jpg').signal.aborted).toBe(true)
    expect(run('d.jpg').signal.aborted).toBe(false)
    expect(released).toEqual(['blob:1'])
    // A late answer of the canceled upload has no effect.
    const before = changes.length
    await run('a.jpg').ready()
    expect(changes).toHaveLength(before)
    expect(changes.at(-1)?.map((i) => i.name)).toEqual(['b.jpg', 'c.jpg', 'd.jpg'])
  })

  it('file-upload/remove: the focus moves to the next file, and at the end to the action that adds', async () => {
    setup({ defaultValue: [ready('front'), ready('back')] })
    await userEvent.click(screen.getByRole('button', { name: 'Remove front.jpg' }))
    // One file has no sequence, thus its first action gets the focus.
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove back.jpg')
    await userEvent.click(screen.getByRole('button', { name: 'Remove back.jpg' }))
    expect(document.activeElement?.textContent).toBe('Select files')
  })

  it('file-upload/remove: a refused file goes away with its message', async () => {
    const { group } = setup()
    await drop(group(), file('back.jpg', 18_000_000))
    await userEvent.click(screen.getByRole('button', { name: 'Remove back.jpg' }))
    expect([part('problems'), part('area') !== null]).toEqual([null, true])
  })

  it('file-upload/remove: the uploads stop when the component goes away', async () => {
    const { group, unmount } = setup()
    await drop(group(), file('a.jpg'))
    unmount()
    expect(run('a.jpg').signal.aborted).toBe(true)
    expect(released).toEqual(['blob:1'])
  })

  it('file-upload/remove: a video that the component examines starts no upload after the component goes away', async () => {
    const { group, unmount } = setup()
    fireEvent.drop(group(), { dataTransfer: { types: ['Files'], files: [file('tour-10s.mp4', 1000, 'video/mp4')] } })
    unmount()
    await act(async () => {})
    expect(onUpload).not.toHaveBeenCalled()
  })

  it('file-upload/cover: the label is on the first photo, and not in a form for one file', () => {
    const { unmount } = setup({ defaultValue: three })
    expect(parts('cover').map((c) => c.closest('[data-tile]')?.getAttribute('data-tile'))).toEqual(['front'])
    unmount()
    setup({ defaultValue: [ready('front')], limits: { count: 1 } })
    expect(part('cover')).toBeNull()
  })

  it('file-upload/cover: in a form with documents, the first photo or video has the label', () => {
    setup({ accept: '', defaultValue: [{ ...ready('list', 'list.pdf'), kind: 'file' }, ready('front'), ready('back')] })
    expect(parts('cover').map((c) => c.closest('[data-tile]')?.getAttribute('data-tile'))).toEqual(['front'])
  })

  it('file-upload/tap: the user selects a file, then its position', async () => {
    const { names, changes } = setup({ defaultValue: three })
    // Safari goes past a native control that does not have this value.
    expect(parts('handle').map((h) => h.getAttribute('tabindex'))).toEqual(['0', '0', '0'])
    await userEvent.click(screen.getByRole('button', { name: 'front.jpg, 1 of 3' }))
    expect(screen.getByRole('button', { name: 'front.jpg, 1 of 3' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'label.jpg, 3 of 3' }))
    expect(names()).toEqual(['back.jpg, 1 of 3', 'label.jpg, 2 of 3', 'front.jpg, 3 of 3'])
    expect(changes.map((c) => c.map((i) => i.id))).toEqual([['back', 'label', 'front']])
    expect(document.activeElement?.getAttribute('aria-label')).toBe('front.jpg, 3 of 3')
    expect(parts('handle').every((h) => h.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('file-upload/tap: Space picks up the file, the arrow keys move it, and Space puts it in its position', async () => {
    const { names, changes } = setup({ defaultValue: three })
    screen.getByRole('button', { name: 'front.jpg, 1 of 3' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(names()[0]).toBe('front.jpg, 1 of 3')
    await userEvent.keyboard(' {ArrowRight}')
    expect(names()).toEqual(['back.jpg, 1 of 3', 'front.jpg, 2 of 3', 'label.jpg, 3 of 3'])
    // The sequence of the app changes at the end of the move.
    expect(changes).toHaveLength(0)
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft} ')
    expect(names()).toEqual(['back.jpg, 1 of 3', 'front.jpg, 2 of 3', 'label.jpg, 3 of 3'])
    expect(changes.at(-1)?.map((i) => i.id)).toEqual(['back', 'front', 'label'])
    expect(document.activeElement?.getAttribute('aria-label')).toBe('front.jpg, 2 of 3')
  })

  it('file-upload/tap: Escape puts the file back, and no other part hears the key', async () => {
    const heard = vi.fn()
    document.addEventListener('keydown', heard)
    const { names, changes } = setup({ defaultValue: three })
    screen.getByRole('button', { name: 'label.jpg, 3 of 3' }).focus()
    await userEvent.keyboard(' {ArrowLeft}{ArrowLeft}')
    expect(names()[0]).toBe('label.jpg, 1 of 3')
    heard.mockClear()
    await userEvent.keyboard('{Escape}')
    expect(names()).toEqual(['front.jpg, 1 of 3', 'back.jpg, 2 of 3', 'label.jpg, 3 of 3'])
    expect([changes.length, heard.mock.calls.length]).toEqual([0, 0])
    document.removeEventListener('keydown', heard)
  })

  it('file-upload/tap: the file stays in its new position when the focus leaves the list', async () => {
    const { changes } = setup({ defaultValue: three })
    render(<button type="button">Continue</button>)
    screen.getByRole('button', { name: 'front.jpg, 1 of 3' }).focus()
    await userEvent.keyboard(' {ArrowRight}')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(changes.at(-1)?.map((i) => i.id)).toEqual(['back', 'front', 'label'])
  })

  it('file-upload/direction: in right-to-left, the left arrow key goes to the next position', async () => {
    const { names } = setup({ defaultValue: three })
    const list = screen.getAllByRole('list')[0] as HTMLElement
    list.style.direction = 'rtl'
    screen.getByRole('button', { name: 'front.jpg, 1 of 3' }).focus()
    await userEvent.keyboard(' {ArrowLeft}')
    expect(names()[1]).toBe('front.jpg, 2 of 3')
  })

  it('file-upload/announce: a refused file, a result, and a new position, but not the percentage', async () => {
    const { group } = setup({ defaultValue: three })
    expect(region()?.getAttribute('aria-live')).toBe('polite')
    await drop(group(), file('back.jpg', 18_000_000), file('a.jpg'))
    expect(spoken()).toBe('back.jpg is 18 MB. The limit for an image is 15 MB.')
    run('a.jpg').onProgress(0.5)
    expect(spoken()).not.toContain('50')
    await run('a.jpg').ready()
    expect(spoken()).toContain('a.jpg is ready.')
    screen.getByRole('button', { name: 'front.jpg, 1 of 4' }).focus()
    await userEvent.keyboard(' {ArrowRight}')
    expect(spoken()).toContain('front.jpg is selected. Position 1 of 4.')
    expect(spoken()).toContain('front.jpg, position 2 of 4.')
    await userEvent.keyboard(' ')
    expect(spoken()).toContain('front.jpg is at position 2 of 4.')
  })

  it('file-upload/announce: while a dialog is open above the page, the live region in the dialog tells the result of an upload', async () => {
    const { group } = setup()
    await drop(group(), file('a.jpg'))
    render(<Dialog open title="Delete this order?" description="It goes away." confirmLabel="Delete" cancelLabel="Cancel" onConfirm={() => undefined} />)
    await run('a.jpg').ready()
    expect(spoken()).not.toContain('ready')
    expect(await within(screen.getByRole('alertdialog')).findByText('a.jpg is ready.')).toBeTruthy()
    expect(spoken()).not.toContain('ready')
  })

  it('file-upload/moment: the moments of a refused file, of a result, and of a new position', async () => {
    const { group, sent } = setup({ defaultValue: three })
    await drop(group(), file('back.jpg', 18_000_000), file('list.docx', 10, 'application/msword'), file('a.jpg'), file('b.jpg'))
    // One moment for the two refused files.
    expect(sent()).toEqual(['error'])
    await run('a.jpg').ready()
    await run('b.jpg').fail()
    expect(sent()).toEqual(['error', 'error'])
    await userEvent.click(screen.getByRole('button', { name: 'Try again: b.jpg' }))
    await run('b.jpg').ready()
    expect(sent()).toEqual(['error', 'error', 'success'])
    screen.getByRole('button', { name: 'front.jpg, 1 of 5' }).focus()
    await userEvent.keyboard(' {ArrowRight} ')
    expect(sent().slice(3)).toEqual(['drag-start', 'select', 'snap'])
    // The user selects a file and then its position.
    await userEvent.click(screen.getByRole('button', { name: 'back.jpg, 1 of 5' }))
    await userEvent.click(screen.getByRole('button', { name: 'label.jpg, 3 of 5' }))
    expect(sent().slice(6)).toEqual(['drag-start', 'snap'])
    // The browser reads the length of a video after the selection. The component then refuses the file.
    await drop(group(), file('demo75s.mp4', 10, 'video/mp4'))
    expect([sent().slice(8), part('problems')?.textContent?.includes('75 seconds')]).toEqual([['error'], true])
  })

  it('file-upload/moment: the error of the form emits one time, when it shows', () => {
    const sent: string[] = []
    const field = (props: object) => (
      <MomentProvider onMoment={({ moment }: MomentEvent) => sent.push(moment)}>
        <FileUpload label="Photos" onUpload={onUpload} {...props} />
      </MomentProvider>
    )
    const { rerender } = render(field({ error: 'Add a photo.' }))
    expect(sent).toEqual([])
    rerender(field({}))
    rerender(field({ error: 'Add a photo.' }))
    rerender(field({ error: 'Add two photos.' }))
    expect(sent).toEqual(['error'])
    // A disabled field shows its cause and no error.
    rerender(field({ disabled: true, error: 'Add a photo.' }))
    rerender(field({ disabled: true }))
    rerender(field({ disabled: true, error: 'Add a photo.' }))
    expect(sent).toEqual(['error'])
  })

  it('file-upload/no-direct-feedback: with no provider, no haptic and no sound start', async () => {
    const feedback = watchFeedback()
    render(<FileUpload label="Photos" onUpload={onUpload} defaultValue={three} />)
    await drop(screen.getByRole('group', { name: 'Photos' }), file('back.jpg', 18_000_000))
    screen.getByRole('button', { name: 'front.jpg, 1 of 3' }).focus()
    await userEvent.keyboard(' {ArrowRight} ')
    feedback.expectNone()
  })

  it('file-upload/add: a disabled upload has no action and takes no file', async () => {
    const { group } = setup({ defaultValue: three, disabled: true })
    await drop(group(), file('a.jpg'))
    fireEvent.paste(document.body, { clipboardData: { files: [file('b.jpg')] } })
    expect(onUpload).not.toHaveBeenCalled()
    // The action stays in the sequence of the Tab key, thus the user can find the cause.
    const [add, ...others] = within(group()).getAllByRole('button')
    expect([add?.getAttribute('aria-disabled'), others.length]).toEqual(['true', 0])
    const click = vi.spyOn(HTMLInputElement.prototype, 'click')
    await userEvent.click(add as HTMLElement)
    expect(click).not.toHaveBeenCalled()
  })

  /** The values that the form sends. */
  const sentBy = (form: HTMLElement) => new FormData(form as HTMLFormElement).getAll('photos')

  it('file-upload/form: the form sends the value of each file that is ready, in the sequence of the files', async () => {
    const { group } = setup({ name: 'photos', form: 'post', defaultValue: [{ ...ready('front'), value: 'f1' }, { ...ready('back'), value: 2 }] })
    const form = document.body.appendChild(Object.assign(document.createElement('form'), { id: 'post' }))
    try {
      await drop(group(), file('a.jpg'), file('b.jpg'))
      await run('b.jpg').ready({ value: 'b9' })
      expect(sentBy(form)).toEqual(['f1', '2', 'b9'])
      screen.getByRole('button', { name: 'front.jpg, 1 of 4' }).focus()
      await userEvent.keyboard(' {ArrowRight} ')
      expect(sentBy(form)).toEqual(['2', 'f1', 'b9'])
      // The file picker has no name, thus the form does not send the files a second time.
      expect([...form.elements].filter((e) => (e as HTMLInputElement).type === 'file').map((e) => (e as HTMLInputElement).name)).toEqual([''])
    } finally {
      form.remove()
    }
  })

  it('file-upload/form: with no file that is ready, or with a disabled field, the form sends nothing', () => {
    const view = render(
      <form aria-label="Post">
        <FileUpload label="Photos" name="photos" onUpload={onUpload} />
      </form>,
    )
    const form = screen.getByRole('form')
    expect(sentBy(form)).toEqual([])
    // The name stays in the page, thus a form can find the field.
    expect(form.querySelector('[name="photos"]')).toBeTruthy()
    view.unmount()
    render(
      <form aria-label="Post">
        <FileUpload label="Photos" name="photos" onUpload={onUpload} defaultValue={[{ ...ready('front'), value: 'f1' }]} disabled />
      </form>,
    )
    expect(sentBy(screen.getByRole('form'))).toEqual([])
  })

  it('file-upload/form: a reset brings the first files back and stops the uploads', async () => {
    const changes = vi.fn()
    render(
      <form aria-label="Post">
        <FileUpload label="Photos" name="photos" onUpload={onUpload} onValueChange={changes} defaultValue={three} />
      </form>,
    )
    await drop(screen.getByRole('group', { name: 'Photos' }), ...['a', 'b', 'c', 'd'].map((n) => file(`${n}.jpg`)))
    await userEvent.click(screen.getByRole('button', { name: 'Remove front.jpg' }))
    changes.mockClear()
    await act(async () => {
      ;(screen.getByRole('form') as HTMLFormElement).reset()
      await new Promise((resolve) => setTimeout(resolve))
    })
    expect(parts('tile').map((t) => t.dataset.tile)).toEqual(['front', 'back', 'label'])
    expect(changes.mock.calls).toEqual([[three]])
    expect(['a.jpg', 'b.jpg', 'c.jpg'].map((n) => run(n).signal.aborted)).toEqual([true, true, true])
    // The file that waited does not start.
    expect(onUpload).toHaveBeenCalledTimes(3)
  })

  it('file-upload/form: after a reset, a first file that was not complete uploads again', async () => {
    render(
      <form aria-label="Post">
        <FileUpload label="Photos" onUpload={onUpload} defaultValue={[{ ...ready('front'), state: 'uploading', file: file('front.jpg') }]} />
      </form>,
    )
    await userEvent.click(screen.getByRole('button', { name: /front\.jpg/ }))
    await act(async () => {
      ;(screen.getByRole('form') as HTMLFormElement).reset()
      await new Promise((resolve) => setTimeout(resolve))
    })
    expect([onUpload.mock.calls.length, run('front.jpg').signal.aborted]).toEqual([2, false])
    await run('front.jpg').ready()
    expect(part('tile')?.dataset.state).toBe('ready')
  })

  it('file-upload/form: a reset with the first files also removes the text about too many files', async () => {
    render(
      <form aria-label="Form">
        <FileUpload label="Photos" onUpload={onUpload} locale="en" limits={{ count: 1 }} defaultValue={[ready('front')]} />
      </form>,
    )
    await drop(screen.getByRole('group', { name: 'Photos' }), file('a.jpg'))
    expect(part('problems')?.textContent).toBe('The limit is 1 file. 1 file was not added.')
    await act(async () => {
      ;(screen.getByRole('form') as HTMLFormElement).reset()
      await new Promise((resolve) => setTimeout(resolve))
    })
    expect([part('problems'), parts('tile').length]).toEqual([null, 1])
  })

  it('file-upload/add: the colors go away when the drag ends and an element below the files is not there', () => {
    const { group } = setup()
    const root = group().parentElement as HTMLElement
    const over = () => group().hasAttribute('data-over')
    const data = { dataTransfer: { types: ['Files'], files: [] } }
    for (const end of [() => fireEvent.dragOver(document.body, data), () => fireEvent.pointerMove(document.body)]) {
      // The second element sends no dragleave, because it goes away.
      fireEvent.dragEnter(root, data)
      fireEvent.dragEnter(group(), data)
      fireEvent.dragLeave(root, data)
      fireEvent.dragOver(group(), data)
      expect(over()).toBe(true)
      end()
      expect(over()).toBe(false)
    }
  })

  it('file-upload/form: the error replaces the help text, with an icon and the invalid state', async () => {
    const { rerender, container } = render(<FileUpload label="Photos" help="Add four photos or more." optional onUpload={onUpload} aria-describedby="more" />)
    const group = screen.getByRole('group', { name: 'Photos (optional)' })
    const described = () => (group.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? id)
    expect([described(), group.hasAttribute('aria-invalid')]).toEqual([['Add four photos or more.', 'more'], false])
    rerender(<FileUpload label="Photos" help="Add four photos or more." error="Add a photo." optional onUpload={onUpload} />)
    expect([described(), group.getAttribute('aria-invalid')]).toEqual([['Add a photo.'], 'true'])
    expect([part('help'), part('error')?.querySelector('svg') !== null]).toEqual([null, true])
    expect(group.hasAttribute('data-invalid')).toBe(true)
    expect(part('area')?.className).toContain('[[data-invalid]_&]:[--upload-ring:var(--mono-color-role-danger)]')
    expect(await violations(container)).toEqual([])
    rerender(<FileUpload label="Photos" error="Add a photo." disabled disabledReason="The post is closed." onUpload={onUpload} />)
    expect([described(), group.hasAttribute('aria-invalid'), part('error')]).toEqual([['The post is closed.'], false, null])
  })

  it('file-upload/form: an error that the app changes at the blur waits for the end of the press', async () => {
    await expectSteadyError((props) => <FileUpload label="Photos" onUpload={onUpload} {...props} />)
  })

  it('file-upload/form: onFocus and onBlur tell about the group, not about each file', async () => {
    const calls: string[] = []
    render(
      <>
        <FileUpload label="Photos" onUpload={onUpload} defaultValue={three} onFocus={() => calls.push('focus')} onBlur={() => calls.push('blur')} />
        <button type="button">After</button>
      </>,
    )
    await userEvent.tab()
    await userEvent.tab()
    await userEvent.tab()
    expect(calls).toEqual(['focus'])
    screen.getByRole('button', { name: 'After' }).focus()
    expect(calls).toEqual(['focus', 'blur'])
  })

  it('file-upload/refuse: when the check of the length refuses a file, the focus stays on this file', async () => {
    const { group } = setup({ defaultValue: [ready('front')] })
    act(() => void fireEvent.drop(group(), { dataTransfer: { types: ['Files'], files: [file('demo75s.mp4', 10, 'video/mp4')] } }))
    act(() => screen.getByRole('button', { name: 'Cancel the upload of demo75s.mp4' }).focus())
    // The browser gives the length.
    await act(async () => {})
    const control = document.activeElement
    expect([control?.getAttribute('aria-label'), control?.closest('[data-tile]')?.getAttribute('data-state')]).toEqual(['Remove demo75s.mp4', 'refused'])
  })

  it('file-upload/failed: after a press on Try again, the focus stays on the file', async () => {
    const { group } = setup({ defaultValue: [ready('front')] })
    await drop(group(), file('a.jpg'))
    await run('a.jpg').fail()
    await userEvent.click(screen.getByRole('button', { name: 'Try again: a.jpg' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'a.jpg, 2 of 2' }))
    await run('a.jpg').ready()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'a.jpg, 2 of 2' }))
  })

  it('file-upload/add: after the first selection, the focus goes to the action that adds more files', async () => {
    const { container } = setup()
    screen.getByRole('button', { name: 'Select files' }).focus()
    await userEvent.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file('a.jpg'))
    expect(document.activeElement).toBe(part('add'))
    expect(document.activeElement?.closest('li')).toBeTruthy()
  })

  it('file-upload/add: at the maximum number of files, the focus goes to the last file', async () => {
    const { container } = setup({ defaultValue: [ready('front')], limits: { count: 2 } })
    part('add')?.focus()
    await userEvent.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file('a.jpg'))
    expect(part('add')).toBeNull()
    expect(document.activeElement?.closest('[data-tile]')).toBe(parts('tile').at(-1))
  })

  it('file-upload/direction: the label and the messages start at the start side, also in a parent that centers its text', () => {
    const { container } = setup()
    expect(container.querySelector('[data-mono="file-upload"]')?.className).toContain('text-start')
  })

  it('file-upload/add: a disabled field stops a drop, thus the browser does not open the file', () => {
    const { group } = setup({ disabled: true })
    const dataTransfer = { types: ['Files'], files: [file('a.jpg')], dropEffect: 'copy' }
    // fireEvent gives false when the default action is stopped.
    expect(['dragEnter', 'dragOver', 'drop'].map((type) => fireEvent[type as 'drop'](group(), { dataTransfer }))).toEqual([false, false, false])
    expect([dataTransfer.dropEffect, group().hasAttribute('data-over')]).toEqual(['none', false])
    // The label is a part of the component too.
    const label = document.querySelector('[data-part="label"]') as HTMLElement
    expect(['dragEnter', 'dragOver', 'drop'].map((type) => fireEvent[type as 'drop'](label, { dataTransfer }))).toEqual([false, false, false])
    expect(fireEvent.dragOver(group(), { dataTransfer: { types: ['text/plain'], files: [] } })).toBe(true)
  })
})

// The queue of the File upload (contract: ir/contracts/file-upload.json): the files, their checks, and their uploads. It
// is a small store outside of React, because an upload continues while the component renders again.
import { checkFile, checkSeconds, kindOf, type Problem, videoSeconds } from './file-upload.check'
import type { FileUploadMessages } from './file-upload.messages'
import type { FileUploadFunction, FileUploadItem, FileUploadLimits, FileUploadResult } from './file-upload.types'

/** The number of uploads at the same time. The other files wait. */
const AT_ONE_TIME = 3

/** What the queue reads from the component at each use. */
export interface QueueHost {
  accept: string
  limits: FileUploadLimits
  messages: FileUploadMessages
  upload: FileUploadFunction
  change?: (items: FileUploadItem[]) => void
  /** Tells a text to assistive technology (file-upload/announce). */
  announce: (text: string) => void
  emit: (moment: 'error' | 'success') => void
}

export interface QueueState {
  /** The files of the sequence, then the refused files. */
  items: FileUploadItem[]
  /** The message for files that are more than the limit. They have no tile. */
  notice?: string
}

export const isRefused = (item: FileUploadItem): boolean => item.state === 'refused'
/** A file that is not complete (file-upload/progress). */
export const isPending = (item: FileUploadItem): boolean => item.state === 'uploading' || item.state === 'processing'

/** The files of the sequence come first. Thus the positions 1, 2, 3 have no gap. */
const inOrder = (items: FileUploadItem[]): FileUploadItem[] => [...items.filter((i) => !isRefused(i)), ...items.filter(isRefused)]

let serial = 0

export class UploadQueue {
  private state: QueueState
  private readonly host: () => QueueHost
  private readonly listeners = new Set<() => void>()
  private readonly runs = new Map<string, AbortController>()
  /** The local addresses of the pictures, by the id of the file. The queue releases each one. */
  private readonly addresses = new Map<string, string>()
  private waiting: string[] = []
  /** The number of stops. A check that started before a stop does not start an upload after it. */
  private stops = 0

  constructor(items: FileUploadItem[], host: () => QueueHost) {
    this.state = { items: inOrder(items) }
    this.host = host
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  read = (): QueueState => this.state

  /** Changes the state. A quiet change is only an amount: the app does not hear it. */
  private write(items: FileUploadItem[], { notice, quiet }: { notice?: string; quiet?: boolean } = {}): void {
    this.state = { items: inOrder(items), notice }
    for (const listener of this.listeners) listener()
    if (!quiet) this.host().change?.(this.state.items)
  }

  private find = (id: string): FileUploadItem | undefined => this.state.items.find((i) => i.id === id)

  private patch(id: string, change: Partial<FileUploadItem>, quiet?: boolean): void {
    this.write(
      this.state.items.map((i) => (i.id === id ? { ...i, ...change } : i)),
      { notice: this.state.notice, quiet },
    )
  }

  /**
   * The component comes, or it comes back: a form with steps gives the saved items, and React can also hide a part of the page
   * and show it again. The local addresses of the pictures are not valid now, and the uploads stopped. Each item that has its
   * file gets a new address, and an upload that was in progress starts again.
   */
  start(): void {
    const again: string[] = []
    const items = this.state.items.map((item) => {
      const { id, file, kind, preview } = item
      if (!(file instanceof File) || isRefused(item)) return item
      const change: Partial<FileUploadItem> = {}
      if (kind !== 'file' && !this.addresses.has(id) && (!preview || preview.startsWith('blob:'))) change.preview = this.address(id, file, kind)
      if (isPending(item) && !this.runs.has(id) && !this.waiting.includes(id)) {
        again.push(id)
        change.state = 'uploading'
        change.progress = 0
      }
      return Object.keys(change).length ? { ...item, ...change } : item
    })
    if (items.some((item, i) => item !== this.state.items[i])) this.write(items, { notice: this.state.notice })
    for (const id of again) void this.prepare(id)
  }

  /** An id that no item has. A file that the app saved in an earlier visit can have an id of the same form. */
  private freeId(): string {
    do serial += 1
    while (this.find(`local-${serial}`))
    return `local-${serial}`
  }

  /** file-upload/refuse: the checks come first. A file that has a problem gets a tile with the problem, and no upload. */
  add(files: readonly File[]): void {
    if (!files.length) return
    const { accept, limits, messages, announce, emit } = this.host()
    const room = (limits.count ?? Number.POSITIVE_INFINITY) - this.state.items.filter((i) => !isRefused(i)).length
    const added: FileUploadItem[] = []
    const spoken: string[] = []
    let extra = 0
    for (const file of files) {
      const item: FileUploadItem = { id: this.freeId(), name: file.name, size: file.size, kind: kindOf(file), state: 'uploading', progress: 0, file }
      const problem = checkFile(file, accept, limits)
      if (problem) {
        const refused = this.refused(item, problem)
        spoken.push(refused.message ?? '')
        added.push(refused)
      } else if (added.filter((i) => !isRefused(i)).length >= room) extra += 1
      else added.push({ ...item, preview: this.address(item.id, file, item.kind) })
    }
    const notice = extra > 0 && limits.count !== undefined ? messages.tooMany(limits.count, extra) : undefined
    if (notice) spoken.push(notice)
    this.write([...this.state.items, ...added], { notice })
    if (spoken.length) {
      announce(spoken.join(' '))
      emit('error')
    }
    for (const item of added) if (item.state === 'uploading') void this.prepare(item.id)
  }

  private address(id: string, file: File, kind: FileUploadItem['kind']): string | undefined {
    if (kind === 'file') return undefined
    const address = URL.createObjectURL(file)
    this.addresses.set(id, address)
    return address
  }

  private release(id: string): void {
    const address = this.addresses.get(id)
    if (address) URL.revokeObjectURL(address)
    this.addresses.delete(id)
  }

  private refused(item: FileUploadItem, problem: Problem): FileUploadItem {
    const { messages } = this.host()
    return { ...item, state: 'refused', progress: undefined, problem: messages.problem(problem), message: messages.message(item.name, problem, item.kind) }
  }

  /** The length of a video comes from the file. It is known a short time later, before the upload starts. */
  private async prepare(id: string): Promise<void> {
    const item = this.find(id)
    if (item?.kind === 'video' && item.preview) {
      const { stops } = this
      const seconds = await videoSeconds(item.preview)
      const now = this.find(id)
      if (!now || stops !== this.stops) return
      const problem = checkSeconds(seconds, this.host().limits)
      if (problem) {
        const refused = this.refused({ ...now, seconds, preview: undefined }, problem)
        this.release(id)
        this.patch(id, refused)
        this.host().announce(refused.message ?? '')
        this.host().emit('error')
        return
      }
      this.patch(id, { seconds }, true)
    }
    this.waiting.push(id)
    this.next()
  }

  private next(): void {
    while (this.runs.size < AT_ONE_TIME) {
      const id = this.waiting.shift()
      if (id === undefined) return
      const file = this.find(id)?.file
      if (file) void this.run(id, file)
    }
  }

  private async run(id: string, file: File): Promise<void> {
    const controller = new AbortController()
    const { signal } = controller
    this.runs.set(id, controller)
    let result: FileUploadResult | undefined
    let failed = false
    try {
      result = (await this.host().upload(file, { signal, onProgress: (fraction) => this.progress(id, signal, fraction) })) ?? undefined
    } catch {
      failed = true
    }
    // The user removed the file, or the component went away.
    if (signal.aborted) return
    this.runs.delete(id)
    if (failed) this.patch(id, { state: 'failed', progress: undefined })
    else {
      this.patch(id, { state: 'ready', progress: undefined, value: result?.value, ...(result?.preview ? { preview: result.preview } : {}) })
      if (result?.preview) this.release(id)
    }
    const { messages, announce, emit } = this.host()
    announce(failed ? messages.notUploaded(file.name) : messages.ready(file.name))
    if (failed) emit('error')
    // file-upload/moment: the task is complete when no file is in progress and no upload failed.
    else if (!this.state.items.some((i) => isPending(i) || i.state === 'failed')) emit('success')
    this.next()
  }

  /** file-upload/progress: at the full amount, the server did not confirm the file. The tile shows Processing. */
  private progress(id: string, signal: AbortSignal, fraction: number): void {
    // An upload that failed can tell an amount later. It is not for the next upload of the file.
    if (this.runs.get(id)?.signal !== signal || this.find(id)?.state !== 'uploading') return
    if (fraction >= 1) this.patch(id, { state: 'processing', progress: undefined })
    // An app that divides by a length of 0 gives NaN.
    else this.patch(id, { progress: fraction > 0 ? fraction : 0 }, true)
  }

  /** file-upload/failed: the file goes back to the end of the queue. Its position does not change. */
  retry(id: string): void {
    if (this.find(id)?.state !== 'failed') return
    this.patch(id, { state: 'uploading', progress: 0 })
    this.waiting.push(id)
    this.next()
  }

  /** file-upload/remove: a remove during the upload cancels it. */
  remove(id: string): void {
    this.runs.get(id)?.abort()
    this.runs.delete(id)
    this.waiting = this.waiting.filter((other) => other !== id)
    this.release(id)
    this.write(this.state.items.filter((i) => i.id !== id))
    this.next()
  }

  /** Puts a file at a new position of the sequence. */
  move(id: string, to: number): void {
    const item = this.find(id)
    if (!item || this.state.items[to]?.id === id) return
    const rest = this.state.items.filter((i) => i.id !== id)
    this.write([...rest.slice(0, to), item, ...rest.slice(to)], { notice: this.state.notice })
  }

  /** The component goes away: the uploads stop. */
  stop(): void {
    this.stops += 1
    for (const controller of this.runs.values()) controller.abort()
    this.runs.clear()
    this.waiting = []
    for (const id of [...this.addresses.keys()]) this.release(id)
  }

  /** file-upload/form: a reset brings the first files back, and the uploads stop. */
  reset(items: FileUploadItem[]): void {
    this.stop()
    const first = inOrder(items)
    const same = first.length === this.state.items.length && first.every((item, i) => item === this.state.items[i])
    if (!same || this.state.notice) this.write(first, { quiet: same })
    this.start()
  }
}

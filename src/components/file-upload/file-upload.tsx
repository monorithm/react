// The File upload of the language (contract: ir/contracts/file-upload.json): photos, videos, and files for a form. The
// component checks the files, shows the progress, and changes the sequence. The app sends each file (onUpload). The
// tokens and the geometry of the contract give the look (file-upload.variants.ts, components.css).
import { Button as Base } from '@base-ui/react/button'
import { type DragEvent, type FocusEvent, type ReactNode, type Ref, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLiveLines } from '@monorithm/react/contexts/announcer-context'
import { useErrorMoment } from '@monorithm/react/hooks/use-error-moment'
import { useFocusRef } from '@monorithm/react/hooks/use-focus-ref'
import { useFormReset } from '@monorithm/react/hooks/use-form-reset'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { IconError, IconPlus, IconUpload } from '@monorithm/react/icons'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { useSteady } from '@monorithm/react/hooks/use-steady'
import { cx, describedBy } from '@monorithm/react/lib/cx'
import { withMessages } from '@monorithm/react/lib/with-messages'
import { Button } from '../button/button'
import { Spinner } from '../progress/progress.spinner'
import { fieldError, fieldHelp, fieldLabel, fieldLabelText, fieldMessageIcon, fieldOptional } from '../text-field/text-field.variants'
import { accepts, DEFAULT_LIMITS } from './file-upload.check'
import { tileOf, useMove } from './file-upload.move'
import { isPending, isRefused, type QueueHost, UploadQueue } from './file-upload.queue'
import { englishMessages, type FileUploadMessages } from './file-upload.messages'
import { usePaste } from './file-upload.paste'
import { RefusedTile, Tile } from './file-upload.tile'
import type { FileUploadFunction, FileUploadItem, FileUploadLimits } from './file-upload.types'
import * as look from './file-upload.variants'

export interface FileUploadProps {
  /** The name of the field, above the files, for example "Photos" (file-upload/role). */
  label: ReactNode
  /** Sends one file. The promise ends when the file is ready, and a rejection is a failed upload. */
  onUpload: FileUploadFunction
  /** The files at the start, and after a reset of the form (file-upload/form). */
  defaultValue?: FileUploadItem[]
  /**
   * Called when a file comes, goes, or changes its state or its position. The first photo or video is the cover. It is
   * not called for each change of the percentage. isFileUploadComplete(items) tells when the user can continue. When the
   * component comes back with files of this device, it is also called, because their local addresses are new.
   */
  onValueChange?: (items: FileUploadItem[]) => void
  /** The types, in the form of the file picker: "image/*,video/*" (the default), "image/*", ".pdf,image/jpeg". */
  accept?: string
  /** The limits (file-upload/refuse). A kind that you do not give keeps its default limit, and `{}` removes the limit of a kind. */
  limits?: FileUploadLimits
  /** One line of help text below the files. */
  help?: ReactNode
  /** The error of the form, for example "Add a photo." It replaces the help text. It stays until the app removes it. */
  error?: ReactNode
  /** An optional field: the label ends with the word optional. A necessary field has no mark. */
  optional?: boolean
  /** The word after the label of an optional field. The default is "(optional)". */
  optionalLabel?: ReactNode
  disabled?: boolean
  /** The cause of the disabled state. It replaces the help text. */
  disabledReason?: ReactNode
  /**
   * The form sends the value of each file that is ready under this name (file-upload/form). It is the value that onUpload
   * gave, when it is a text or a number.
   */
  name?: string
  /** The id of the form, for a field that is outside its form. */
  form?: string
  /** Called when the focus comes into the group. A move from file to file does not call it. */
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void
  /** Called when the focus leaves the group. */
  onBlur?: (event: FocusEvent<HTMLDivElement>) => void
  /** The locale of the numbers. The default is the locale of the runtime. */
  locale?: Intl.LocalesArgument
  /** The texts in the language of the user. A text that you do not give is English. */
  messages?: Partial<FileUploadMessages>
  /** The id of the group. */
  id?: string
  /** The class names of the root. The other attributes are on the group. */
  className?: string
  'aria-describedby'?: string
  /** The action that opens the file picker. When the field has the maximum number of files, it is the first file. */
  ref?: Ref<HTMLElement>
}

/** True when each file is ready. A refused file does not count, because the form does not send it. */
export const isFileUploadComplete = (items: readonly FileUploadItem[]): boolean => items.every((i) => i.state === 'ready' || isRefused(i))

const hasFiles = (event: DragEvent): boolean => event.dataTransfer.types.includes('Files')
/** The focus comes from outside the group, or it leaves the group. */
const crosses = (event: FocusEvent): boolean => !event.currentTarget.contains(event.relatedTarget)
/** The part of a tile that takes the focus. */
const STOP = '[data-part="handle"], [data-part="remove"]'
/** The part of the field that takes the focus: the action that adds files, or the first file. */
const stopOf = (group: HTMLElement | null): HTMLElement | null => group?.querySelector<HTMLElement>('[data-part="add"]') ?? group?.querySelector<HTMLElement>(STOP) ?? null

export function FileUpload({
  label,
  onUpload,
  defaultValue,
  onValueChange,
  accept = 'image/*,video/*',
  limits: given,
  help,
  error: newError,
  optional = false,
  optionalLabel = '(optional)',
  disabled = false,
  disabledReason,
  name,
  form,
  onFocus,
  onBlur,
  locale,
  messages: own,
  id,
  className,
  'aria-describedby': description,
  ref,
  ...data
}: FileUploadProps) {
  const emit = useMoment('file-upload')
  const moveHelpId = useId()
  const hintId = useId()
  const labelId = useId()
  const messageId = useId()
  // A limit with the value undefined keeps its default, as a text does.
  const limits = withMessages(DEFAULT_LIMITS, given)
  const messages = withMessages(englishMessages(accept, limits, locale), own)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const groupRef = useRef<HTMLDivElement>(null)

  // file-upload/announce: each text is a new line, thus a screen reader reads each one. The old lines go away.
  const [spoken, setSpoken] = useState<{ key: number; text: string }[]>([])
  const announce = useCallback((text: string) => setSpoken((lines) => [...lines.slice(-3), { key: (lines.at(-1)?.key ?? 0) + 1, text }]), [])
  // An upload can end while a modal surface is open above the page. Then the announcer of the app tells it in the surface.
  const { told, regions } = useLiveLines(rootRef, spoken)

  const host: QueueHost = { accept, limits, messages, upload: onUpload, change: onValueChange, announce, emit }
  const latest = useRef(host)
  useLayoutEffect(() => {
    latest.current = host
  })
  const [queue] = useState(() => new UploadQueue(defaultValue ?? [], () => latest.current))
  const { items, notice } = useSyncExternalStore(queue.subscribe, queue.read, queue.read)
  useEffect(() => {
    queue.start()
    return () => queue.stop()
  }, [queue])
  // file-upload/form: the input of the file picker is always there, thus it finds the form.
  useFormReset(inputRef, () => queue.reset(defaultValue ?? []), form)
  useFocusRef(ref, () => stopOf(groupRef.current))
  // The control with the focus can go away: the list takes the place of the area, or a check after the selection refuses a
  // file and its tile changes. The focus then goes to the same file, to the action that adds files, or to the last file.
  useKeptFocus(groupRef, (lost) => {
    const file = lost.closest<HTMLElement>('[data-tile]')?.dataset.tile
    const same = file ? tileOf(listRef.current, file)?.querySelector<HTMLElement>(STOP) : null
    // The tile that adds files goes away at the maximum number of files. The new file is the last one of the sequence.
    return same ?? groupRef.current?.querySelector<HTMLElement>('[data-part="add"]') ?? [...(groupRef.current?.querySelectorAll<HTMLElement>(STOP) ?? [])].at(-1)
  })

  const sequence = items.filter((i) => !isRefused(i))
  const refused = items.filter(isRefused)
  const pending = items.filter(isPending).length
  const full = limits.count !== undefined && sequence.length >= limits.count
  const names = new Map(items.map((i) => [i.id, i.name]))

  const move = useMove(listRef, {
    ids: sequence.map((i) => i.id),
    move: (file, to) => queue.move(file, to),
    emit,
    say: (what, file, at) => {
      const name = names.get(file) ?? ''
      announce(what === 'canceled' ? messages.canceled(name) : messages[what](name, at + 1, sequence.length))
    },
  })

  const add = (files: Iterable<File>) => {
    if (!disabled) queue.add([...files])
  }

  // file-upload/add: a paste of an image.
  usePaste(groupRef, disabled, { canUse: (files) => !full && files.some((file) => accepts(accept, file)), add })

  // file-upload/remove: the focus goes to the next file, then to the file before it, then to the action that adds.
  const remove = (file: string) => {
    const ids = [...move.order, ...refused.map((i) => i.id)]
    const index = ids.indexOf(file)
    const next = ids[index + 1] ?? ids[index - 1]
    move.glide(() => queue.remove(file))
    const target = (next ? tileOf(listRef.current, next) : null)?.querySelector<HTMLElement>(STOP) ?? groupRef.current?.querySelector<HTMLElement>('[data-part="add"]')
    target?.focus()
  }
  /** Try again goes away at the press, thus the focus goes to its file. */
  const retry = (file: string) => {
    tileOf(listRef.current, file)?.querySelector<HTMLElement>(STOP)?.focus({ preventScroll: true })
    queue.retry(file)
  }

  const [isOver, setOver] = useState(false)
  // The pointer goes from one element of the component to the next one, thus the component counts them.
  const depth = useRef(0)
  // An element that goes away below the files sends no event, for example the status at the end of an upload. Thus the document
  // also tells that the files are out of the component, or that the drag came to its end.
  useEffect(() => {
    if (!isOver) return
    const leave = (event: Event) => {
      if (event.type === 'dragover' && event.target instanceof Node && rootRef.current?.contains(event.target)) return
      depth.current = 0
      setOver(false)
    }
    document.addEventListener('dragover', leave)
    document.addEventListener('pointermove', leave)
    return () => {
      document.removeEventListener('dragover', leave)
      document.removeEventListener('pointermove', leave)
    }
  }, [isOver])
  const drop = {
    // A disabled field also stops the event.
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      if (disabled) return
      depth.current += 1
      setOver(true)
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
    },
    onDragLeave: (event: DragEvent) => {
      if (disabled || !hasFiles(event)) return
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setOver(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth.current = 0
      setOver(false)
      add(event.dataTransfer.files)
    },
  }

  // file-upload/cover: during a move, the first photo or video in the new sequence. A form for one file has no cover.
  const kinds = new Map(sequence.map((i) => [i.id, i.kind]))
  const cover = limits.count === 1 ? undefined : move.order.find((file) => kinds.get(file) !== 'file')
  const select = () => inputRef.current?.click()
  const tile = (item: FileUploadItem | undefined, index: number): ReactNode =>
    item ? (
      <Tile
        key={item.id}
        item={item}
        messages={messages}
        position={index + 1}
        count={sequence.length}
        cover={item.id === cover}
        held={move.held?.id === item.id}
        lifted={move.held?.id === item.id && move.held.drag}
        disabled={disabled}
        locale={locale}
        helpId={moveHelpId}
        onPointerDown={move.onPointerDown}
        onSelect={move.onSelect}
        onKeyDown={move.onKeyDown}
        onRetry={retry}
        onRemove={remove}
      />
    ) : null
  const problems = [...refused.map((i) => ({ key: i.id, text: i.message })), ...(notice ? [{ key: 'notice', text: notice }] : [])]

  const values = sequence.flatMap(({ state, value }) => (state === 'ready' && (typeof value === 'string' || typeof value === 'number') ? [String(value)] : []))
  // file-upload/form: an error that the app changes at the blur waits for the end of the press.
  const error = useSteady(newError)
  const invalid = !disabled && Boolean(error)
  // file-upload/moment
  useErrorMoment(emit, invalid)
  const text = disabled && disabledReason ? disabledReason : help
  const group = (
    <div
      {...data}
      ref={groupRef}
      id={id}
      data-part="files"
      data-over={isOver || undefined}
      data-invalid={(invalid && !isOver) || undefined}
      role="group"
      aria-labelledby={labelId}
      aria-describedby={describedBy((invalid || Boolean(text)) && messageId, description)}
      aria-invalid={invalid || undefined}
      onFocus={(event) => {
        if (crosses(event)) onFocus?.(event)
      }}
      onBlur={(event) => {
        if (crosses(event)) onBlur?.(event)
      }}
      className={look.upload}
    >
      <input
        ref={inputRef}
        type="file"
        hidden
        form={form}
        aria-hidden="true"
        tabIndex={-1}
        accept={accept}
        multiple={limits.count !== 1}
        onChange={(event) => {
          add(event.currentTarget.files ?? [])
          // The same file can come again, for example after a remove.
          event.currentTarget.value = ''
        }}
      />
      {/* file-upload/form: with no file that is ready, the form sends nothing. The disabled input keeps the name (data-empty). */}
      {name === undefined ? null : values.length ? (
        values.map((value, i) => <input key={i} type="hidden" name={name} form={form} value={value} disabled={disabled} />)
      ) : (
        <input type="hidden" name={name} form={form} disabled data-empty={disabled ? undefined : ''} />
      )}
      {items.length === 0 ? (
        <div data-part="area" className={look.area}>
          <span aria-hidden="true" className={look.areaIcon}>
            <IconUpload />
          </span>
          <span className={cx(look.areaTitle, look.onlyPointer)}>{messages.drop}</span>
          <span className={cx(look.areaTitle, look.onlyTouch)}>{messages.add}</span>
          {messages.hint ? (
            <span id={hintId} className={look.areaHint}>
              {messages.hint}
            </span>
          ) : null}
          <Button size="sm" data-part="add" disabled={disabled} aria-describedby={messages.hint ? hintId : undefined} onClick={select}>
            {messages.select}
          </Button>
          {messages.paste ? <span className={cx(look.areaPaste, look.onlyPointer)}>{messages.paste}</span> : null}
        </div>
      ) : (
        // role="list": Safari removes the list role from a list with no bullets.
        <ul ref={listRef} role="list" className={look.grid}>
          {move.order.map((file, index) => tile(sequence.find((i) => i.id === file), index))}
          {refused.map((item) => (
            <RefusedTile key={item.id} item={item} messages={messages} onRemove={remove} />
          ))}
          {full ? null : (
            <li className={look.addPlace}>
              <Base
                type="button"
                data-part="add"
                disabled={disabled}
                focusableWhenDisabled
                onClick={() => {
                  emit('press')
                  select()
                }}
                className={look.add}
              >
                <span aria-hidden="true" className={look.addIcon}>
                  <IconPlus />
                </span>
                {messages.addMore}
              </Base>
            </li>
          )}
        </ul>
      )}
      {problems.length ? (
        <ul role="list" data-part="problems" className={look.problems}>
          {problems.map(({ key, text }) => (
            <li key={key} className={look.problem}>
              <span aria-hidden="true" className={look.problemIcon}>
                <IconError />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {pending ? (
        <p data-part="status" className={look.status}>
          <Spinner label={null} />
          {messages.pending(pending)}
        </p>
      ) : null}
      {sequence.length > 1 && !disabled ? (
        <span id={moveHelpId} hidden>
          {messages.moveHelp}
        </span>
      ) : null}
      <span aria-live="polite" aria-relevant="additions" data-part="announcer" className="sr-only">
        {spoken.map(({ key, text }) => (told.has(key) ? null : <span key={key}>{text}</span>))}
      </span>
      {regions}
    </div>
  )

  return (
    // file-upload/add: the label and the help text take a drop too. If not, the browser opens the file in the place of the page.
    <div ref={rootRef} data-mono="file-upload" className={cx(look.field, className)} {...drop}>
      <div id={labelId} data-part="label" className={fieldLabel}>
        <span className={fieldLabelText}>{label}</span>
        {optional ? (
          <>
            {' '}
            <span data-part="optional" className={fieldOptional}>
              {optionalLabel}
            </span>
          </>
        ) : null}
      </div>
      {group}
      {invalid ? (
        <div id={messageId} data-part="error" className={fieldError}>
          <span aria-hidden="true" className={fieldMessageIcon}>
            <IconError />
          </span>
          <span>{error}</span>
        </div>
      ) : text ? (
        <div id={messageId} data-part="help" className={fieldHelp}>
          {text}
        </div>
      ) : null}
    </div>
  )
}

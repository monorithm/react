// The tiles of the File upload (contract: ir/contracts/file-upload.json): a file of the sequence, and a refused file.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useState } from 'react'
import { IconClose, IconError, IconImage, IconVideo } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { formatTime } from '../audio-player/audio-player.time'
import { Button } from '../button/button'
import { fileType as typeOf, formatPercent } from '../document-row/document-row.format'
import { FileName, TextScale } from '../document-row/document-row.name'
import { MediaButton, mediaPill } from '../image-frame/image-frame.on-media'
import { Spinner } from '../progress/progress.spinner'
import type { FileUploadMessages } from './file-upload.messages'
import type { FileUploadItem } from './file-upload.types'
import * as look from './file-upload.variants'

/** The name of a file that has no picture: one line that is cut in the middle, and more lines with a larger text. */
const Name = ({ children }: { children: string }) => (
  <TextScale className={look.namePlace} contentClass={look.nameCenter}>
    <FileName name={children} className={look.fileName} />
  </TextScale>
)

/**
 * The picture of the file. A browser cannot show each type of image, thus an icon takes its place at an error. During the upload, the
 * shade is above the picture. A file with no picture has the shade below its sign and its name: their text is then visible.
 */
function Picture({ item: { kind, name, preview, state }, cover }: { item: FileUploadItem; cover: boolean }) {
  const [broken, setBroken] = useState({ address: '', times: 0 })
  const times = broken.address === preview ? broken.times : 0
  // A local video shows its first frame. The app can give the picture of a video or the video.
  const ways = !preview || kind === 'file' ? [] : kind === 'image' ? ['picture'] : preview.startsWith('blob:') ? ['video'] : ['picture', 'video']
  const way = ways[times]
  const shade = state === 'uploading' ? <span aria-hidden="true" data-part="shade" className={look.shade} /> : null
  if (preview && way) {
    const props = { className: look.picture, onError: () => setBroken({ address: preview, times: times + 1 }) }
    return (
      <>
        {way === 'picture' ? (
          <img src={preview} alt="" draggable={false} data-part="picture" {...props} />
        ) : (
          // The first frame of the video. A time of 0 shows no frame in some browsers.
          <video src={`${preview}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} data-part="picture" {...props} />
        )}
        {shade}
      </>
    )
  }
  const type = kind === 'file' ? typeOf(name) : undefined
  // With a larger text, the content can go up to the first row of the tile. There, the remove button is on a long type, for example
  // NUMBERS, and on the name of a file with no type.
  const isBelow = cover || type === '' || (type?.length ?? 0) > 4
  return (
    <>
      {shade}
      <span aria-hidden="true" data-part="page" className={cx(look.content, look.contentMuted, shade && look.contentShaded, shade && isBelow && look.contentShadedTop)}>
        {type !== undefined ? <span className={look.fileType}>{type}</span> : <span className={look.sign}>{kind === 'image' ? <IconImage /> : <IconVideo />}</span>}
        <Name>{name}</Name>
      </span>
    </>
  )
}

export interface TileProps {
  item: FileUploadItem
  messages: FileUploadMessages
  /** The position from 1. */
  position: number
  count: number
  /** True for the first photo or video (file-upload/cover). */
  cover: boolean
  held: boolean
  lifted: boolean
  disabled?: boolean
  locale?: Intl.LocalesArgument
  helpId: string
  onPointerDown: (event: PointerEvent<HTMLElement>, id: string) => void
  onSelect: (id: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>, id: string) => void
  onRetry: (id: string) => void
  onRemove: (id: string) => void
}

export function Tile({ item, messages, position, count, cover, held, lifted, disabled, locale, helpId, onPointerDown, onSelect, onKeyDown, onRetry, onRemove }: TileProps) {
  const { id, name, state, progress = 0 } = item
  const pending = state === 'uploading' || state === 'processing'
  const label = messages.item(name, position, count)
  const percent = formatPercent(progress, locale)
  return (
    // The title shows the full name to the pointer: the name in the tile can be cut, and it takes no pointer.
    <li title={name} data-part="tile" data-tile={id} data-state={state} data-held={held || undefined} data-lifted={lifted || undefined} className={look.tile}>
      {state === 'ready' || state === 'uploading' ? <Picture item={item} cover={cover} /> : null}
      {count > 1 && !disabled ? (
        // file-upload/tap: the tile is a button, thus a pointer, a keyboard, and a switch can select it.
        <button
          type="button"
          // Safari goes past a native control that does not have this value.
          tabIndex={0}
          data-part="handle"
          aria-label={label}
          aria-pressed={held}
          aria-describedby={helpId}
          onPointerDown={(event) => onPointerDown(event, id)}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => onKeyDown(event, id)}
          className={look.handle}
        />
      ) : (
        // One file has no sequence, thus there is no button.
        <span className={look.line}>
          <span className="sr-only">{label}</span>
        </span>
      )}
      {state === 'uploading' ? (
        <span data-part="amount" className={look.amount}>
          <span aria-hidden="true">{percent}</span>
          <span
            role="progressbar"
            aria-label={messages.uploadingName(name)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.floor(progress * 100)}
            aria-valuetext={percent}
            data-part="bar"
            className={look.barTrack}
          >
            <span style={{ '--upload-fraction': progress } as CSSProperties} className={look.barFill} />
          </span>
        </span>
      ) : null}
      {state === 'processing' ? (
        <span data-part="message" className={cx(look.content, look.contentMuted)}>
          <span className={look.spinner}>
            <Spinner label={null} />
          </span>
          {messages.processing}
        </span>
      ) : null}
      {state === 'failed' ? (
        <span data-part="message" className={cx(look.content, look.contentProblem, look.contentFailed)}>
          {/* The touch density has a larger action, and then the tile has no space for the sign. The text tells the state. */}
          {cover ? (
            <span aria-hidden="true" className={look.failedCover} />
          ) : (
            <>
              <span aria-hidden="true" className={cx(look.sign, look.onlyPointer)}>
                <IconError />
              </span>
              <span aria-hidden="true" className={cx(look.failedTop, look.onlyTouch)} />
            </>
          )}
          {messages.failed}
          {/* The tile has no picture, thus the name tells which file it is. */}
          <Name>{name}</Name>
          {item.file && !disabled ? (
            <Button size="sm" variant="ghost" aria-label={messages.retryName(name)} onClick={() => onRetry(id)}>
              {messages.retry}
            </Button>
          ) : null}
        </span>
      ) : null}
      {cover ? (
        <span data-part="cover" className={cx(look.cover, mediaPill)}>
          {messages.cover}
        </span>
      ) : null}
      {item.kind === 'video' && state === 'ready' && item.seconds !== undefined ? (
        <span data-part="length" className={cx(look.length, mediaPill)}>
          {formatTime(item.seconds, locale)}
        </span>
      ) : null}
      {disabled ? null : (
        <span className={look.remove}>
          {/* The button has its own tip, thus the browser does not show the title of the tile at the button. */}
          <MediaButton title="" label={(pending ? messages.cancelName : messages.removeName)(name)} icon={<IconClose />} data-part="remove" onClick={() => onRemove(id)} />
        </span>
      )}
    </li>
  )
}

/** file-upload/refuse: the tile of a file that the component refused. It has no position in the sequence. */
export function RefusedTile({ item: { id, name, problem }, messages, onRemove }: { item: FileUploadItem; messages: FileUploadMessages; onRemove: (id: string) => void }) {
  return (
    <li data-part="tile" data-tile={id} data-state="refused" className={look.tileRefused}>
      <span className="sr-only">{name}</span>
      <span data-part="message" className={cx(look.content, look.contentProblem)}>
        <span aria-hidden="true" className={look.sign}>
          <IconError />
        </span>
        {problem}
        <Button size="sm" variant="ghost" data-part="remove" aria-label={messages.removeName(name)} onClick={() => onRemove(id)}>
          {messages.remove}
        </Button>
      </span>
    </li>
  )
}

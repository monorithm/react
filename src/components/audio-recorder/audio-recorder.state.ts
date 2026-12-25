// The state of a recording: the question for the microphone, the recording, and its end. One session is one press on
// the microphone. A late answer or a late event of a session that ended has no effect.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Moment } from '@monorithm/react/lib/moments'
import { tokens } from '@monorithm/react/tokens/values'
import { stopPlayback } from '../audio-player/audio-player.exclusive'
import { type AudioRecorderError, canRecord, microphoneOff, reasonOf, recordingType } from './audio-recorder.media'

/** The shortest recording that goes out, in ms (audio-recorder/short). */
const MIN = tokens['duration.record-min'].value.value
/** The longest time of a timer, in ms. A longer time, and no limit (Infinity), would end at once. */
const LONGEST = 2 ** 31 - 1
/** The time that the hint shows, in ms. */
const HINT = tokens['duration.toast'].value.value

export interface AudioRecorderRecording {
  /** The sound file. */
  blob: Blob
  /** The length, in seconds. A file from a browser can have no length, thus save this value with the file. */
  duration: number
  /** The type of the file, for example "audio/mp4;codecs=mp4a.40.2". */
  type: string
}

/** What ends the recording: a release of the microphone, or the two controls. */
export type Grip = 'hold' | 'controls'

export interface RecorderState {
  phase: 'idle' | 'asking' | 'recording'
  grip: Grip
  /** The start of the sound, on the clock of performance.now(). */
  startedAt: number
  /** The end of the sound, when the recording stopped and waits for the user (audio-recorder/limit). */
  stoppedAt: number | null
  /** The text in the row at rest: how to record, or the problem. */
  message: 'hint' | AudioRecorderError | null
}

export interface RecorderOptions {
  /** The maximum length, in seconds. */
  maxDuration: number | undefined
  emit: (moment: Moment) => void
  onStart?: () => void
  onSend: (recording: AudioRecorderRecording) => void
  onCancel?: () => void
  onError?: (reason: AudioRecorderError) => void
}

export interface RecorderActions {
  start: (grip: Grip) => Promise<void>
  send: () => void
  cancel: () => void
  /** The finger left the microphone. It is armed when the slide got to the point where a release cancels. */
  release: (armed: boolean) => void
  /** The system took the touch away (audio-recorder/interrupted). */
  interrupt: () => void
}

interface Session {
  chunks: Blob[]
  stream?: MediaStream
  recorder?: MediaRecorder
  startedAt?: number
  endedAt?: number
  /** True after the user sent the recording: the file goes out when the recorder gives it. */
  sending?: boolean
  limit?: ReturnType<typeof setTimeout>
}

const IDLE: RecorderState = { phase: 'idle', grip: 'controls', startedAt: 0, stoppedAt: null, message: null }

function close(session: Session): void {
  clearTimeout(session.limit)
  if (session.recorder && session.recorder.state !== 'inactive') session.recorder.stop()
  microphoneOff(session.stream)
}

export function useRecorder(options: RecorderOptions): [RecorderState, RecorderActions] {
  const [state, setState] = useState<RecorderState>(IDLE)
  const session = useRef<Session | null>(null)
  // The events of a recording come later. They call the functions of the last render.
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })

  // audio-recorder/microphone-off: the recorder leaves the screen.
  useEffect(
    () => () => {
      const mine = session.current
      session.current = null
      if (mine) close(mine)
    },
    [],
  )

  // The hint goes away. A problem stays until the next press.
  useEffect(() => {
    if (state.message !== 'hint') return
    const timer = setTimeout(() => setState(IDLE), HINT)
    return () => clearTimeout(timer)
  }, [state])

  const end = (message: RecorderState['message'] = null) => {
    const mine = session.current
    session.current = null
    if (mine) close(mine)
    setState({ ...IDLE, message })
  }

  const fail = (reason: AudioRecorderError) => {
    end(reason)
    latest.current.emit('error')
    latest.current.onError?.(reason)
  }

  const cancel = (message: RecorderState['message'] = null) => {
    const started = session.current?.startedAt !== undefined
    if (!session.current) return
    end(message)
    // An app that got onStart always gets one answer: onSend, onCancel, or onError.
    if (started) latest.current.onCancel?.()
  }

  const deliver = (mine: Session) => {
    const type = mine.recorder?.mimeType || mine.chunks[0]?.type || ''
    const blob = new Blob(mine.chunks, { type })
    if (blob.size === 0) return fail('failed')
    const duration = ((mine.endedAt ?? 0) - (mine.startedAt ?? 0)) / 1000
    end()
    latest.current.emit('send')
    latest.current.onSend({ blob, duration, type })
  }

  const start = async (grip: Grip) => {
    if (session.current) return
    if (!canRecord()) return fail('not-supported')
    const mine: Session = { chunks: [] }
    const current = () => session.current === mine
    session.current = mine
    setState({ ...IDLE, phase: 'asking', grip })
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // audio-recorder/permission: the user cancelled before the answer.
      if (!current()) return microphoneOff(stream)
      mine.stream = stream
      const recorder = new MediaRecorder(stream, { mimeType: recordingType() })
      mine.recorder = recorder
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) mine.chunks.push(event.data)
      }
      recorder.onstart = () => {
        if (!current()) return
        const now = performance.now()
        mine.startedAt = now
        const { maxDuration, onStart } = latest.current
        if (maxDuration !== undefined && maxDuration * 1000 <= LONGEST) {
          mine.limit = setTimeout(() => {
            if (recorder.state !== 'inactive') recorder.stop()
          }, maxDuration * 1000)
        }
        setState((s) => ({ ...s, phase: 'recording', startedAt: now }))
        onStart?.()
      }
      recorder.onerror = () => {
        if (current()) fail('failed')
      }
      // The stop of the user, the maximum length, or a microphone that went off.
      recorder.onstop = () => {
        if (!current()) return
        const now = (mine.endedAt ??= performance.now())
        microphoneOff(stream)
        if (mine.sending) deliver(mine)
        else setState((s) => ({ ...s, stoppedAt: now }))
      }
      // audio-recorder/playback
      stopPlayback()
      recorder.start()
    } catch (error) {
      if (current()) fail(reasonOf(error))
    }
  }

  /** True in the first moments of the sound (audio-recorder/short). */
  const short = (mine: Session) => performance.now() - (mine.startedAt ?? 0) < MIN

  const send = () => {
    const mine = session.current
    if (!mine?.recorder || mine.startedAt === undefined || mine.sending || short(mine)) return
    if (mine.recorder.state === 'inactive') return deliver(mine)
    mine.sending = true
    mine.endedAt = performance.now()
    mine.recorder.stop()
  }

  const release = (armed: boolean) => {
    const mine = session.current
    if (!mine) return
    if (mine.startedAt === undefined) return cancel('hint')
    if (armed) return cancel()
    if (short(mine)) return cancel('hint')
    send()
  }

  const interrupt = () => {
    if (!session.current) return
    if (session.current.startedAt === undefined) return cancel('hint')
    setState((s) => ({ ...s, grip: 'controls' }))
  }

  return [state, { start, send, cancel: () => cancel(), release, interrupt }]
}

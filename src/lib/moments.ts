// The moments of the language: the types. A component emits a moment. It never starts a haptic or a sound directly: the
// app gives a handler, and the handler applies the moment policy (the platform, the system option, the app option).

/** The moments of the language (the feedback source and the contract schema of @monorithm/design). */
export type Moment =
  | 'press'
  | 'toggle'
  | 'select'
  | 'drag-start'
  | 'threshold'
  | 'snap'
  | 'open'
  | 'close'
  | 'success'
  | 'warning'
  | 'error'
  | 'notify'
  | 'send'
  // The app emits these two. No component emits them: a call or an alarm, and the start of the product.
  | 'ring'
  | 'launch'

export interface MomentEvent {
  moment: Moment
  /** For example "on" or "off" for toggle. For ring, "off" stops the ring. */
  variant?: string
  /** The id of the contract of the component that emits the moment. */
  source: string
}

export type MomentHandler = (event: MomentEvent) => void

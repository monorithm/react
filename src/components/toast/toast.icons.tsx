// The signs of the Toast (contract: ir/contracts/toast.json): the icons info, success, warning, and error of the icon set
// of the language, and the spinner of a loading toast. Each tone has a different shape, thus color is not the only sign of
// the tone (toast/tone-sign, toast/icon). Each sign takes the text color of its box (currentColor). Assistive technology
// does not read them (toast/icon-style).
import type { ComponentType } from 'react'
import { IconError, type IconProps, IconInfo, IconSuccess, IconWarning } from '@monorithm/react/icons'
import { toastSpinner } from './toast.variants'
import type { ToastTone } from './toast.types'

/** The icon of each tone (toast/icon). */
export const toneIcons: Record<ToastTone, ComponentType<IconProps>> = {
  info: IconInfo,
  success: IconSuccess,
  warning: IconWarning,
  danger: IconError,
}

/**
 * The keyframes of the spinner: one turn, and the pulse of the opacity from 1 to 0.4 and back (duration.pulse). The
 * language has no token for 0.4 at this time. Only the transform and the opacity change.
 */
const KEYFRAMES = '@keyframes mono-toast-spin{to{transform:rotate(1turn)}}@keyframes mono-toast-pulse{50%{opacity:0.4}}'

/**
 * The spinner of a loading toast (toast/loading). It turns in duration.spin. With reduced motion, it does not turn: it
 * pulses its opacity (toast/reduced-motion). React puts one copy of the style element in the head of the document.
 */
export function ToastSpinner() {
  return (
    <>
      <style href="mono-toast-motion" precedence="mono">
        {KEYFRAMES}
      </style>
      <svg aria-hidden="true" focusable="false" data-icon="spinner" viewBox="0 0 16 16" fill="none" className={toastSpinner}>
        {/* The drawing of the spinner of a loading button. The stroke is 2 of the 16 units of the icon. */}
        <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
        <path d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
      </svg>
    </>
  )
}

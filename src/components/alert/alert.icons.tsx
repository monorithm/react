// The signs of the Alert (contract: ir/contracts/alert.json): the icons of the icon set of the language. Each tone has a
// different shape, thus color is not the only sign of the tone (alert/tone-sign, alert/icon). Each sign takes the text
// color of its box (currentColor). Assistive technology does not read them.
import type { ComponentType } from 'react'
import { IconError, type IconProps, IconInfo, IconSuccess, IconWarning } from '@monorithm/react/icons'
import type { AlertTone } from './alert.variants'

/** The icon of each tone: info for info, success for success, warning for warning, and error for danger (alert/icon). */
export const toneIcons: Record<AlertTone, ComponentType<IconProps>> = {
  info: IconInfo,
  success: IconSuccess,
  warning: IconWarning,
  danger: IconError,
}

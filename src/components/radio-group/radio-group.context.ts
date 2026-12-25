// The state of the group, for its options.
import { createContext } from 'react'

/** list: rows. cards: option cards. */
export type RadioGroupVariant = 'list' | 'cards'

export interface RadioGroupState {
  variant: RadioGroupVariant
  /** The error of the group shows (radio-group/error). */
  invalid: boolean
  /** The value of the option that Tab goes to. With no value, Base UI selects the option (radio-group/keyboard). */
  tabStop?: string
}

export const RadioGroupContext = createContext<RadioGroupState>({ variant: 'list', invalid: false })

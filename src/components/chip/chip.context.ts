// The set of chips, for its chips: the count of the presses on Clear filters, and the element of the set.
import { createContext } from 'react'

/** The count of the presses on Clear filters. A change sets each filter chip with no pressed prop to off (chip/clear). */
export const ChipGroupContext = createContext(0)

/** The set that contains a chip. */
export const setOf = (chip: HTMLElement): HTMLElement | null => chip.closest<HTMLElement>('[data-mono="chip"][data-part="set"]')

// The content that the app gives to an optional part of a component.
import type { ReactNode } from 'react'

/**
 * True for a content that shows nothing on the screen, for example the result of `late && 'late'`. The component then does
 * not show the part, its label, or the separator before it. The number 0 is a content.
 */
export const isEmpty = (content: ReactNode): boolean => content === undefined || content === null || content === '' || typeof content === 'boolean'

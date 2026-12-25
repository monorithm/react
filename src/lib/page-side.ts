/**
 * For a text with a direction of its own (bdi) that can have more than one line. Its lines align with the side of the page, and
 * not with the side of its script: in a right-to-left page, the lines of an English text start at the right (text/direction).
 * Chrome has the value only with the prefix, and Firefox only with no prefix.
 */
export const PAGE_SIDE = '[text-align:-webkit-match-parent] supports-[text-align:match-parent]:[text-align:match-parent]'

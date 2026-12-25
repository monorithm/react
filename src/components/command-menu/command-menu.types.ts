// The commands and the texts of the command menu (contract: command-menu).
import type { ReactNode } from 'react'

/** A command: a page that it opens, or an action that it does. */
export interface CommandMenuCommand {
  /** No other command of the menu has this value. */
  id: string
  /** The name of the page, or the action with a verb: "Create a product" (command-menu/commands). */
  label: string
  /** An icon at the start side. Assistive technology does not read it. */
  icon?: ReactNode
  /** A short text at the end side: the place of a page, or a number (command-menu/end). The query can match it. */
  detail?: string
  /** The key of the same action outside the menu, for example "E", in a key cap at the end side (command-menu/end). */
  shortcut?: string
  /** More words that the query can match. They do not show (command-menu/match). */
  keywords?: string
  /**
   * Does the command. At this time the menu is closed, and the focus is back at its place (command-menu/select). If the
   * user cannot undo the action, open a dialog that confirms it (command-menu/danger).
   */
  onSelect: () => void
}

/** Commands that go together, with a name: "Pages". */
export interface CommandMenuGroup {
  label: string
  commands: readonly CommandMenuCommand[]
}

/** The texts of the menu. The defaults are English: an app gives the texts in the language of the user. */
export interface CommandMenuMessages {
  /** The name of the menu and of its list. */
  label: string
  /** The name of the input. It is also the text in the empty input. */
  search: string
  /** The number of results, for assistive technology (command-menu/count). */
  count: (total: number) => string
  /** No command matches: repeat the query and tell the user what to do (command-menu/no-result). */
  empty: (query: string) => string
  /** The app gets the commands (command-menu/loading). */
  loading: string
  /** The name of the close button. */
  close: string
  /** The text on the key caps. Some keyboards have different names. */
  escapeKey: string
  enterKey: string
  /** What the arrow keys and Enter do, in the footer (command-menu/hints). */
  move: string
  open: string
}

export const commandMenuMessages: CommandMenuMessages = {
  label: 'Command menu',
  search: 'Type a command or search',
  count: (total) => (total === 1 ? '1 result' : `${total} results`),
  empty: (query) => `No command matches \u201c${query}\u201d. Use a shorter word, or a different word.`,
  loading: 'Searching',
  close: 'Close',
  escapeKey: 'Esc',
  enterKey: 'Enter',
  move: 'Move',
  open: 'Open',
}

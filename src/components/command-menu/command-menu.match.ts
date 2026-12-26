// The match of the command menu (command-menu/match): each word of the query must be in the label, in the detail, or in
// the other names of a command. Case and accents do not change the result, as in the combobox.
import { fold, words } from '@monorithm/react/lib/match'
import type { CommandMenuCommand, CommandMenuGroup } from './command-menu.types'

/** The items that pass the test come first. The other sequence stays. */
const first = <Item>(items: readonly Item[], test: (item: Item) => boolean): Item[] => [
  ...items.filter(test),
  ...items.filter((item) => !test(item)),
]

/**
 * The groups with the commands that match. A group with no command goes away. The commands with a match in the label come
 * first, and their groups too: thus Enter does not do a command that matches only by a name that does not show.
 */
export function matchCommands(groups: readonly CommandMenuGroup[], query: string): readonly CommandMenuGroup[] {
  const parts = words(query)
  const inLabel = (command: CommandMenuCommand) => fold(command.label).includes(parts[0] ?? '')
  const matches = (command: CommandMenuCommand) => {
    const text = fold([command.label, command.detail, command.keywords].filter(Boolean).join(' '))
    return parts.every((word) => text.includes(word))
  }
  const found = groups
    .map((group) => ({ label: group.label, commands: first(group.commands.filter(matches), inLabel) }))
    .filter((group) => group.commands.length > 0)
  return first(found, (group) => group.commands.some(inLabel))
}

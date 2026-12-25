// The sample of the command menu for the test of the full package (src/package.test.tsx).
import { CommandMenu } from '@monorithm/react/components/command-menu'
import type { Samples } from '../sample'

export const samples: Samples = {
  CommandMenu: (props) => <CommandMenu {...props} groups={[{ label: 'Pages', commands: [{ id: 'orders', label: 'Orders', onSelect: () => {} }] }]} defaultOpen />,
}

// The sample of the sidebar for the test of the full package (src/package.test.tsx).
import { Sidebar, type SidebarDestination } from '@monorithm/react/components/sidebar'
import { IconBox, IconHome } from '@monorithm/react/icons'
import type { Samples } from '../sample'

const destinations: SidebarDestination[] = [
  { value: 'home', label: 'Home', icon: <IconHome />, href: '#home' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders' },
]

export const samples: Samples = {
  Sidebar: (props) => (
    <Sidebar {...props} label="Main" current="home" groups={[{ destinations }]} />
  ),
}

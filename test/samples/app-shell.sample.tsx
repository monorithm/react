// The sample of the app shell for the test of the full package (src/package.test.tsx).
import { AppShell, AppShellPageHead, type AppShellDestination, AppShellToggle } from '@monorithm/react/components/app-shell'
import { IconBox, IconHome, IconUser } from '@monorithm/react/icons'
import type { Samples } from '../sample'

const destinations: AppShellDestination[] = [
  { value: 'home', label: 'Home', icon: <IconHome />, href: '#home' },
  { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders' },
  { value: 'you', label: 'You', icon: <IconUser />, href: '#you' },
]

export const samples: Samples = {
  AppShellPageHead: (props) => <AppShellPageHead {...props} title="Orders" />,
  AppShell: (props) => (
    <AppShell {...props} label="Main" current="home" groups={[{ destinations }]}>
      The page
    </AppShell>
  ),
  AppShellToggle: {
    inner: true,
    render: (props) => (
      <AppShell label="Main" current="home" groups={[{ destinations }]} header={<AppShellToggle {...props} />}>
        The page
      </AppShell>
    ),
  },
}

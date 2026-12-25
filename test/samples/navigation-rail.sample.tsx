// The sample of the navigation rail for the test of the full package (src/package.test.tsx).
import { NavigationRail } from '@monorithm/react/components/navigation-rail'
import { IconBox, IconHome, IconUser } from '@monorithm/react/icons'
import type { Samples } from '../sample'

export const samples: Samples = {
  NavigationRail: (props) => (
    <NavigationRail
      {...props}
      label="Main"
      current="home"
      destinations={[
        { value: 'home', label: 'Home', icon: <IconHome />, href: '#home' },
        { value: 'orders', label: 'Orders', icon: <IconBox />, href: '#orders' },
        { value: 'you', label: 'You', icon: <IconUser />, href: '#you' },
      ]}
    />
  ),
}

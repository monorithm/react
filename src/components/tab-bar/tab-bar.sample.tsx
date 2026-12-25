// The sample of the tab bar for the test of the full package (src/package.test.tsx).
import { TabBar } from './index'
import { IconBox, IconHome, IconUser } from '@monorithm/react/icons'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  TabBar: (props) => (
    <TabBar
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

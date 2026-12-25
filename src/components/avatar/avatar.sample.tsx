// The sample of the avatar for the test of the full package (src/package.test.tsx).
import { Avatar, AvatarButton, AvatarGroup } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Avatar: (props) => <Avatar {...props} name="Sam Rivera" />,
  AvatarButton: (props) => <AvatarButton {...props} name="Sam Rivera" />,
  AvatarGroup: (props) => <AvatarGroup {...props} items={[{ name: 'Sam Rivera' }, { name: 'Alex Kim' }]} />,
}

// The sample of the notification list for the test of the full package (src/package.test.tsx).
import { NotificationBell, NotificationList, type NotificationListGroup } from '@monorithm/react/components/notification-list'
import type { Samples } from '../sample'

const groups: NotificationListGroup[] = [{ label: 'Today', items: [{ id: 'sent', title: 'The order is on its way', time: '10:30', dateTime: '2026-11-20T10:30:00Z' }] }]

export const samples: Samples = {
  NotificationList: (props) => <NotificationList {...props} groups={groups} onItemOpen={() => {}} />,
  NotificationBell: (props) => <NotificationBell {...props} groups={groups} onItemOpen={() => {}} />,
}

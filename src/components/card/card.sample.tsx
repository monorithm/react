// The sample of the card for the test of the full package (src/package.test.tsx).
import { Card, CardBody, CardChart, CardFooter, CardHeader, CardMedia, CardStat } from './index'
import type { Samples } from '@monorithm/react/test/sample'

export const samples: Samples = {
  Card: (props) => <Card {...props}>Text</Card>,
  CardHeader: {
    inner: true,
    render: (props) => (
      <Card>
        <CardHeader {...props} title="Orders" level={2} />
      </Card>
    ),
  },
  CardBody: {
    inner: true,
    render: (props) => (
      <Card>
        <CardBody {...props}>Text</CardBody>
      </Card>
    ),
  },
  CardFooter: {
    inner: true,
    render: (props) => (
      <Card>
        <CardFooter {...props}>Text</CardFooter>
      </Card>
    ),
  },
  CardStat: {
    inner: true,
    render: (props) => (
      <Card>
        <CardStat {...props} label="Orders" level={2} value="12" />
      </Card>
    ),
  },
  CardChart: {
    inner: true,
    render: (props) => (
      <Card>
        <CardChart {...props} alternative="12 orders">
          <svg aria-hidden="true" />
        </CardChart>
      </Card>
    ),
  },
  CardMedia: {
    inner: true,
    render: (props) => (
      <Card>
        <CardMedia {...props} counter="1 / 3" badge="New">
          <img src="photo.jpg" alt="A bag" />
        </CardMedia>
      </Card>
    ),
  },
}

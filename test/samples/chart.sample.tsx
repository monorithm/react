// The sample of the chart for the test of the full package (src/package.test.tsx).
import { Chart, ChartShare, ChartSparkline } from '@monorithm/react/components/chart'
import type { Samples } from '../sample'

export const samples: Samples = {
  Chart: (props) => <Chart {...props} title="Trips" categories={['May', 'June']} categoryLabel="Month" series={[{ label: 'Bus', values: [3, 5] }]} />,
  ChartShare: (props) => <ChartShare {...props} label="Trips by type" parts={[{ label: 'Bus', value: 5 }, { label: 'Train', value: 3 }]} />,
  ChartSparkline: (props) => <ChartSparkline {...props} label="Trips increased from 3 to 5" values={[3, 4, 5]} />,
}

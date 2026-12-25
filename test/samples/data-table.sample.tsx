// The sample of the data table for the test of the full package (src/package.test.tsx).
import { DataTable } from '@monorithm/react/components/data-table'
import type { Samples } from '../sample'

export const samples: Samples = {
  DataTable: (props) => (
    <DataTable
      {...props}
      label="Orders"
      rows={[{ id: '12', client: 'Sam Rivera' }]}
      rowId={(row) => row.id}
      columns={[{ id: 'client', header: 'Client', type: 'text', value: (row) => row.client }]}
      empty={{ title: 'No orders' }}
    />
  ),
}

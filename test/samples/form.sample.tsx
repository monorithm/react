// The sample of the form for the test of the full package (src/package.test.tsx).
import { Form, FormSection } from '@monorithm/react/components/form'
import { TextField } from '@monorithm/react/components/text-field'
import type { Samples } from '../sample'

export const samples: Samples = {
  Form: (props) => (
    <Form {...props} onSubmit={() => {}}>
      <TextField label="Name" name="name" />
    </Form>
  ),
  FormSection: {
    inner: true,
    render: (props) => (
      <Form onSubmit={() => {}}>
        <FormSection {...props} title="Contact">
          <TextField label="Name" name="name" />
        </FormSection>
      </Form>
    ),
  },
}

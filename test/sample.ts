// The shape of a sample. src/package.test.tsx renders one sample of each exported component, and examines the rules that
// apply to each component. A released component has its sample in its folder (<id>.sample.tsx). The other components have
// theirs in test/samples/<id>.sample.tsx.
import type { ReactElement } from 'react'

/** The attributes that each component must give to an element. Spread them on the component. */
export interface SampleAttributes {
  ref: (element: Element | null) => void
  id: string
  className: string
  'aria-describedby': string
  'data-testid': string
}

export type SampleRender = (attributes: SampleAttributes) => ReactElement

export interface Sample {
  render: SampleRender
  /** A field: the ref gives the control that takes the focus, not the root. */
  field?: boolean
  /** className is not on the outer element of the sample: a part of a different component, or the trigger of an overlay. */
  inner?: boolean
}

/** The samples of a folder. The key is the exported name of the component. */
export type Samples = Record<string, SampleRender | Sample>

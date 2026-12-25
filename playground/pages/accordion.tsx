// The page of the Accordion: one at a time, more than one, and long texts with a control.
import { Accordion, type AccordionItem } from '@monorithm/react/components/accordion'
import { Button } from '@monorithm/react/components/button'
import { TextField } from '@monorithm/react/components/text-field'

export const title = 'Accordion'
export const group = 'Display'

const product: readonly AccordionItem[] = [
  { value: 'materials', title: 'Materials and care', summary: 'Cotton, washable', panel: 'Wash the shirt at 30 degrees with similar colors. Do not put it in a dryer. Iron it on the inner side.' },
  { value: 'delivery', title: 'Delivery', summary: 'Two to four days', panel: 'We send each package on the next work day. You get a message when it is on its way.' },
  { value: 'sizes', title: 'Sizes', summary: 'From S to XL', panel: 'The shirt has a regular fit. If you are between two sizes, select the larger size.' },
  { value: 'returns', title: 'Returns', summary: '30 days', panel: 'You can send an item back in 30 days. The item must be clean and in its package.' },
]

const options: readonly AccordionItem[] = [
  { value: 'language', title: 'Language and region', panel: 'The language of the menus, and the format of the dates and the numbers.' },
  {
    value: 'profile',
    title: 'Profile',
    panel: (
      <div className="flex flex-col items-start gap-4">
        <TextField label="Display name" defaultValue="Sample user" />
        <Button variant="secondary">Save</Button>
      </div>
    ),
  },
  { value: 'about', title: 'About this app', panel: 'The version, the licenses, and the contact address.' },
]

const long: readonly AccordionItem[] = [
  {
    value: 'long',
    title: 'A long title that does not fit on one line of a narrow column, thus it goes to a second line',
    summary: 'A long summary goes to more lines too. The header becomes higher, and no text is cut.',
    panel: 'The chevron stays at the center of the header.',
  },
  { value: 'short', title: 'A short title', panel: 'A section with no summary.' },
]

export default function AccordionPage() {
  return (
    <div className="grid max-w-5xl gap-8 md:grid-cols-2">
      <section className="flex flex-col gap-3">
        <h2 className="text-mono-body font-mono-strong text-mono-fg-strong">One at a time</h2>
        <Accordion items={product} defaultValue={['materials']} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-mono-body font-mono-strong text-mono-fg-strong">More than one</h2>
        <Accordion items={options} multiple defaultValue={['language', 'profile']} />
      </section>
      <section className="flex max-w-xs flex-col gap-3">
        <h2 className="text-mono-body font-mono-strong text-mono-fg-strong">Long texts</h2>
        <Accordion items={long} defaultValue={['long']} />
      </section>
    </div>
  )
}

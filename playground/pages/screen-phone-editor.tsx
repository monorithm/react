// The form of a product on a phone. A tap on the description opens the full-screen editor: Done gives the text to the form,
// and Cancel keeps the text of before. After Save, the product shows the text as its reader sees it. The product is a
// sample, and no server gets it. The screen has layout classes only: each look comes from a component of the package.
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { AppBar } from '@monorithm/react/components/app-bar'
import { Dialog } from '@monorithm/react/components/dialog'
import { Form } from '@monorithm/react/components/form'
import { IconButton } from '@monorithm/react/components/icon-button'
import { ImageFrame } from '@monorithm/react/components/image-frame'
import { Prose } from '@monorithm/react/components/prose'
import { RichTextEditor } from '@monorithm/react/components/rich-text-editor'
import { Heading } from '@monorithm/react/components/text'
import { TextField } from '@monorithm/react/components/text-field'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { IconEdit } from '@monorithm/react/icons'
import { picture } from '../media/samples'

export const title = 'Phone: text editor'
export const group = 'Screens'

/** The time of the simulated request, in ms. */
const REQUEST = 400
const euro = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })

interface Product {
  title: string
  /** Markdown with the eight formats. */
  description: string
}

const sample: Product = {
  title: 'Cotton bag',
  description: [
    'Made by hand from **recycled cotton** in a workshop near the sea.',
    '- Strap with a zip pocket\n- Fits a laptop of 13 inches\n- Each color is one of a kind',
    `Price before: ~~${euro.format(48)}~~. Now: ${euro.format(36)}.`,
    'To wash the bag:',
    '1. Use cold water and a soft soap.\n2. Dry it in the shade.\n3. Iron it from the inside.',
    '> I take this bag to the market each week.',
    'Use the code `BAG10` for 10% off.',
  ].join('\n\n'),
}

export default function PhoneEditorScreen() {
  return (
    <ToastProvider>
      <Screens />
    </ToastProvider>
  )
}

function Screens() {
  const [product, setProduct] = useState(sample)
  const [step, setStep] = useState<'edit' | 'product'>('edit')
  if (step === 'product') return <ProductStep product={product} onEdit={() => setStep('edit')} />
  return (
    <EditStep
      product={product}
      onBack={() => setStep('product')}
      onSaved={(next) => {
        setProduct(next)
        setStep('product')
      }}
    />
  )
}

/** The frame of a step: the bar, and the content with the margin of the page. The action bar of the form goes over this margin. */
function Step({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--mono-size-form-max-width) flex-col pt-[env(safe-area-inset-top)]">
      {bar}
      <main className="flex flex-1 flex-col px-(--mono-space-page-margin) pt-4">{children}</main>
    </div>
  )
}

function EditStep({ product, onBack, onSaved }: { product: Product; onBack: () => void; onSaved: (product: Product) => void }) {
  const toast = useToast()
  const form = useRef<HTMLFormElement>(null)
  const [asking, setAsking] = useState(false)
  const read = (data: FormData): Product => ({ title: String(data.get('title') ?? '').trim(), description: String(data.get('description') ?? '') })
  const back = () => {
    const now = read(new FormData(form.current ?? undefined))
    if (now.title === product.title && now.description === product.description) onBack()
    else setAsking(true)
  }
  return (
    <Step bar={<AppBar variant="detail" title="Edit product" backLabel="Back to the product" onBack={back} />}>
      <Form
        ref={form}
        className="flex-1 justify-between"
        submitLabel="Save product"
        validate={(data) => (read(data).title ? null : { title: 'Enter a title.' })}
        onSubmit={async (data) => {
          await new Promise((resolve) => setTimeout(resolve, REQUEST))
          onSaved(read(data))
          toast.add({ tone: 'success', title: 'Product saved' })
        }}
      >
        {(errors) => (
          <>
            <TextField name="title" label="Title" required defaultValue={product.title} error={errors.title} />
            <RichTextEditor name="description" label="Description" optional defaultValue={product.description} placeholder="The size, the material, and the care" />
          </>
        )}
      </Form>
      <Dialog
        variant="destructive"
        open={asking}
        onOpenChange={setAsking}
        title="Discard your changes?"
        description="The product keeps its title and its description of before."
        confirmLabel="Discard changes"
        cancelLabel="Continue to edit"
        onConfirm={onBack}
      />
    </Step>
  )
}

function ProductStep({ product, onEdit }: { product: Product; onEdit: () => void }) {
  const edit = useRef<HTMLButtonElement>(null)
  // The control with the focus was in the step before.
  useEffect(() => edit.current?.focus(), [])
  return (
    <Step bar={<AppBar variant="primary" title="Product" end={<IconButton ref={edit} label="Edit product" icon={<IconEdit />} onClick={onEdit} />} />}>
      <div className="flex flex-col gap-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <ImageFrame ratio="wide" alt="Hills in the evening" src={picture(200, 800, 450)} first />
        <Heading level={2}>{product.title}</Heading>
        {product.description ? <Prose markdown={product.description} /> : null}
      </div>
    </Step>
  )
}

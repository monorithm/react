// The options of a product in a bottom sheet, on top of the page of the product: the size, the quantity, and the
// delivery. The prices are samples in euros. The screen has layout classes only: each look comes from a component of the
// package.
import { useState } from 'react'
import { BottomSheet, type BottomSheetSnap } from '@monorithm/react/components/bottom-sheet'
import { Button } from '@monorithm/react/components/button'
import { IconButton } from '@monorithm/react/components/icon-button'
import { IdentityLine } from '@monorithm/react/components/identity-line'
import { ImageFrame } from '@monorithm/react/components/image-frame'
import { ListRow } from '@monorithm/react/components/list-row'
import { Menu } from '@monorithm/react/components/menu'
import { OptionGroup } from '@monorithm/react/components/option-group'
import { Radio, RadioGroup } from '@monorithm/react/components/radio-group'
import { Stepper } from '@monorithm/react/components/stepper'
import { Heading, Text } from '@monorithm/react/components/text'
import { ToastProvider, useToast } from '@monorithm/react/components/toast'
import { IconBack, IconMore, IconShare, IconTruck } from '@monorithm/react/icons'
import { samplePhoto } from '../section'

export const title = 'Phone: options of a product'
export const group = 'Screens'

const PRICE = 24
/** The maximum quantity of one order. */
const MOST = 9
const sizes = [
  { value: 's', label: 'Small', stock: 40 },
  { value: 'm', label: 'Medium', stock: 25 },
  { value: 'l', label: 'Large', stock: 2 },
  { value: 'xl', label: 'Extra large', stock: 0 },
] as const
const deliveries = [
  { value: 'home', label: 'Delivery to your address', price: 4.9, time: '1 to 2 days' },
  { value: 'pickup', label: 'Pickup at the shop', price: 0, time: 'Today' },
] as const

const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'EUR' })
const cost = (price: number) => (price === 0 ? 'Free' : money.format(price))
const photo = samplePhoto('#8a7f70', '#4d463c')

export default function PhoneOptionsScreen() {
  return (
    <ToastProvider>
      <Product />
    </ToastProvider>
  )
}

function Product() {
  const toast = useToast()
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--mono-size-form-max-width) flex-col pt-[env(safe-area-inset-top)]">
      <header className="flex h-13 items-center px-1.5">
        <IconButton label="Back to the shop" icon={<IconBack />} onClick={() => window.history.back()} />
        <span className="flex-1" />
        <IconButton label="Share" icon={<IconShare />} onClick={() => toast.add({ tone: 'success', title: 'Link copied', text: 'Cotton bag' })} />
        <Menu
          label="More actions"
          icon={<IconMore />}
          items={[
            { label: 'Follow the shop', onSelect: () => toast.add({ tone: 'success', title: 'You follow Sample shop' }) },
            { label: 'Hide this product', onSelect: () => toast.add({ tone: 'success', title: 'Product hidden', text: 'Cotton bag' }) },
          ]}
        />
      </header>
      <main className="flex flex-1 flex-col gap-4 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <ImageFrame alt="A cotton bag" ratio="square" src={photo} first />
        <div className="flex flex-col gap-1">
          <IdentityLine name="Sample shop" kind="organization" />
          <Heading level={1} variant="title-2">
            Cotton bag
          </Heading>
          <Text variant="title-2" numeric>
            {money.format(PRICE)}
          </Text>
        </div>
        <Options />
      </main>
    </div>
  )
}

function Options() {
  const toast = useToast()
  const [open, setOpen] = useState(true)
  // The content is higher than Half. At Full, the user sees all the options.
  const [snap, setSnap] = useState<BottomSheetSnap>('full')
  const [size, setSize] = useState('m')
  const [quantity, setQuantity] = useState(1)
  const [delivery, setDelivery] = useState('home')

  const { label, stock } = sizes.find((s) => s.value === size) ?? sizes[1]
  const { label: deliveryLabel, price, time } = deliveries.find((d) => d.value === delivery) ?? deliveries[0]
  const order = `${quantity} \u00d7 Cotton bag, ${label}`
  const finish = (result: string) => {
    setOpen(false)
    toast.add({ tone: 'success', title: result, text: order })
  }
  return (
    <BottomSheet
      title="Cotton bag"
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setSnap('full')
      }}
      snap={snap}
      onSnapChange={setSnap}
      trigger={
        <Button variant="primary" size="lg" block>
          Select the options
        </Button>
      }
      footer={
        <div className="flex flex-col gap-2.5">
          <Button variant="primary" size="lg" block onClick={() => finish('Order sent')}>
            Buy now {'\u00b7'} {money.format(PRICE * quantity)}
          </Button>
          <Button variant="outline" size="lg" block onClick={() => finish('Added to the cart')}>
            Add to cart
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4.5 pb-4.5">
        <div className="flex items-center gap-3">
          <div className="w-14 shrink-0">
            <ImageFrame alt="" ratio="square" radius="md" src={photo} />
          </div>
          <div className="flex flex-col">
            <Text numeric strong>
              {money.format(PRICE)}
            </Text>
            <Text variant="small" color={stock <= 5 ? 'warning' : 'success'} role="status">
              {stock <= 5 ? `Only ${stock} in stock` : 'In stock'}
            </Text>
          </div>
        </div>
        <OptionGroup
          label="Size"
          value={size}
          onValueChange={(next) => {
            if (next === null) return
            setSize(next)
            setQuantity((now) => Math.min(now, sizes.find((s) => s.value === next)?.stock ?? MOST))
          }}
          options={sizes.map((s) => ({ value: s.value, label: s.label, disabled: s.stock === 0, disabledReason: 'Not in stock' }))}
          help="Extra large is not in stock."
        />
        <Stepper label="Quantity" min={1} max={Math.min(MOST, stock)} value={quantity} onValueChange={setQuantity} />
        <BottomSheet
          title="Delivery"
          trigger={<ListRow variant="outline" start={<IconTruck />} title={deliveryLabel} text={`${cost(price)} \u00b7 ${time}`} />}
        >
          <RadioGroup label="Select a delivery method" variant="cards" value={delivery} onValueChange={(next) => next && setDelivery(next)} className="pb-4.5">
            {deliveries.map((d) => (
              <Radio key={d.value} value={d.value} label={d.label} description={d.time} detail={cost(d.price)} />
            ))}
          </RadioGroup>
        </BottomSheet>
      </div>
    </BottomSheet>
  )
}

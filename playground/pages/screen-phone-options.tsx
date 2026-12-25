// The options of a product in a bottom sheet, on top of the page of the product: the size, the quantity, and the
// delivery. From 768 px, the sheet is next to the page, and the page continues to operate. The prices are samples in
// euros. The screen has layout classes only: each look comes from a component of the package.
import { useState } from 'react'
import { BottomSheet } from '@monorithm/react/components/bottom-sheet'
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
import { copyLink } from '../copy-link'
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
  const [open, setOpen] = useState(true)
  const [choosing, setChoosing] = useState(false)
  const [follows, setFollows] = useState(false)
  const [saved, setSaved] = useState(false)
  const goBack = () => {
    // Each open sheet has its own entry in the history.
    const steps = 1 + Number(open) + Number(choosing)
    // In a new tab, there is no page before the product. Then the videos of the shop open.
    if ((window.navigation?.currentEntry?.index ?? steps) < steps) window.location.hash = 'screen-phone-comments'
    else window.history.go(-steps)
  }
  return (
    // From 768 px, the sheet is at the side, and the page is next to it.
    <div className="pe-[var(--bottom-sheet-side,0px)]">
      <div className="mx-auto flex min-h-dvh w-full max-w-(--mono-size-form-max-width) flex-col pt-[env(safe-area-inset-top)]">
        <header className="flex h-13 items-center px-1.5">
          <IconButton label="Back to the shop" icon={<IconBack />} onClick={goBack} />
          <span className="flex-1" />
          <IconButton label="Share" icon={<IconShare />} onClick={async () => toast.add(await copyLink())} />
          <Menu
            label="More actions"
            icon={<IconMore />}
            items={[
              {
                label: follows ? 'Stop following the shop' : 'Follow the shop',
                onSelect: () => {
                  setFollows(!follows)
                  toast.add({ tone: 'success', title: follows ? 'You do not follow Sample shop now' : 'You follow Sample shop' })
                },
              },
              {
                label: saved ? 'Remove from your list' : 'Add to your list',
                onSelect: () => {
                  setSaved(!saved)
                  toast.add({ tone: 'success', title: saved ? 'Removed from your list' : 'Added to your list', text: 'Cotton bag' })
                },
              },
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
          <Options
            open={open}
            onOpenChange={(next) => {
              setOpen(next)
              setChoosing(false)
            }}
            choosing={choosing}
            onChoosingChange={setChoosing}
          />
        </main>
      </div>
    </div>
  )
}

interface OptionsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** true while the user selects a delivery method, in a second sheet. */
  choosing: boolean
  onChoosingChange: (choosing: boolean) => void
}

function Options({ open, onOpenChange, choosing, onChoosingChange }: OptionsProps) {
  const toast = useToast()
  const [size, setSize] = useState('m')
  const [quantity, setQuantity] = useState(1)
  const [delivery, setDelivery] = useState('home')

  const { label, stock } = sizes.find((s) => s.value === size) ?? sizes[1]
  const { label: deliveryLabel, price, time } = deliveries.find((d) => d.value === delivery) ?? deliveries[0]
  const order = `${quantity} \u00d7 Cotton bag, ${label}`
  const finish = (result: string) => {
    onOpenChange(false)
    toast.add({ tone: 'success', title: result, text: order })
  }
  return (
    <BottomSheet
      title="Cotton bag"
      open={open}
      onOpenChange={onOpenChange}
      // The user must see all the options at the open. The sheet is as high as its content.
      defaultSnap="full"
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
          open={choosing}
          onOpenChange={onChoosingChange}
          trigger={<ListRow variant="outline" start={<IconTruck />} title={deliveryLabel} text={`${cost(price)} \u00b7 ${time}`} />}
        >
          <RadioGroup label="Select a delivery method" variant="cards" value={delivery} onValueChange={(next) => next && setDelivery(next)} className="pb-4.5">
            {deliveries.map((d) => (
              // The sample text is English in each direction of the page.
              <Radio key={d.value} value={d.value} label={d.label} description={<bdi>{d.time}</bdi>} detail={cost(d.price)} />
            ))}
          </RadioGroup>
        </BottomSheet>
      </div>
    </BottomSheet>
  )
}

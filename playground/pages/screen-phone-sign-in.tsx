// The sign-in of a phone shop: the phone number, then the code of the SMS. The number and the code are samples, and no
// message goes out. The screen has layout classes only: each look comes from a component of the package.
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Alert } from '@monorithm/react/components/alert'
import { Avatar } from '@monorithm/react/components/avatar'
import { Button } from '@monorithm/react/components/button'
import { CodeEntry } from '@monorithm/react/components/code-entry'
import { EmptyState } from '@monorithm/react/components/empty-state'
import { IconButton } from '@monorithm/react/components/icon-button'
import { formatPhone, PhoneField } from '@monorithm/react/components/phone-field'
import { Heading, Text, TextLink } from '@monorithm/react/components/text'
import { IconBack, IconBag, IconClose } from '@monorithm/react/icons'

export const title = 'Phone: sign-in'
export const group = 'Screens'

const CODE = '123456'
/** The time until the user can get a new code, in seconds. */
const WAIT = 30
/** The time of the simulated request, in ms. */
const REQUEST = 400

type Step = 'phone' | 'code' | 'product'

const request = () => new Promise<void>((resolve) => setTimeout(resolve, REQUEST))
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export default function PhoneSignInScreen() {
  const [step, setStep] = useState<Step>('phone')
  // The first step does not take the focus: the focus of an input opens the keyboard of the phone.
  const [moved, setMoved] = useState(false)
  const [phone, setPhone] = useState<string | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const go = (next: Step) => {
    setMoved(true)
    setStep(next)
  }

  if (step === 'product') {
    return (
      <Product
        account={signedIn && phone ? formatPhone(phone) : undefined}
        onSignIn={() => {
          setSignedIn(false)
          go('phone')
        }}
      />
    )
  }
  if (step === 'code') {
    return (
      <CodeStep
        phone={phone ?? ''}
        onBack={() => go('phone')}
        onSignedIn={() => {
          setSignedIn(true)
          go('product')
        }}
      />
    )
  }
  return <PhoneStep focus={moved} phone={phone} onPhoneChange={setPhone} onClose={() => go('product')} onSent={() => go('code')} />
}

/** The frame of a step: the bar, the content, and the actions at the bottom of the window. */
function Step({ start, children, actions, onSubmit }: { start: ReactNode; children: ReactNode; actions?: ReactNode; onSubmit?: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--mono-size-form-max-width) flex-col pt-[env(safe-area-inset-top)]">
      <header className="flex h-13 items-center justify-between px-1.5">
        {start}
        <TextLink href="#help" standalone color="secondary" className="px-2.5">
          Help
        </TextLink>
      </header>
      <main className="flex flex-1 flex-col">
        <form
          noValidate
          className="flex flex-1 flex-col"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            onSubmit?.()
          }}
        >
          {/* In a window of 320 px, the six boxes of the code need 304 px. */}
          <div className="flex flex-1 flex-col gap-6 px-5 pt-3 max-[343px]:px-2">{children}</div>
          {actions ? <div className="flex flex-col gap-3.5 px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] max-[343px]:px-2">{actions}</div> : null}
        </form>
      </main>
    </div>
  )
}

interface PhoneStepProps {
  focus: boolean
  phone: string | null
  onPhoneChange: (phone: string | null) => void
  onClose: () => void
  onSent: () => void
}

function PhoneStep({ focus, phone, onPhoneChange, onClose, onSent }: PhoneStepProps) {
  const input = useRef<HTMLInputElement>(null)
  const [sending, setSending] = useState(false)
  useEffect(() => {
    if (focus) input.current?.focus()
  }, [focus])
  const send = async () => {
    if (!phone || sending) return
    setSending(true)
    await request()
    onSent()
  }
  return (
    <Step
      start={<IconButton label="Close and go back to the product" icon={<IconClose />} onClick={onClose} />}
      onSubmit={() => void send()}
      actions={
        <>
          <Button type="submit" variant="primary" size="lg" block disabled={!phone} disabledReason="Enter your phone number first" loading={sending} loadingLabel="Sending the code">
            Send code
          </Button>
          <Text variant="small" color="muted" align="center">
            When you continue, you accept the <TextLink href="#terms">Terms</TextLink> and the <TextLink href="#privacy">Privacy policy</TextLink>.
          </Text>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <Avatar decorative kind="organization" size="md" name="Sample shop" />
        <Heading level={1}>Sign in or create an account</Heading>
        <Text color="secondary">Enter your phone number. We send you a code by SMS. You do not need a password.</Text>
      </div>
      <Alert title="Sign in to buy the cotton bag" text="After sign-in, you go back to the product." />
      <PhoneField
        ref={input}
        label="Phone number"
        help="Other users cannot see your number."
        defaultCountry="FR"
        value={phone}
        onValueChange={onPhoneChange}
      />
    </Step>
  )
}

function CodeStep({ phone, onBack, onSignedIn }: { phone: string; onBack: () => void; onSignedIn: () => void }) {
  const code = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const [seconds, setSeconds] = useState(WAIT)
  const [sent, setSent] = useState(1)
  // The user types the code now: the first box takes the focus, also after a new code. Then its button goes away.
  useEffect(() => code.current?.focus(), [sent])
  const running = seconds > 0
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => setSeconds((s) => s - 1), 1000)
    return () => clearInterval(timer)
  }, [running])

  const check = async (typed: string) => {
    await request()
    if (typed === CODE) {
      onSignedIn()
      return true
    }
    setError('The code is not correct. Type the code again, or get a new code.')
    return false
  }
  const again = () => {
    setValue('')
    setError(undefined)
    setSeconds(WAIT)
    setSent(sent + 1)
  }
  return (
    <Step
      start={<IconButton label="Back to the phone number" icon={<IconBack />} onClick={onBack} />}
    >
      <div className="flex flex-col gap-3.5">
        <Avatar decorative kind="organization" size="md" name="Sample shop" />
        <Heading level={1}>Enter the code</Heading>
        <Text color="secondary">
          The code is in the SMS to{' '}
          <Text inline strong color="default">
            <bdi dir="ltr">{formatPhone(phone)}</bdi>
          </Text>
          .
        </Text>
      </div>
      {/* The alert is a status: assistive technology reads its new title after a new code. */}
      <Alert title={sent > 1 ? 'You have a new code' : 'This is a sample'} text={`The code is ${CODE}. A different code shows the error.`} />
      <CodeEntry
        ref={code}
        label="One-time code"
        value={value}
        onValueChange={setValue}
        onComplete={check}
        error={error}
        timer={
          running ? (
            `Send a new code in ${clock(seconds)}`
          ) : (
            <Button variant="link" className="-ms-[3px]" onClick={again}>
              Send a new code
            </Button>
          )
        }
      />
    </Step>
  )
}

/** The page behind the sign-in. It shows where the sign-in comes from and where it goes. */
function Product({ account, onSignIn }: { account: string | undefined; onSignIn: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => root.current?.querySelector('button')?.focus(), [])
  return (
    <main className="flex min-h-dvh flex-col justify-center px-5">
      <EmptyState
        ref={root}
        headingLevel={1}
        icon={<IconBag />}
        title="Cotton bag"
        text={account ? `You are signed in with ${account}.` : 'Sign in to buy this product.'}
        action={{ label: account ? 'Sign in again' : 'Sign in', onClick: onSignIn }}
      />
    </main>
  )
}

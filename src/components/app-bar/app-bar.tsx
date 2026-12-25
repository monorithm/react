// The App bar of the language (contract: ir/contracts/app-bar.json): the header of the web shell, and the three bars of the
// phone layout. The buttons in the bar bring their behavior and their moment press (app-bar/moment). The switcher of the
// account is in app-bar.switcher.tsx.
import type { HTMLAttributes, MouseEvent, ReactNode, Ref } from 'react'
import { IconButton } from '../icon-button'
import { IconBack } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import { bar, barLines, brand as brandClass, content, end, phoneEnd, rows, separator, start, switcherSlot, titles, titleText, type AppBarVariant } from './app-bar.variants'

/** The other attributes, for example data-testid, go to the root. */
interface CommonProps extends Omit<HTMLAttributes<HTMLElement>, 'children' | 'title'> {
  /** The actions at the end side. In the header: search, then the account (app-bar/end). */
  end?: ReactNode
  className?: string
  ref?: Ref<HTMLElement>
}

/** The header of the web shell: 56 px (app-bar/header). */
export interface AppBarHeaderProps extends CommonProps {
  variant?: 'header'
  /** The control of the sidebar. A line separates it from the mark and the breadcrumb. */
  start?: ReactNode
  /**
   * The mark of the product, with its name. A text stays on one line and ends with an ellipsis (app-bar/long-title). In an
   * element, give the name one line, for example `<Text inline strong lines={1}>`.
   */
  brand?: ReactNode
  /** The breadcrumb. */
  children?: ReactNode
}

interface PhoneProps extends CommonProps {
  /** The name of the screen. It is the main heading (app-bar/role). */
  title: string
  /** The level of the title. The default is 1. */
  headingLevel?: 1 | 2
}

/** The bar of a primary screen in the phone layout (app-bar/primary). */
export interface AppBarPrimaryProps extends PhoneProps {
  variant: 'primary'
}

/** The bar of the first screen of an account in the phone layout. Put the main heading in the content (app-bar/switcher). */
export interface AppBarAccountProps extends CommonProps {
  variant: 'account'
  /** An AppBarSwitcher, or an overlay with an AppBarSwitcher as its trigger. */
  switcher: ReactNode
}

/** The bar of a detail screen in the phone layout (app-bar/detail). */
export interface AppBarDetailProps extends PhoneProps {
  variant: 'detail'
  /** The name of Back: it tells where Back goes, for example "Back to Orders" (app-bar/back). */
  backLabel: string
  /** Called at the press on Back. */
  onBack: (event: MouseEvent<HTMLButtonElement>) => void
}

export type AppBarProps = AppBarHeaderProps | AppBarPrimaryProps | AppBarAccountProps | AppBarDetailProps

/** The props of all the variants. A prop of a different variant has no value. */
type AllProps = CommonProps & { variant?: AppBarVariant } & Omit<AppBarHeaderProps, keyof CommonProps | 'variant'> &
  Partial<Omit<AppBarAccountProps & AppBarDetailProps, keyof CommonProps | 'variant'>>

export function AppBar(props: AppBarProps) {
  const { variant = 'header', start, brand, children, switcher, title, headingLevel, backLabel, onBack, end, className, ref, ...native } = props as AllProps
  return (
    // app-bar/role: a header element is the banner when it is not in an article, a main, or a section.
    <header {...native} ref={ref} data-mono="app-bar" data-variant={variant} className={cx(bar, barLines[variant], className)}>
      <div data-part="row" className={rows[variant]}>
        {props.variant === 'primary' || props.variant === 'detail' ? (
          <PhoneRow {...props} />
        ) : variant === 'account' ? (
          <>
            <div className={switcherSlot}>{switcher}</div>
            <div data-part="end" className={phoneEnd}>
              {end}
            </div>
          </>
        ) : (
          <HeaderRow {...{ start, brand, children, end }} />
        )}
      </div>
    </header>
  )
}

function HeaderRow({ start: startSlot, brand, children, end: endSlot }: AppBarHeaderProps) {
  return (
    <>
      {startSlot ? (
        <div data-part="start" className={start}>
          {startSlot}
          <span aria-hidden="true" data-part="separator" className={separator} />
        </div>
      ) : null}
      {brand ? (
        <div data-part="brand" className={brandClass}>
          {typeof brand === 'string' ? <bdi className={titleText}>{brand}</bdi> : brand}
        </div>
      ) : null}
      <div data-part="content" className={content}>
        {children}
      </div>
      {endSlot ? (
        <div data-part="end" className={end}>
          {endSlot}
        </div>
      ) : null}
    </>
  )
}

function PhoneRow(props: AppBarPrimaryProps | AppBarDetailProps) {
  const Heading = `h${props.headingLevel ?? 1}` as const
  const actions = (
    <div data-part="end" className={phoneEnd}>
      {props.end}
    </div>
  )
  return (
    <>
      {props.variant === 'detail' ? (
        <div data-part="back">
          {/* app-bar/back: the icon back mirrors in a right-to-left layout. */}
          <IconButton label={props.backLabel} icon={<IconBack />} onClick={props.onBack} />
        </div>
      ) : null}
      <Heading data-part="title" className={titles[props.variant]}>
        {/* app-bar/direction: bdi keeps the direction of the script. Thus the ellipsis is at the end of the title. */}
        <bdi className={titleText}>{props.title}</bdi>
      </Heading>
      {actions}
    </>
  )
}

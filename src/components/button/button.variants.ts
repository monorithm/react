// The look that the Button and the Icon button share (contracts: ir/contracts/button.json, ir/contracts/icon-button.json).
// Each variant sets local custom properties: the fill, the border, and the label color at rest, at hover, and pressed.
// The base classes read them, with a fallback for each property that a variant does not set. Thus one set of state
// classes serves each variant, two classes never set the same property, and Tailwind sees each class as a literal.
import { OWN_HEIGHT } from '@monorithm/react/lib/row'

export type Size = 'sm' | 'md' | 'lg'

/** The fill, the border, and the label color of each variant (button/variant, icon-button variants). */
export const buttonVariants = {
  primary:
    'font-mono-strong [--btn-fill:var(--mono-color-role-primary)] [--btn-fill-hover:var(--mono-color-role-primary-hover)] [--btn-label:var(--mono-color-role-primary-fg)]',
  secondary:
    '[--btn-fill:var(--mono-color-role-selected)] [--btn-fill-hover:var(--mono-color-role-pressed)] [--btn-fill-pressed:var(--mono-color-role-pressed)] [--btn-border:var(--mono-color-role-line)] [--btn-border-hover:var(--mono-color-role-line-strong)]',
  outline:
    '[--btn-fill-hover:var(--mono-color-role-selected)] [--btn-fill-pressed:var(--mono-color-role-pressed)] [--btn-border:var(--mono-color-role-line)] [--btn-border-hover:var(--mono-color-role-line-strong)]',
  ghost: '[--btn-fill-hover:var(--mono-color-role-selected)] [--btn-fill-pressed:var(--mono-color-role-pressed)]',
  destructive:
    'font-mono-strong [--btn-fill:var(--mono-color-role-danger-soft)] [--btn-fill-hover:var(--mono-color-role-danger-soft-strong)] [--btn-label:var(--mono-color-role-danger-text)]',
  // The link: no fill, the accent text, and an underline at hover. It has no --btn-press, thus no scale. Its opacity goes
  // to 0.8 when pressed. With this opacity, the accent text has a low contrast, and the strong text color has not.
  link: [
    '[--btn-label:var(--mono-color-role-accent-text)] hover:underline underline-offset-3',
    'not-data-[disabled]:active:opacity-(--mono-opacity-link-pressed) not-data-[disabled]:active:[--btn-label:var(--mono-color-role-fg-strong)]',
  ].join(' '),
  // The round icon button: the raised fill and the second text color (icon-button/round).
  round:
    '[--btn-fill:var(--mono-color-role-raised)] [--btn-fill-hover:var(--mono-color-role-selected)] [--btn-fill-pressed:var(--mono-color-role-pressed)] [--btn-label:var(--mono-color-role-fg-2)]',
} as const

/**
 * At hover and pressed, the label of a destructive button has the strong text color: on the stronger fill, the danger text has a low
 * contrast. An icon needs less contrast, thus the icon button keeps the danger color (icon-button/destructive).
 */
export const destructiveLabel =
  'not-data-[disabled]:hover:[--btn-label:var(--mono-color-role-fg-strong)] not-data-[disabled]:active:[--btn-label:var(--mono-color-role-fg-strong)]'

/** The height of each size, from the density (button/size, icon-button/square). It grows with the text (button/wrap). */
export const buttonHeights: Record<Size, string> = {
  sm: `${OWN_HEIGHT} min-h-(--mono-size-control-sm)`,
  md: `${OWN_HEIGHT} min-h-(--mono-size-control-md)`,
  lg: `${OWN_HEIGHT} min-h-(--mono-size-control-lg)`,
}

/** The state classes of the two buttons. Each var() has a fallback: a variant sets only the properties that it changes. */
export const buttonBase = [
  // The component adds the display: inline-flex, or flex for a block button.
  'relative shrink-0 select-none items-center justify-center outline-none',
  // button/loading: a loading button keeps its look. It has the attribute of a disabled button, because a press does nothing.
  'cursor-pointer data-[disabled]:not-data-[loading]:cursor-not-allowed data-[loading]:cursor-default',
  // The component sets --btn-border-width from the geometry of its contract.
  'border-(length:--btn-border-width) border-[color:var(--btn-border,transparent)] bg-[color:var(--btn-fill,transparent)]',
  'text-[color:var(--btn-label,var(--mono-color-role-fg))]',
  // button/hover: Tailwind puts hover: in @media (hover: hover). Thus a phone shows only the pressed state.
  'not-data-[disabled]:hover:border-[color:var(--btn-border-hover,var(--btn-border,transparent))]',
  'not-data-[disabled]:hover:bg-[color:var(--btn-fill-hover,var(--btn-fill,transparent))]',
  // button/press: the pressed fill and the press scale at pointer down. The component sets --btn-press.
  'not-data-[disabled]:active:bg-[color:var(--btn-fill-pressed,var(--btn-fill-hover,var(--btn-fill,transparent)))]',
  'not-data-[disabled]:active:scale-[var(--btn-press,1)]',
  // button/motion: reduced motion (the system option, or data-motion="reduced" on an ancestor) has no scale.
  'motion-reduce:[--btn-press:1] [[data-motion=reduced]_&]:[--btn-press:1]',
  // The color changes in dur-fast, the scale in dur-press.
  '[transition-property:background-color,border-color,color,opacity,scale] ease-(--mono-easing-standard)',
  '[transition-duration:var(--mono-duration-fast),var(--mono-duration-fast),var(--mono-duration-fast),var(--mono-duration-fast),var(--mono-duration-press)]',
  // button/focus: the focus ring of the language, for keyboard focus only.
  'focus-visible:outline-solid focus-visible:outline-(length:--mono-focus-ring-width) focus-visible:outline-mono-ring',
  'focus-visible:outline-offset-(--mono-focus-ring-offset)',
  // button/disabled
  'data-[disabled]:not-data-[loading]:opacity-(--mono-opacity-disabled)',
  // button/target: the target is the minimum target of the density or more, on each axis, at the center of the button.
  "after:absolute after:top-1/2 after:left-1/2 after:size-full after:-translate-1/2 after:content-['']",
  'after:min-h-(--mono-size-target-min) after:min-w-(--mono-size-target-min)',
].join(' ')

/**
 * The horizontal padding of each size (the geometry of the contract). The space above and below a label with more than one line
 * does not change the height of a button with one line.
 */
export const buttonPaddings: Record<Size, string> = {
  sm: 'px-(--mono-button-sm-padding) py-0.5',
  md: 'px-(--mono-button-md-padding) py-0.5',
  lg: 'px-(--mono-button-lg-padding) py-1',
}

/** One layer of the content: the icons and the label, or the spinner and the activity. */
export const buttonLayer = 'col-start-1 row-start-1 inline-flex min-w-0 items-center justify-center gap-(--mono-button-icon-gap)'
/** button/wrap: the button is not wider than its container, and a long label goes to a second line. */
export const buttonLabel = 'min-w-0 wrap-break-word text-center'
/** The box of an icon: the icon size of the density (button/icon). */
export const buttonIcon = 'inline-flex size-(--mono-size-icon) shrink-0 items-center justify-center [&>svg]:size-full'

// The icons of one control that has more than one state, for example Play and Pause. The icons are in one place, and one of
// them shows. At a change, the old icon fades out and the new icon fades in with a scale (icon-button/motion). The control
// gives the size and the name: assistive technology does not read an icon.
import type { ReactNode } from 'react'
import { cx } from './cx'

/** The scale at rest is 1. An icon that does not show has the scale of the change, 0 for the filled save icon, or 1 with reduced motion. */
const layer = [
  'col-start-1 row-start-1 inline-flex size-full items-center justify-center [&>svg]:size-full',
  'opacity-[var(--icon-shows,0)] data-[current]:[--icon-shows:1]',
  'scale-[var(--icon-scale,var(--icon-still,var(--icon-from,var(--mono-scale-icon-in))))] data-[current]:[--icon-scale:1]',
  'motion-reduce:[--icon-still:1] [[data-motion=reduced]_&]:[--icon-still:1]',
  '[transition-property:opacity,scale]',
  '[transition-duration:var(--icon-fade,var(--mono-duration-fast)),var(--icon-grow,var(--mono-duration-fast))]',
  '[transition-timing-function:var(--icon-fade-ease,var(--mono-easing-standard)),var(--icon-grow-ease,var(--mono-easing-standard))]',
  'motion-reduce:[--icon-fade:var(--mono-duration-press)] [[data-motion=reduced]_&]:[--icon-fade:var(--mono-duration-press)]',
].join(' ')

/**
 * Only the save icon has a bounce (icon-button/motion). The filled icon grows from 0 above the outline, which stays, and it goes
 * out faster.
 */
const save = [
  'has-[[data-icon=save-filled]]:[--icon-from:0]',
  'has-[[data-icon=save-filled]]:[--icon-fade:var(--mono-duration-press)] has-[[data-icon=save-filled]]:[--icon-fade-ease:var(--mono-easing-in)]',
  'has-[[data-icon=save-filled]]:[--icon-grow:var(--save-time,var(--mono-duration-press))] data-[current]:[--save-time:var(--mono-spring-pop-duration)]',
  'has-[[data-icon=save-filled]]:[--icon-grow-ease:var(--save-ease,var(--mono-easing-in))] data-[current]:[--save-ease:var(--mono-spring-pop)]',
  'group-has-[[data-icon=save-filled]]/icons:first:[--icon-shows:1] group-has-[[data-icon=save-filled]]/icons:first:[--icon-scale:1]',
].join(' ')

export interface IconChangeProps<Name extends string> {
  /** Each icon of the control. */
  icons: Record<Name, ReactNode>
  /** The icon that shows. */
  shown: Name
  /** The size of the icons. With no value, they fill the box of their parent. */
  className?: string
}

export function IconChange<Name extends string>({ icons, shown, className = 'size-full' }: IconChangeProps<Name>) {
  return (
    <span data-part="icons" className={cx('group/icons grid place-items-center', className)}>
      {(Object.keys(icons) as Name[]).map((name) => (
        <span key={name} data-current={name === shown ? '' : undefined} className={cx(layer, save)}>
          {icons[name]}
        </span>
      ))}
    </span>
  )
}

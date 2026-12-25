// The Accordion of the language (contract: accordion). Base UI gives the behavior and the accessibility: a button in a
// heading for each section, its state, the keys, and the region of an open section. The tokens and the geometry of the
// contract give the look (accordion.variants.ts, components.css).
import { Accordion as Base } from '@base-ui/react/accordion'
import { type HTMLAttributes, type ReactNode, type Ref, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { useKeptFocus } from '@monorithm/react/hooks/use-kept-focus'
import { useMoment } from '@monorithm/react/hooks/use-moment'
import { IconChevron } from '@monorithm/react/icons'
import { cx } from '@monorithm/react/lib/cx'
import {
  accordionChevron,
  accordionContainer,
  accordionContent,
  accordionHeader,
  accordionHeaderFirst,
  accordionHeaderLast,
  accordionPanel,
  accordionSection,
  accordionSummary,
  accordionText,
  accordionTitle,
} from './accordion.variants'
import { keepInView } from './accordion.view'

/** The heading level of the headers. The screen sets it: the level after the heading above the accordion. */
export type AccordionHeadingLevel = 2 | 3 | 4 | 5 | 6

/** One section of the accordion. */
export interface AccordionItem {
  value: string
  /** The title of the header, for example "Delivery". The name of the header starts with it (accordion/role). */
  title: string
  /** One line below the title that tells what is in the section, for example "Two to four days" (accordion/header). */
  summary?: string
  /**
   * The content of the section. It shows only when the section is open. Never put an amount, a total, a warning, or a
   * necessary action in it: show them outside the accordion (accordion/no-necessary-content).
   */
  panel: ReactNode
}

export interface AccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue'> {
  /** The sections, from the top. */
  items: readonly AccordionItem[]
  /** More than one section can be open. The default is one at a time (accordion/one-or-more). */
  multiple?: boolean
  /** The values of the open sections. With one at a time, only the first value opens its section. */
  value?: readonly string[]
  /** The values of the sections that are open at the start. The default is none. */
  defaultValue?: readonly string[]
  /** Called when a section opens or closes, with the values of the open sections. The moment comes first. */
  onValueChange?: (value: string[]) => void
  /** The heading level of the headers (accordion/heading-level). The default is 3. */
  headingLevel?: AccordionHeadingLevel
  ref?: Ref<HTMLDivElement>
}

const NONE: readonly string[] = []

/** The own part of a section. An accordion in the content of the section has the same parts, but they come later. */
const partOf = (section: Element | undefined, part: 'header' | 'content') => section?.querySelector<HTMLElement>(`[data-part="${part}"]`)

export function Accordion({ items, multiple = false, value, defaultValue = NONE, onValueChange, headingLevel = 3, className, ref, ...native }: AccordionProps) {
  const emit = useMoment('accordion')
  const root = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => root.current as HTMLDivElement, [])
  const [inner, setInner] = useState(defaultValue)
  const current = value ?? inner
  // accordion/one-or-more: one at a time never shows two open sections, also when the app gives two values.
  const open = useMemo(() => (multiple ? [...current] : current.slice(0, 1)), [multiple, current])
  const Heading = `h${headingLevel}` as const

  // accordion/focus-stays: the header of the section that closes gets the focus. If the section goes away, the header of
  // the section in its place gets it.
  const focused = useRef(0)
  useKeptFocus(root, (lost) => {
    const sections = [...(root.current?.children ?? [])]
    return partOf(sections.find((section) => section.contains(lost)) ?? sections[focused.current] ?? sections.at(-1), 'header')
  })

  /** accordion/in-view: only a section above the header moves it. */
  const show = (index: number) => {
    const sections = [...(root.current?.children ?? [])]
    const header = partOf(sections[index], 'header')
    if (!header || !items.slice(0, index).some((item) => open.includes(item.value))) return
    keepInView(header, sections.flatMap((section) => partOf(section, 'content') ?? []))
  }

  return (
    <Base.Root
      {...native}
      ref={root}
      data-mono="accordion"
      value={open}
      multiple={multiple}
      // accordion/closed and accordion/find: the content of a closed section stays in the page, but it is hidden. The
      // search of the browser and a link to a part of the content open the section.
      hiddenUntilFound
      onValueChange={(next: string[]) => {
        setInner(next)
        onValueChange?.(next)
      }}
      className={cx(accordionContainer, className)}
    >
      {items.map((item, i) => (
        <Base.Item
          key={item.value}
          value={item.value}
          data-part="section"
          // accordion/moment: Base UI calls this only for the section of the press. Thus a section that closes because a
          // different section opens emits no moment.
          onOpenChange={(next, { reason }) => {
            emit(next ? 'open' : 'close')
            // The search of the browser also opens a section. Then the browser moves the page to the text.
            if (next && reason === 'trigger-press') show(i)
          }}
          onFocus={() => {
            focused.current = i
          }}
          className={accordionSection}
        >
          <Base.Header render={<Heading />}>
            <Base.Trigger data-part="header" className={cx(accordionHeader, i === 0 && accordionHeaderFirst, i === items.length - 1 && accordionHeaderLast)}>
              <span className={accordionText}>
                {/* accordion/direction: a text that starts with a number keeps its order, also in a different direction. */}
                <span data-part="title" className={accordionTitle}>
                  <bdi>{item.title}</bdi>
                </span>
                {item.summary ? (
                  <>
                    {/* The space divides the title and the summary for assistive technology. */}{' '}
                    <span data-part="summary" className={accordionSummary}>
                      <bdi>{item.summary}</bdi>
                    </span>
                  </>
                ) : null}
              </span>
              <IconChevron data-part="chevron" className={accordionChevron} />
            </Base.Trigger>
          </Base.Header>
          <Base.Panel
            data-part="content"
            className={accordionPanel}
            // accordion/closed: the content is out of the accessibility tree from the start of the close. While its height
            // changes, it is also inert: Tab does not go into it. A hidden panel is not inert, or the search of the
            // browser does not find its text.
            render={(props, state) => <div {...props} aria-hidden={state.open ? undefined : true} inert={!state.open && !state.hidden} />}
          >
            <div className={accordionContent}>{item.panel}</div>
          </Base.Panel>
        </Base.Item>
      ))}
    </Base.Root>
  )
}

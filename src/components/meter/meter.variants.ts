// The look of the meter (contract: ir/contracts/meter.json). The fill is the fill of the progress bar
// (../progress/progress.variants). Each size comes from the tokens and from --mono-meter-* (components.css).
import { EDGE } from '@monorithm/react/lib/forced-colors'

/**
 * The root: the full width of its container, also in a flex row and in a column that centers its items. The bar has no content,
 * thus without this width it does not show there (meter/width). The class is the weakest one: a width of the app wins.
 */
export const meterBox = '[:where(&)]:w-full'

/** The texts above the track (meter/label). */
export const meterRoot = 'flex w-full flex-col gap-(--mono-meter-label-gap)'

/**
 * The label and the value on one line, in the small text size of the density (meter/label, meter/density). With no space for
 * the two, the value goes to the next line, at the start side.
 */
export const meterTexts = 'flex w-full flex-wrap items-baseline justify-between gap-x-(--mono-meter-value-gap) text-mono-small'
export const meterLabel = 'min-w-0 wrap-anywhere text-mono-fg'
export const meterValue = 'min-w-0 wrap-anywhere text-mono-fg-muted tabular-nums'

/**
 * The track: 6 px high in the two densities, with the full radius and the selected color (meter/bar, meter/forced-colors). A
 * browser usually prints no fills, thus the track and its fill ask for them (meter/print).
 */
export const meterTrack = `h-(--mono-meter-track-height) overflow-hidden rounded-mono-full bg-mono-selected [print-color-adjust:exact] ${EDGE}`

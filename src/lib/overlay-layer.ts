// The layer of an overlay in a portal. The modal surfaces (a dialog, a bottom sheet, the full-screen search of a combobox)
// are above the popovers of the page. Thus an overlay that opens from inside one of them uses the layer of that surface, or
// it opens behind it. The portal of the overlay comes later in the document, thus the same layer is sufficient.

/** The class of the layer. Tailwind reads the source, thus each class is one complete string. */
export type OverlayLayer = 'z-(--mono-layer-popover)' | 'z-(--mono-layer-dialog)'

const POPOVER: OverlayLayer = 'z-(--mono-layer-popover)'
const DIALOG: OverlayLayer = 'z-(--mono-layer-dialog)'

// Each modal surface has the class of its layer on its outer element. An overlay that got this class from overlayLayer has
// it too. Thus the rule also applies to a list in a popover in a sheet, and to a new modal surface.
const SURFACE = `[class~="${DIALOG}"]`

/**
 * The class of the layer for the positioner of an overlay. Read it when the overlay opens, together with the axes of the
 * trigger. Remove the class z-(--mono-layer-popover) from the variants of the positioner: two classes must not set one
 * property.
 */
export const overlayLayer = (trigger: Element | null): OverlayLayer => (trigger?.closest(SURFACE) ? DIALOG : POPOVER)

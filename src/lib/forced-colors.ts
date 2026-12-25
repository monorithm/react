// The forced colors of Windows (forced-colors: active). The browser removes each shadow, and it gives each fill the color of the page.
// An outline in a system color then shows an edge or a state. It changes no size, and it does not show with other colors.

/** The edge of a surface that has only a shadow, for example a menu, a dialog, or a sheet. */
export const EDGE = 'forced-colors:outline-solid forced-colors:outline-1 forced-colors:outline-[CanvasText]'
/** The edge of a placeholder that has only a fill, for example a skeleton. The gray of the system tells that it is not the content. */
export const PLACEHOLDER_EDGE =
  'forced-colors:outline-solid forced-colors:outline-1 forced-colors:-outline-offset-1 forced-colors:outline-[GrayText]'
/** The active row of a list. Base UI gives data-highlighted to it, with a key and with the mouse. */
export const ACTIVE_ROW =
  'forced-colors:data-[highlighted]:outline-solid forced-colors:data-[highlighted]:outline-2 forced-colors:data-[highlighted]:-outline-offset-2 forced-colors:data-[highlighted]:outline-[Highlight]'
/** The edge of a control that has only a fill. The focus ring takes its place. */
export const CONTROL_EDGE =
  'forced-colors:not-focus-visible:outline-solid forced-colors:not-focus-visible:outline-1 forced-colors:not-focus-visible:-outline-offset-1 forced-colors:not-focus-visible:outline-[ButtonText]'

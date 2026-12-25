// The surface that hides the rest of the page from a screen reader. A live region that is not in it does not speak.

/**
 * The open modal surface on top of the page, for example a dialog, or the element that fills the screen. The result is null when
 * the page has none, and undefined while the top surface closes: then wait, because it hides the page until its motion ends.
 *
 * Base UI keeps each element with aria-live in the accessibility tree while its dialog is open. But Safari ignores all that is
 * out of an element with aria-modal="true", also a live region that the element owns with aria-owns.
 */
export function topSurface(): Element | null | undefined {
  const full = document.fullscreenElement ?? null
  const last = [...(full ?? document).querySelectorAll('[aria-modal="true"], dialog[open]')].findLast((surface) => surface.checkVisibility?.() ?? true)
  if (!last) return full
  return last.matches('[data-closed], [data-state="closed"]') || last.closest('[inert]') ? undefined : last
}

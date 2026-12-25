// The sample media of the playground. The code makes each file, thus the repository has no media file.

/** A picture from code: a sky, a sun, and two hills. The hue changes the colors. */
export function picture(hue: number, width = 800, height = 1000): string {
  const w = width
  const h = height
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 55% 42%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 65% 74%)"/></linearGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#s)"/>` +
    `<circle cx="${w * 0.68}" cy="${h * 0.32}" r="${Math.min(w, h) * 0.11}" fill="hsl(${(hue + 50) % 360} 90% 88%)"/>` +
    `<path d="M0 ${h * 0.66}Q${w * 0.28} ${h * 0.46} ${w * 0.58} ${h * 0.68}T${w} ${h * 0.6}V${h}H0z" fill="hsl(${hue} 38% 32%)"/>` +
    `<path d="M0 ${h * 0.82}Q${w * 0.42} ${h * 0.64} ${w} ${h * 0.86}V${h}H0z" fill="hsl(${hue} 42% 20%)"/>` +
    '</svg>'
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** An address that no server has, for the failed state. */
export const MISSING = 'data:image/png;base64,AAAA'

const BEZEL = 20
const PULL = 22
let count = 0

/** Red and green hold how far each pixel looks inward. Flat in the middle, steep at the rim, like a thick glass edge. */
function map(w: number, h: number, r: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(w, h)
  for (let y = 0, at = 0; y < h; y++) {
    for (let x = 0; x < w; x++, at += 4) {
      const px = x + 0.5 - w / 2
      const py = y + 0.5 - h / 2
      const qx = Math.abs(px) - (w / 2 - r)
      const qy = Math.abs(py) - (h / 2 - r)
      const cx = Math.max(qx, 0)
      const cy = Math.max(qy, 0)
      const corner = Math.hypot(cx, cy)
      const depth = r - corner - Math.min(Math.max(qx, qy), 0)
      const bend = Math.max(0, 1 - depth / BEZEL) ** 2 / 2
      const nx = corner ? cx / corner : qx > qy ? 1 : 0
      const ny = corner ? cy / corner : qx > qy ? 0 : 1
      image.data[at] = 255 * (0.5 - Math.sign(px) * nx * bend)
      image.data[at + 1] = 255 * (0.5 - Math.sign(py) * ny * bend)
      image.data[at + 2] = 128
      image.data[at + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL()
}

// The bottom bar is rebuilt on every step at the same size, so its map is worth keeping.
const drawn = new Map<string, string>()
function cachedMap(w: number, h: number, r: number) {
  const key = `${w} ${h} ${r}`
  const url = drawn.get(key) ?? map(w, h, r)
  if (drawn.size > 7) drawn.clear()
  drawn.set(key, url)
  return url
}

/**
 * Ref for a glass bar. Bends whatever passes behind its edge.
 * Only Chromium can run an SVG filter on a backdrop. Everywhere else the bar keeps its plain blur.
 */
export function lens(el: HTMLElement | null) {
  if (!el || !('userAgentData' in navigator)) return
  const id = `lens-${count++}`
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.cssText = 'position:absolute;width:0;height:0'
  document.body.append(svg)

  const observer = new ResizeObserver(() => {
    const w = el.offsetWidth
    const h = el.offsetHeight
    if (!w || !h) return
    const box = `x="0" y="0" width="${w}" height="${h}"`
    svg.innerHTML = `<filter id="${id}" ${box} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${cachedMap(w, h, Math.min(parseFloat(getComputedStyle(el).borderRadius), h / 2))}" ${box} preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${PULL * 2}" xChannelSelector="R" yChannelSelector="G"/></filter>`
    el.style.setProperty('--lens', `url(#${id})`)
  })
  observer.observe(el)
  return () => {
    observer.disconnect()
    svg.remove()
  }
}

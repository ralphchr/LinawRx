import { flushSync } from 'react-dom'

/** Animates rows to their new places where the browser supports it. */
export function moveSmoothly(update: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return update()
  document.startViewTransition(() => flushSync(update))
}

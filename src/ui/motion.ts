import { flushSync } from 'react-dom'

export type Side = 'forward' | 'back'

const root = document.documentElement
let current: ViewTransition | undefined

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Shows another screen, which Enter brings in from the side it belongs to.
 * Not a view transition: taking the snapshot holds the first frame for over 100 ms on a slow phone.
 */
export function goTo(update: () => void, side: Side) {
  root.dataset.side = side
  update()
}

/** Changes things on the same screen and lets them travel to their new places. Resolves once the change shows. */
export function moveSmoothly(update: () => void): Promise<void> {
  if (!document.startViewTransition || reducedMotion()) {
    update()
    return Promise.resolve()
  }
  root.dataset.moving = ''
  const moving = document.startViewTransition(() => flushSync(update))
  current = moving
  const done = () => {
    if (current === moving) delete root.dataset.moving
  }
  moving.ready.catch(() => {}) // Cut short by a newer one. The update still runs.
  moving.finished.then(done, done)
  return moving.updateCallbackDone
}

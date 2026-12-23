import { flushSync } from 'react-dom'

export type Move = 'still' | 'forward' | 'back'

const root = document.documentElement
let current: ViewTransition | undefined
let late = 0 // Times in a row this device was slow to start moving.

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Turns a state change into one connected movement: things that stay slide to their new place,
 * and a new screen arrives from the side it belongs to. A device that is slow to start gets a plain fade instead.
 * Resolves once the change is on screen.
 */
export function moveSmoothly(update: () => void, move: Move = 'still'): Promise<void> {
  if (!document.startViewTransition || reducedMotion() || late > 1) {
    update()
    return Promise.resolve()
  }
  root.dataset.move = move
  root.style.setProperty('--from-y', `${-scrollY}px`)
  const asked = performance.now()
  const moving = document.startViewTransition(() => flushSync(update))
  current = moving
  const done = () => {
    if (current === moving) delete root.dataset.move
  }
  moving.ready.then(
    () => {
      late = performance.now() - asked > 250 ? late + 1 : 0
    },
    () => {}, // Cut short by a newer one. The update still runs.
  )
  moving.finished.then(done, done)
  return moving.updateCallbackDone
}

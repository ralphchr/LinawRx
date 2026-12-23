import { useState, type ReactNode } from 'react'

/** Brings its children in, from the side goTo asked for. Stays out of the way of moveSmoothly. */
export function Enter({ className, children }: { className: string; children: ReactNode }) {
  const [how] = useState(() => {
    const { moving, side = '' } = document.documentElement.dataset
    return moving === undefined ? `enter ${side}` : ''
  })
  return <div className={`${className} ${how}`}>{children}</div>
}

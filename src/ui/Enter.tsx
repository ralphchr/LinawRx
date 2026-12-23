import { useState, type ReactNode } from 'react'

/** Lets its children rise in, unless a connected movement is already bringing them. */
export function Enter({ className, children }: { className: string; children: ReactNode }) {
  const [rise] = useState(() => !document.documentElement.dataset.move)
  return <div className={rise ? `${className} enter` : className}>{children}</div>
}

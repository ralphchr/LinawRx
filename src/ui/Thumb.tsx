import { useLayoutEffect, useRef } from 'react'
import { reducedMotion } from './motion'

/** The sliding droplet in a segmented control. It stretches while it travels. */
export function Thumb({ n, i }: { n: number; i: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const from = useRef(i)
  useLayoutEffect(() => {
    if (from.current !== i && !reducedMotion()) el.current?.animate({ scale: ['1', '1.12 0.88', '1'] }, { duration: 320, easing: 'ease-out' })
    from.current = i
  }, [i])
  return <span ref={el} className="thumb" style={{ '--n': n, '--i': i }} />
}

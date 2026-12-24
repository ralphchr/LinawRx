import { useEffect, useRef, useState } from 'react'
import { useCopy } from '../copy'
import type { BodyPart } from '../types'
import { moveSmoothly } from '../ui/motion'
import { FlatBody } from './FlatBody'
import type { BodyScene } from './scene'

/** A small figure beside what the medicine helps. Opening 3D gives it the full width. */
export function BodyView({ part, label, helps }: { part: BodyPart | null; label: string; helps: string }) {
  const T = useCopy()
  const [mode, setMode] = useState<'flat' | 'loading' | '3d' | 'failed'>('flat')
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<BodyScene | null>(null)
  const latest = useRef(part)
  latest.current = part

  useEffect(() => scene.current?.highlight(part), [part])

  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      scene.current?.dispose()
      scene.current = null
    }
  }, [])

  async function open() {
    setMode('loading')
    try {
      const { mountBodyScene } = await import('./scene')
      const mounted = await mountBodyScene(box.current!)
      if (!alive.current) return mounted.dispose()
      scene.current = mounted
      mounted.highlight(latest.current)
      void moveSmoothly(() => setMode('3d'))
    } catch {
      if (alive.current) setMode('failed')
    }
  }

  return (
    <div className={mode === '3d' ? 'look open' : 'look'}>
      <div className="body">
        {mode !== '3d' && <FlatBody part={part} label={label} />}
        <div className="three" ref={box} style={{ visibility: mode === '3d' ? 'visible' : 'hidden' }} role={mode === '3d' ? 'img' : undefined} aria-label={mode === '3d' ? label : undefined} />
      </div>
      <div className="about">
        <p role="status">{helps}</p>
        {mode === 'failed' && <p className="muted" role="status">{T.failed3d}</p>}
        {(mode === 'flat' || mode === 'loading') && (
          <button className="btn small" onClick={open} disabled={mode === 'loading'}>{mode === 'loading' ? T.loading3d : T.show3d}</button>
        )}
      </div>
      {mode === '3d' && (
        <a className="credit" href="https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html" target="_blank" rel="noreferrer">{T.credit3d}</a>
      )}
    </div>
  )
}

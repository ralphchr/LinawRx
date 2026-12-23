import { useEffect, useRef, useState } from 'react'
import { T } from '../copy'
import { FlatBody } from './FlatBody'
import type { BodyPart, BodyScene } from './scene'

export function BodyView({ part, label }: { part: BodyPart | null; label: string }) {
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
      setMode('3d')
    } catch {
      if (alive.current) setMode('failed')
    }
  }

  return (
    <div className="stack" style={{ gap: 8, justifyItems: 'center' }}>
      <div className="body full">
        {mode !== '3d' && <FlatBody part={part} label={label} />}
        <div className="three" ref={box} style={{ visibility: mode === '3d' ? 'visible' : 'hidden' }} role={mode === '3d' ? 'img' : undefined} aria-label={mode === '3d' ? label : undefined} />
      </div>
      {mode === '3d' ? (
        <a className="credit" href="https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html" target="_blank" rel="noreferrer">{T.credit3d}</a>
      ) : mode === 'failed' ? (
        <p className="muted" role="status">{T.failed3d}</p>
      ) : (
        <button className="btn quiet small" onClick={open} disabled={mode === 'loading'}>{mode === 'loading' ? T.loading3d : T.show3d}</button>
      )}
    </div>
  )
}

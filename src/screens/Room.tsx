import { useLayoutEffect, useMemo } from 'react'
import { T } from '../copy'
import { deriveCase } from '../lib/caseState'
import { useRoom } from '../lib/room'
import type { Role } from '../route'
import { Frame } from '../ui/Frame'
import { Icon } from '../ui/Icon'
import { Clinic } from './Clinic'
import { Doctor } from './Doctor'
import { Patient } from './Patient'

export function Room({ token, role }: { token: string; role: Role }) {
  const { status, events, live, refresh, send } = useRoom(token)
  const state = useMemo(() => deriveCase(events), [events])
  const fil = role === 'patient'
  useLayoutEffect(() => {
    scrollTo(0, 0)
  }, [role])

  const end = (
    <>
      <span className={live ? 'live on' : 'live'}><i />{live ? (fil ? T.live : 'Live') : fil ? T.offline : 'Reconnecting'}</span>
      <button className="btn icon quiet" onClick={() => void refresh()} aria-label={fil ? T.refresh : 'Refresh'}><Icon name="refresh" /></button>
    </>
  )

  return (
    <Frame room={{ token, role }} end={end}>
      {status === 'loading' && <p className="soft" role="status">{fil ? T.loading : 'Opening the room'}</p>}
      {status === 'missing' && (
        <div className="head"><h1>This demo room doesn’t exist</h1><p><a href="#/">Open a new demo</a></p></div>
      )}
      {status === 'error' && (
        <div className="head"><h1>The room couldn’t load</h1><p className="soft">Check the connection, then refresh</p></div>
      )}
      {status === 'ready' && role === 'doctor' && <Doctor key={state.resetId} token={token} state={state} send={send} />}
      {status === 'ready' && role === 'patient' && <Patient key={state.resetId} token={token} state={state} events={events} send={send} />}
      {status === 'ready' && role === 'clinic' && <Clinic key={state.resetId} state={state} send={send} />}
    </Frame>
  )
}

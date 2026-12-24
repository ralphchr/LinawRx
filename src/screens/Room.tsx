import { useLayoutEffect, useMemo } from 'react'
import { useCopy } from '../copy'
import { deriveCase } from '../lib/caseState'
import { todayManila } from '../lib/coverage'
import { useRoom } from '../lib/room'
import type { Role } from '../route'
import { samplePatients } from '../samples'
import { Frame } from '../ui/Frame'
import { Clinic } from './Clinic'
import { Doctor } from './Doctor'
import { Patient } from './Patient'

/** What one link opens: a patient's own prescription, or the demo with all three screens. */
export function Room({ token, role, demo = false }: { token: string; role: Role; demo?: boolean }) {
  const { status, events, live, refresh, send } = useRoom(token)
  const state = useMemo(() => deriveCase(events), [events])
  const T = useCopy()
  const patient = role === 'patient'
  useLayoutEffect(() => {
    scrollTo(0, 0)
  }, [role])

  const note = !demo ? T.prototype : patient ? T.sample : 'Sample only, not clinically reviewed. Every patient, price and prescription is invented.'
  return (
    <Frame note={note} feed={{ live, refresh }} patient={patient} demo={demo ? { token, role } : undefined}>
      {status === 'loading' && <p className="soft" role="status">{patient ? T.loading : 'Opening the demo'}</p>}
      {status === 'missing' && (demo ? (
        <div className="head"><h1>This demo doesn’t exist</h1><p><a href="#/">Open a new demo</a></p></div>
      ) : (
        <div className="head"><h1>{T.goneTitle}</h1><p className="soft">{T.gone}</p></div>
      ))}
      {status === 'error' && (
        <div className="head"><h1>{patient ? T.errorTitle : 'The demo couldn’t load'}</h1><p className="soft">{patient ? T.error : 'Check the connection, then refresh'}</p></div>
      )}
      {status === 'ready' && role === 'doctor' && <Doctor key={state.resetId} token={token} state={state} send={send} />}
      {status === 'ready' && patient && <Patient key={state.resetId} token={token} state={state} events={events} send={send} />}
      {status === 'ready' && role === 'clinic' && (
        <Clinic key={state.resetId} patients={[{ key: 'ben', name: 'Lolo Ben', state }, ...samplePatients(todayManila())]} only="ben" send={(_, body) => send(body)} />
      )}
    </Frame>
  )
}

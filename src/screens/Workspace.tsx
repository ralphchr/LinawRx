import { useEffect, useLayoutEffect, useMemo } from 'react'
import { deriveCase, emptyCase } from '../lib/caseState'
import { rememberClinic, rememberedClinic, useClinic } from '../lib/room'
import { clinicHash, linkTo } from '../route'
import { CopyLink } from '../ui/CopyLink'
import { Enter } from '../ui/Enter'
import { Frame } from '../ui/Frame'
import { Icon } from '../ui/Icon'
import { Clinic } from './Clinic'
import { Doctor } from './Doctor'

/** A clinic's own patients: the follow-up list, or one patient's prescription. */
export function Workspace({ clinic, token }: { clinic: string; token: string | null }) {
  const { status, cases, live, refresh, send, remove } = useClinic(clinic)
  const patients = useMemo(
    () =>
      cases.map((c) => {
        const state = deriveCase(c.events)
        return { key: c.token, name: state.patient ?? 'Unnamed', state }
      }),
    [cases],
  )
  useLayoutEffect(() => {
    scrollTo(0, 0)
  }, [token])
  useEffect(() => {
    if (status === 'ready') rememberClinic(clinic)
    if (status === 'missing' && rememberedClinic() === clinic) rememberClinic(null)
  }, [status, clinic])

  const newPatient = () => {
    location.hash = clinicHash(clinic, crypto.randomUUID().replaceAll('-', ''))
  }

  return (
    <Frame note="Prototype, not clinically reviewed. LinawRx suggests, the doctor decides." feed={{ live, refresh }}>
      {status === 'loading' && <p className="soft" role="status">Opening your clinic</p>}
      {status === 'missing' && <div className="head"><h1>This clinic link doesn’t work</h1><p><a href="#/">Go to the start page</a></p></div>}
      {status === 'error' && <div className="head"><h1>Your clinic couldn’t load</h1><p className="soft">Check the connection, then refresh</p></div>}
      {status === 'ready' && token && (
        <Doctor
          key={token}
          token={token}
          state={patients.find((p) => p.key === token)?.state ?? emptyCase()}
          send={(body) => send(token, body)}
          clinic={{ list: clinicHash(clinic), remove: () => remove(token) }}
        />
      )}
      {status === 'ready' && !token && (
        <>
          <Clinic patients={patients} send={send} caseHash={(key) => clinicHash(clinic, key)} add={<button className="btn main" onClick={newPatient}><Icon name="plus" />New patient</button>} />
          <Enter className="staff">
            <section className="card row between wrap" aria-labelledby="staff">
              <div className="stack" style={{ gap: 4, flex: '1 1 320px' }}>
                <h2 id="staff">Your clinic’s private link</h2>
                <p className="soft">It’s the only way back to these patients, so keep a copy. Anyone who has it can read and change every prescription here. Share it with staff only.</p>
              </div>
              <CopyLink link={linkTo(clinicHash(clinic))} label="Copy clinic link" />
            </section>
          </Enter>
        </>
      )}
    </Frame>
  )
}

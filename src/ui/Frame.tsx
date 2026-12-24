import type { ReactNode } from 'react'
import { COPY, setLang, useLang } from '../copy'
import { demoHash, ROLES, type Role } from '../route'
import { Icon } from './Icon'
import { lens } from './lens'
import { Thumb } from './Thumb'

const ROLE_NAME: Record<Role, string> = { doctor: 'Doctor', patient: 'Patient', clinic: 'Clinic' }

interface Demo {
  token: string
  role: Role
}

function RoleSwitch({ token, role, className }: Demo & { className: string }) {
  return (
    <nav className={`switch ${className}`} aria-label="Demo screens">
      <Thumb n={ROLES.length} i={ROLES.indexOf(role)} />
      {ROLES.map((r) => (
        <a key={r} href={demoHash(token, r)} className={r === role ? 'on' : undefined} aria-current={r === role ? 'page' : undefined}>
          {ROLE_NAME[r]}
        </a>
      ))}
    </nav>
  )
}

interface Props {
  /** Shown at the bottom of every screen. */
  note: string
  feed?: { live: boolean; refresh: () => Promise<void> }
  /** The patient's phone: one narrow column, in the language they choose. */
  patient?: boolean
  demo?: Demo
  children: ReactNode
}

export function Frame({ note, feed, patient = false, demo, children }: Props) {
  const chosen = useLang()
  const lang = patient ? chosen : 'en'
  const T = COPY[lang]
  const other = lang === 'fil' ? 'en' : 'fil'
  return (
    <div className="app" lang={lang}>
      <div className="ribs" />
      <div className="ribs edge" />
      <header className={patient ? 'top bar tight' : 'top bar'} ref={lens}>
        <a className="brand" href="#/">
          <img src="/icon.svg" width="24" height="24" alt="" />
          LinawRx
        </a>
        <div className="end">
          {feed && <span className={feed.live ? 'link on' : 'link'}><i /><span>{feed.live ? T.live : T.offline}</span></span>}
          {feed && !(patient && feed.live) && (
            <button className="btn icon quiet" onClick={() => void feed.refresh()} aria-label={T.refresh}><Icon name="refresh" /></button>
          )}
          {patient && <button className="btn small" lang={other} onClick={() => setLang(other)}>{T.other}</button>}
          {demo && <RoleSwitch {...demo} className="wide-only" />}
        </div>
      </header>
      <main className={patient ? 'page phone' : 'page'}>{children}</main>
      <footer className="sample">
        <p>{note}</p>
        {demo && <RoleSwitch {...demo} className="narrow-only" />}
      </footer>
    </div>
  )
}

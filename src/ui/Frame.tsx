import type { ReactNode } from 'react'
import { roomHash, type Role } from '../route'
import { lens } from './lens'
import { Thumb } from './Thumb'

const ROLES: { role: Role; label: string }[] = [
  { role: 'doctor', label: 'Doctor' },
  { role: 'patient', label: 'Patient' },
  { role: 'clinic', label: 'Clinic' },
]

function RoleSwitch({ token, role, className }: { token: string; role: Role; className: string }) {
  return (
    <nav className={`switch ${className}`} aria-label="Demo screens">
      <Thumb n={ROLES.length} i={ROLES.findIndex((r) => r.role === role)} />
      {ROLES.map((r) => (
        <a key={r.role} href={roomHash(token, r.role)} className={r.role === role ? 'on' : undefined} aria-current={r.role === role ? 'page' : undefined}>
          {r.label}
        </a>
      ))}
    </nav>
  )
}

interface Props {
  room?: { token: string; role: Role }
  end?: ReactNode
  children: ReactNode
}

export function Frame({ room, end, children }: Props) {
  const patient = room?.role === 'patient'
  return (
    <div className="app" lang={patient ? 'fil' : 'en'}>
      <div className="ribs" />
      <div className="ribs edge" />
      <header className="top bar" ref={lens}>
        <a className="brand" href="#/">
          <img src="/icon.svg" width="24" height="24" alt="" />
          LinawRx
        </a>
        <div className="end">
          {end}
          {room && <RoleSwitch {...room} className="wide-only" />}
        </div>
      </header>
      <main className={patient ? 'page phone' : 'page'}>{children}</main>
      <footer className="sample">
        <p>{patient ? 'Halimbawa lang. Hindi pa nasuri ng doktor o parmasyutiko.' : 'Sample only, not clinically reviewed. Every patient, price and prescription is invented.'}</p>
        {room && <RoleSwitch {...room} className="narrow-only" />}
      </footer>
    </div>
  )
}

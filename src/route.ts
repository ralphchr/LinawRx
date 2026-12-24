import { useSyncExternalStore } from 'react'
import { goTo } from './ui/motion'

export const ROLES = ['doctor', 'patient', 'clinic'] as const
export type Role = (typeof ROLES)[number]
export type Route =
  | { page: 'start' }
  | { page: 'demo'; token: string; role: Role }
  | { page: 'patient'; token: string }
  /** No token shows the patient list. A token no patient has yet is a new patient. */
  | { page: 'clinic'; clinic: string; token: string | null }

// The tokens stay in the hash so they never reach a server log.
export function parseRoute(hash: string): Route {
  const demo = /^#\/r\/([\w-]{20,64})\/(doctor|patient|clinic)$/.exec(hash)
  if (demo) return { page: 'demo', token: demo[1], role: demo[2] as Role }
  const patient = /^#\/p\/([0-9a-f]{32})$/.exec(hash)
  if (patient) return { page: 'patient', token: patient[1] }
  const clinic = /^#\/c\/([0-9a-f]{32})(?:\/([0-9a-f]{32}))?$/.exec(hash)
  if (clinic) return { page: 'clinic', clinic: clinic[1], token: clinic[2] ?? null }
  return { page: 'start' }
}

export const demoHash = (token: string, role: Role) => `#/r/${token}/${role}`
export const patientHash = (token: string) => `#/p/${token}`
export const clinicHash = (clinic: string, token?: string) => `#/c/${clinic}${token ? `/${token}` : ''}`

/** The full address, for sharing. */
export const linkTo = (hash: string) => `${location.origin}${location.pathname}${hash}`

// Screens sit side by side in this order, so each one arrives from its own side.
function place(url: string) {
  const r = parseRoute(new URL(url).hash)
  if (r.page === 'start') return -1
  if (r.page === 'demo') return ROLES.indexOf(r.role)
  return r.page === 'patient' ? 2 : r.token ? 1 : 0
}

const subscribe = (cb: () => void) => {
  const onChange = (e: HashChangeEvent) => goTo(cb, place(e.newURL) < place(e.oldURL) ? 'back' : 'forward')
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))

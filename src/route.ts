import { useSyncExternalStore } from 'react'
import { moveSmoothly } from './ui/motion'

export type Role = 'doctor' | 'patient' | 'clinic'
export type Route = { page: 'start' } | { page: 'room'; token: string; role: Role }

// The token stays in the hash so it never reaches a server log.
export function parseRoute(hash: string): Route {
  const m = /^#\/r\/([\w-]{20,64})\/(doctor|patient|clinic)$/.exec(hash)
  return m ? { page: 'room', token: m[1], role: m[2] as Role } : { page: 'start' }
}

export const roomHash = (token: string, role: Role) => `#/r/${token}/${role}`

// Screens sit side by side in the order of the role switch, so each one arrives from its own side.
const place = (url: string) => ['doctor', 'patient', 'clinic'].findIndex((role) => url.endsWith(role))

const subscribe = (cb: () => void) => {
  const onChange = (e: HashChangeEvent) => void moveSmoothly(cb, place(e.newURL) < place(e.oldURL) ? 'back' : 'forward')
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))

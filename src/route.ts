import { useSyncExternalStore } from 'react'

export type Role = 'doctor' | 'patient' | 'clinic'
export type Route = { page: 'start' } | { page: 'room'; token: string; role: Role }

// The token stays in the hash so it never reaches a server log.
export function parseRoute(hash: string): Route {
  const m = /^#\/r\/([\w-]{20,64})\/(doctor|patient|clinic)$/.exec(hash)
  return m ? { page: 'room', token: m[1], role: m[2] as Role } : { page: 'start' }
}

export const roomHash = (token: string, role: Role) => `#/r/${token}/${role}`

const subscribe = (cb: () => void) => {
  addEventListener('hashchange', cb)
  return () => removeEventListener('hashchange', cb)
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))

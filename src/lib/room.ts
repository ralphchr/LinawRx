import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventBody, RoomEvent } from '../types'
import { moveSmoothly } from '../ui/motion'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isConfigured = Boolean(url && key)

const client =
  url && key
    ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    : null

function db() {
  if (!client) throw new Error('Supabase is not configured')
  return client
}

export async function createRoom(): Promise<string> {
  const { data, error } = await db().rpc('create_room').abortSignal(AbortSignal.timeout(10_000))
  if (error) throw new Error(error.message)
  return data as string
}

export async function fetchEvents(token: string): Promise<RoomEvent[] | null> {
  const { data, error } = await db()
    .rpc('get_room', { p_token: token })
    .abortSignal(AbortSignal.timeout(10_000))
  if (error) throw new Error(error.message)
  return (data ?? null) as RoomEvent[] | null
}

export async function sendEvent(token: string, id: string, body: EventBody): Promise<void> {
  const { error } = await db()
    .rpc('add_event', { p_token: token, p_id: id, p_type: body.type, p_payload: body.payload })
    .abortSignal(AbortSignal.timeout(10_000))
  if (error) throw new Error(error.message)
}

type Status = 'loading' | 'ready' | 'missing' | 'error'

interface Loaded {
  token: string
  status: Status
  events: RoomEvent[]
}

const NONE: RoomEvent[] = []

export function useRoom(token: string): {
  status: Status
  events: RoomEvent[]
  live: boolean
  refresh: () => Promise<void>
  send: (body: EventBody, id?: string) => Promise<void>
} {
  const [loaded, setLoaded] = useState<Loaded>({ token, status: 'loading', events: NONE })
  const [liveToken, setLiveToken] = useState<string | null>(null)
  // One object per mounted effect run; its identity tells a response whether it is still wanted.
  const session = useRef<{ token: string; started: number; applied: number; count: number | null } | null>(null)

  // Derived, so a token change shows loading immediately instead of the previous room's data.
  const current: Loaded = loaded.token === token ? loaded : { token, status: 'loading', events: NONE }
  const live = liveToken === token

  const refresh = useCallback(async () => {
    const s = session.current
    if (!s || s.token !== token) return
    const n = ++s.started
    try {
      const rows = await fetchEvents(token)
      if (session.current !== s || n < s.applied) return
      s.applied = n
      const show = () => setLoaded({ token, status: rows ? 'ready' : 'missing', events: rows ?? NONE })
      // Something new arrived while the screen was open.
      const news = s.count !== null && rows !== null && rows.length !== s.count
      s.count = rows?.length ?? null
      if (news) await moveSmoothly(show)
      else show()
    } catch {
      if (session.current !== s || n < s.applied) return
      setLoaded((d) => (d.token === token && d.status !== 'loading' ? d : { token, status: 'error', events: NONE }))
    }
  }, [token])

  useEffect(() => {
    session.current = { token, started: 0, applied: 0, count: null }
    let stopped = false
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const onOnline = () => void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)

    const channel = client
      ?.channel(`room:${token}`)
      .on('broadcast', { event: 'changed' }, () => void refresh())
      .subscribe((status) => {
        if (stopped) return
        const on = status === 'SUBSCRIBED'
        setLiveToken(on ? token : null)
        if (on) void refresh()
      })

    void refresh()

    return () => {
      stopped = true
      session.current = null
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      if (client && channel) void client.removeChannel(channel)
    }
  }, [token, refresh])

  useEffect(() => {
    if (live) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, 5000)
    return () => clearInterval(timer)
  }, [live, refresh])

  const send = useCallback(
    async (body: EventBody, id: string = crypto.randomUUID()) => {
      await sendEvent(token, id, body)
      await refresh() // Never rejects. Callers clear their own state only once the new one shows.
    },
    [token, refresh],
  )

  return { status: current.status, events: current.events, live, refresh, send }
}

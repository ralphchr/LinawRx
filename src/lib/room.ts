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

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!client) throw new Error('Supabase is not configured')
  const { data, error } = await client.rpc(fn, args).abortSignal(AbortSignal.timeout(10_000))
  if (error) throw new Error(error.message)
  return data as T
}

/** One patient of a clinic, with everything that happened to their prescription. */
export interface Case {
  token: string
  events: RoomEvent[]
}

export const createRoom = () => call<string>('create_room')
export const createClinic = () => call<string>('create_clinic')
const getRoom = (token: string) => call<RoomEvent[] | null>('get_room', { p_token: token })
const getClinic = (clinic: string) => call<Case[] | null>('get_clinic', { p_clinic: clinic })

type Status = 'loading' | 'ready' | 'missing' | 'error'

interface Loaded<T> {
  topic: string
  status: Status
  data: T | null
}

/** Loads something and loads it again whenever its topic says it changed. `load` must be a stable function. */
function useFeed<T>(topic: string, load: (topic: string) => Promise<T | null>) {
  const [loaded, setLoaded] = useState<Loaded<T>>({ topic, status: 'loading', data: null })
  const [liveTopic, setLiveTopic] = useState<string | null>(null)
  // One object per mounted effect run; its identity tells a response whether it is still wanted.
  const session = useRef<{ topic: string; started: number; applied: number; shown?: string } | null>(null)

  // Derived, so a topic change shows loading immediately instead of the previous data.
  const current: Loaded<T> = loaded.topic === topic ? loaded : { topic, status: 'loading', data: null }
  const live = liveTopic === topic

  const refresh = useCallback(async () => {
    const s = session.current
    if (!s || s.topic !== topic) return
    const n = ++s.started
    try {
      const data = await load(topic)
      if (session.current !== s || n < s.applied) return
      s.applied = n
      const text = JSON.stringify(data)
      if (text === s.shown) return
      // Something new arrived while the screen was open.
      const news = s.shown !== undefined
      s.shown = text
      const show = () => setLoaded({ topic, status: data ? 'ready' : 'missing', data })
      if (news) await moveSmoothly(show)
      else show()
    } catch {
      if (session.current !== s || n < s.applied) return
      setLoaded((d) => (d.topic === topic && d.status !== 'loading' ? d : { topic, status: 'error', data: null }))
    }
  }, [topic, load])

  useEffect(() => {
    session.current = { topic, started: 0, applied: 0 }
    let stopped = false
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const onOnline = () => void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)

    const channel = client
      ?.channel(`room:${topic}`)
      .on('broadcast', { event: 'changed' }, () => void refresh())
      .subscribe((status) => {
        if (stopped) return
        const on = status === 'SUBSCRIBED'
        setLiveTopic(on ? topic : null)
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
  }, [topic, refresh])

  useEffect(() => {
    if (live) return
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, 5000)
    return () => clearInterval(timer)
  }, [live, refresh])

  return { status: current.status, data: current.data, live, refresh }
}

const NO_EVENTS: RoomEvent[] = []
const NO_CASES: Case[] = []

/** What one link opens: a demo room, or a patient's own prescription. */
export function useRoom(token: string) {
  const { data, refresh, ...feed } = useFeed(token, getRoom)
  const send = useCallback(
    async (body: EventBody, id: string = crypto.randomUUID()) => {
      await call('add_event', { p_token: token, p_id: id, p_type: body.type, p_payload: body.payload })
      await refresh() // Never rejects. Callers clear their own state only once the new one shows.
    },
    [token, refresh],
  )
  return { ...feed, refresh, events: data ?? NO_EVENTS, send }
}

/** Every patient of a clinic. Only the clinic's key can change a prescription or answer a report. */
export function useClinic(clinic: string) {
  const { data, refresh, ...feed } = useFeed(clinic, getClinic)
  const send = useCallback(
    async (token: string, body: EventBody) => {
      await call('add_staff_event', { p_clinic: clinic, p_token: token, p_id: crypto.randomUUID(), p_type: body.type, p_payload: body.payload })
      await refresh()
    },
    [clinic, refresh],
  )
  const remove = useCallback(
    async (token: string) => {
      await call('delete_case', { p_clinic: clinic, p_token: token })
      await refresh()
    },
    [clinic, refresh],
  )
  return { ...feed, refresh, cases: data ?? NO_CASES, send, remove }
}

const REMEMBERED = 'linawrx:clinic'

/** This device's clinic, so staff don't lose it when they close the tab. */
export function rememberedClinic(): string | null {
  try {
    return localStorage.getItem(REMEMBERED)
  } catch {
    return null
  }
}

export function rememberClinic(clinic: string | null) {
  try {
    if (clinic) localStorage.setItem(REMEMBERED, clinic)
    else localStorage.removeItem(REMEMBERED)
  } catch {
    // Storage is blocked. The link still works.
  }
}

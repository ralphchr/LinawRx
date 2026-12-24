import type { Day, PrescribedMed, Purchase } from '../types'
import { RX_DAYS } from '../types'

const MS_PER_DAY = 86_400_000

function toUtc(day: Day): number {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function addDays(day: Day, n: number): Day {
  const date = new Date(toUtc(day) + n * MS_PER_DAY)
  const y = String(date.getUTCFullYear()).padStart(4, '0')
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY)
}

export function todayManila(now: Date = new Date()): Day {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function coveredThrough(purchases: Purchase[] = [], perDay = 1): Day | null {
  const sorted = purchases
    .filter((p) => p.tablets > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  let end = null as Day | null
  // Tablets that don't fill a whole day wait for the next purchase.
  let spare = 0
  for (const p of sorted) {
    const pool = spare + p.tablets
    const days = Math.floor(pool / perDay)
    spare = pool - days * perDay
    if (days === 0) continue
    end = end !== null && p.date <= end ? addDays(end, days) : addDays(p.date, days - 1)
  }
  return end
}

export function totalTablets(purchases: Purchase[] = []): number {
  return purchases.reduce((sum, p) => sum + p.tablets, 0)
}

export const tabletsNeeded = (m: PrescribedMed, owned = 0) =>
  Math.max(0, (m.perDay ?? 1) * (m.days ?? RX_DAYS) - owned)

export const daysCovered = (m: PrescribedMed, purchases?: Purchase[]) =>
  Math.min(m.days ?? RX_DAYS, Math.floor(totalTablets(purchases) / (m.perDay ?? 1)))

import type { Day, Purchase } from '../types'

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

export function coveredThrough(purchases: Purchase[]): Day | null {
  const sorted = purchases
    .filter((p) => p.tablets > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  let end = null as Day | null
  for (const p of sorted) {
    end =
      end !== null && p.date <= end
        ? addDays(end, p.tablets)
        : addDays(p.date, p.tablets - 1)
  }
  return end
}

export function totalTablets(purchases: Purchase[]): number {
  return purchases.reduce((sum, p) => sum + p.tablets, 0)
}

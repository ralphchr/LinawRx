import type { Centavos, MedId, PrescribedMed } from '../types'
import { tabletsNeeded } from './coverage'

export type LineNote = 'full' | 'partial' | 'below_min' | 'not_this_time' | 'unavailable' | 'covered'
export interface SuggestionLine {
  id: MedId
  tablets: number
  cost: Centavos
  note: LineNote
}
export type Suggestion =
  | { kind: 'incomplete'; missing: MedId[] }
  | { kind: 'short'; needed: Centavos; missingAmount: Centavos }
  | { kind: 'ok'; lines: SuggestionLine[]; total: Centavos; left: Centavos }

/** `owned` is tablets already bought on earlier trips. */
export function suggest(
  meds: PrescribedMed[],
  budget: Centavos,
  prices: Partial<Record<MedId, Centavos>>,
  unavailable: MedId[],
  owned: Partial<Record<MedId, number>> = {},
): Suggestion {
  const need = (m: PrescribedMed) => tabletsNeeded(m, owned[m.id])
  const priceOf = (id: MedId) => prices[id] ?? 0
  const hasPrice = (id: MedId) => {
    const p = prices[id]
    return p !== undefined && Number.isInteger(p) && p > 0
  }

  // 'not_this_time' is the placeholder for a medicine still to be decided.
  const lines: SuggestionLine[] = meds.map((m) => ({
    id: m.id,
    tablets: 0,
    cost: 0,
    note: need(m) === 0 ? 'covered' : unavailable.includes(m.id) ? 'unavailable' : 'not_this_time',
  }))

  const missing = meds.filter((m, i) => lines[i].note === 'not_this_time' && !hasPrice(m.id)).map((m) => m.id)
  if (missing.length > 0) return { kind: 'incomplete', missing }

  const fullNeeded = meds.reduce(
    (sum, m, i) => (m.mark === 'full' && lines[i].note === 'not_this_time' ? sum + need(m) * priceOf(m.id) : sum),
    0,
  )
  if (budget < fullNeeded) return { kind: 'short', needed: fullNeeded, missingAmount: fullNeeded - budget }

  let left = budget
  // An unavailable medicine is not covered, so it blocks every 'wait' medicine.
  let covered = lines.every((l) => l.note !== 'unavailable')
  const fill = (i: number, tablets: number, note: LineNote) => {
    const cost = tablets * priceOf(meds[i].id)
    lines[i] = { id: meds[i].id, tablets, cost, note }
    left -= cost
  }

  meds.forEach((m, i) => {
    if (m.mark === 'full' && lines[i].note === 'not_this_time') fill(i, need(m), 'full')
  })

  meds.forEach((m, i) => {
    if (m.mark !== 'fewer' || lines[i].note !== 'not_this_time') return
    const perDay = m.perDay ?? 1
    const have = owned[m.id] ?? 0
    let tablets = Math.min(need(m), Math.floor(left / priceOf(m.id)))
    // A part-day is wasted money, so a partial buy ends on a whole day.
    if (tablets < need(m)) tablets = Math.max(0, Math.floor((have + tablets) / perDay) * perDay - have)
    if (tablets === 0 || Math.floor((have + tablets) / perDay) < m.minDays) {
      fill(i, 0, 'below_min')
      covered = false
    } else if (tablets === need(m)) {
      fill(i, tablets, 'full')
    } else {
      fill(i, tablets, 'partial')
      covered = false
    }
  })

  meds.forEach((m, i) => {
    if (m.mark !== 'wait' || lines[i].note !== 'not_this_time') return
    if (covered && need(m) * priceOf(m.id) <= left) {
      fill(i, need(m), 'full')
    } else {
      covered = false
    }
  })

  return { kind: 'ok', lines, total: budget - left, left }
}

import { expect, test } from 'vitest'
import type { PrescribedMed, RoomEvent } from '../types'
import { suggest } from './budget'
import { deriveCase, emptyCase } from './caseState'
import { classify } from './clinic'
import { coveredThrough, daysCovered, tabletsNeeded } from './coverage'

const twice: PrescribedMed = { id: 'a1b2', mark: 'fewer', minDays: 7, name: 'X', part: 'none', perDay: 2, days: 30 }

function lineOf(meds: PrescribedMed[], budget: number, owned: Record<string, number> = {}) {
  const s = suggest(meds, budget, { a1b2: 500 }, [], owned)
  if (s.kind !== 'ok') throw new Error(s.kind)
  return s
}

test('case state stores the patient', () => {
  const events: RoomEvent[] = [
    {
      id: 'e1',
      createdAt: '2026-12-29T00:00:00Z',
      type: 'prescription_saved',
      payload: { meds: [twice], date: '2026-12-29', patient: 'JD' },
    },
  ]
  expect(deriveCase(events).patient).toBe('JD')
  expect(emptyCase().patient).toBeNull()
})

test('a report for an unknown id creates its purchases', () => {
  const events: RoomEvent[] = [
    {
      id: 'e1',
      createdAt: '2026-12-29T00:00:00Z',
      type: 'report_sent',
      payload: { bought: [{ id: 'a1b2', tablets: 10 }], unavailable: [], date: '2026-12-29', urgent: false },
    },
  ]
  expect(deriveCase(events).purchases.a1b2).toEqual([{ date: '2026-12-29', tablets: 10 }])
})

test('twice a day: 42 tablets cover 21 days', () => {
  expect(coveredThrough([{ date: '2026-12-29', tablets: 42 }], 2)).toBe('2027-01-18')
})

test('twice a day: leftover tablets carry to the next purchase', () => {
  const buys = [
    { date: '2026-12-29', tablets: 15 },
    { date: '2026-12-29', tablets: 15 },
  ]
  expect(coveredThrough(buys, 2)).toBe('2027-01-12')
  expect(buys).toHaveLength(2)
})

test('one tablet at two a day covers nothing', () => {
  expect(coveredThrough([{ date: '2026-12-29', tablets: 1 }], 2)).toBeNull()
})

test('daysCovered and tabletsNeeded', () => {
  expect(tabletsNeeded(twice)).toBe(60)
  expect(tabletsNeeded(twice, 15)).toBe(45)
  expect(tabletsNeeded(twice, 100)).toBe(0)
  expect(tabletsNeeded({ id: 'bp', mark: 'full', minDays: 1 })).toBe(30)
  expect(daysCovered(twice)).toBe(0)
  expect(daysCovered(twice, [{ date: '2026-12-29', tablets: 15 }])).toBe(7)
  expect(daysCovered(twice, [{ date: '2026-12-29', tablets: 100 }])).toBe(30)
})

test('a fewer medicine at two a day buys whole days', () => {
  const a = lineOf([twice], 20500).lines[0]
  expect(a.tablets).toBe(40)
  expect(a.note).toBe('partial')
  expect(lineOf([twice], 20500).total).toBe(20000)
  const b = lineOf([twice], 30000).lines[0]
  expect(b.tablets).toBe(60)
  expect(b.note).toBe('full')
  expect(lineOf([twice], 6500).lines[0].note).toBe('below_min')
  expect(lineOf([twice], 1000, { a1b2: 15 }).lines[0].tablets).toBe(1)
})

test('a 7-day full medicine at three a day needs 21 tablets', () => {
  const m: PrescribedMed = { id: 'a1b2', mark: 'full', minDays: 7, name: 'X', part: 'none', perDay: 3, days: 7 }
  expect(lineOf([m], 100000).lines[0].tablets).toBe(21)
})

test('clinic compares with the medicine own length', () => {
  const m: PrescribedMed = { id: 'a1b2', mark: 'full', minDays: 7, name: 'X', part: 'none', perDay: 3, days: 7 }
  const stateWith = (tablets: number) => {
    const s = emptyCase()
    s.meds = [m]
    s.reported = true
    s.prescribedOn = '2026-12-20'
    s.purchases.a1b2 = [{ date: '2026-12-20', tablets }]
    return s
  }
  expect(classify(stateWith(21), '2026-12-21').group).toBe('quiet')
  expect(classify(stateWith(20), '2026-12-21').group).toBe('running_out')
})

import { expect, test } from 'vitest'
import type { MedId, PrescribedMed } from '../types'
import { suggest } from './budget'
import type { Suggestion } from './budget'

const rx: PrescribedMed[] = [
  { id: 'diabetes', mark: 'full', minDays: 0 },
  { id: 'bp', mark: 'full', minDays: 0 },
  { id: 'cholesterol', mark: 'fewer', minDays: 14 },
  { id: 'vitamins', mark: 'wait', minDays: 0 },
]
const prices = { diabetes: 300, bp: 500, cholesterol: 1200, vitamins: 1000 }

const run = (budget: number, unavailable: MedId[] = []) => suggest(rx, budget, prices, unavailable)
const ok = (s: Suggestion) => {
  if (s.kind !== 'ok') throw new Error(`expected ok, got ${s.kind}`)
  return s
}
const tablets = (s: Suggestion) => ok(s).lines.map((l) => l.tablets)
const notes = (s: Suggestion) => ok(s).lines.map((l) => l.note)

test('₱500', () => {
  const s = run(50000)
  expect(tablets(s)).toEqual([30, 30, 21, 0])
  expect(notes(s)).toEqual(['full', 'full', 'partial', 'not_this_time'])
  expect(ok(s).total).toBe(49200)
  expect(ok(s).left).toBe(800)
})

test('₱200 suggests nothing', () => {
  expect(run(20000)).toEqual({ kind: 'short', needed: 24000, missingAmount: 4000 })
})

test('₱340', () => {
  const s = run(34000)
  expect(tablets(s)).toEqual([30, 30, 0, 0])
  expect(notes(s)).toEqual(['full', 'full', 'below_min', 'not_this_time'])
  expect(ok(s).total).toBe(24000)
})

test('₱650', () => {
  const s = run(65000)
  expect(tablets(s)).toEqual([30, 30, 30, 0])
  expect(notes(s)).toEqual(['full', 'full', 'full', 'not_this_time'])
  expect(ok(s).total).toBe(60000)
})

test('₱900', () => {
  const s = run(90000)
  expect(tablets(s)).toEqual([30, 30, 30, 30])
  expect(notes(s)).toEqual(['full', 'full', 'full', 'full'])
  expect(ok(s).total).toBe(90000)
  expect(ok(s).left).toBe(0)
})

test('₱500 with blood pressure unavailable', () => {
  const s = run(50000, ['bp'])
  expect(tablets(s)).toEqual([30, 0, 30, 0])
  expect(notes(s)).toEqual(['full', 'unavailable', 'full', 'not_this_time'])
  expect(ok(s).total).toBe(45000)
})

test('zero budget', () => {
  expect(run(0)).toEqual({ kind: 'short', needed: 24000, missingAmount: 24000 })
})

test('missing price', () => {
  expect(suggest(rx, 90000, { diabetes: 300, bp: 500, cholesterol: 1200 }, [])).toEqual({
    kind: 'incomplete',
    missing: ['vitamins'],
  })
  expect(suggest(rx, 90000, { ...prices, bp: 0 }, [])).toEqual({ kind: 'incomplete', missing: ['bp'] })
  expect(suggest(rx, 90000, { ...prices, bp: 4.5 }, [])).toEqual({ kind: 'incomplete', missing: ['bp'] })
})

test('an unavailable medicine needs no price', () => {
  const s = suggest(rx, 90000, { diabetes: 300, cholesterol: 1200, vitamins: 1000 }, ['bp'])
  expect(tablets(s)).toEqual([30, 0, 30, 0])
})

test('centavo price', () => {
  const meds: PrescribedMed[] = [{ id: 'cholesterol', mark: 'fewer', minDays: 14 }]
  const s = suggest(meds, 50000, { cholesterol: 1250 }, [])
  expect(tablets(s)).toEqual([30])
  expect(ok(s).total).toBe(37500)
  const t = suggest(meds, 20000, { cholesterol: 1250 }, [])
  expect(tablets(t)).toEqual([16])
  expect(notes(t)).toEqual(['partial'])
  expect(ok(t).total).toBe(20000)
})

test('no full medicines', () => {
  const meds: PrescribedMed[] = [
    { id: 'diabetes', mark: 'fewer', minDays: 10 },
    { id: 'vitamins', mark: 'wait', minDays: 0 },
  ]
  const tight = suggest(meds, 10000, prices, [])
  expect(tablets(tight)).toEqual([30, 0])
  expect(notes(tight)).toEqual(['full', 'not_this_time'])
  expect(ok(tight).left).toBe(1000)
  const roomy = suggest(meds, 50000, prices, [])
  expect(tablets(roomy)).toEqual([30, 30])
  expect(ok(roomy).total).toBe(39000)
})

test('first fewer below its minimum, second fits', () => {
  const meds: PrescribedMed[] = [
    { id: 'cholesterol', mark: 'fewer', minDays: 14 },
    { id: 'bp', mark: 'fewer', minDays: 10 },
  ]
  const s = suggest(meds, 10000, prices, [])
  expect(tablets(s)).toEqual([0, 20])
  expect(notes(s)).toEqual(['below_min', 'partial'])
  expect(ok(s).total).toBe(10000)
})

test('tablets owned from earlier trips', () => {
  const owned = { diabetes: 30, bp: 30, cholesterol: 21 }
  const s = suggest(rx, 5400, { cholesterol: 600 }, ['vitamins'], owned)
  expect(tablets(s)).toEqual([0, 0, 9, 0])
  expect(notes(s)).toEqual(['covered', 'covered', 'full', 'unavailable'])
  expect(ok(s).total).toBe(5400)
})

test('owned past the minimum allows a small purchase', () => {
  const meds: PrescribedMed[] = [{ id: 'cholesterol', mark: 'fewer', minDays: 14 }]
  const s = suggest(meds, 3600, { cholesterol: 1200 }, [], { cholesterol: 21 })
  expect(tablets(s)).toEqual([3])
  expect(notes(s)).toEqual(['partial'])
  const none = suggest(meds, 1000, { cholesterol: 1200 }, [], { cholesterol: 21 })
  expect(notes(none)).toEqual(['below_min'])
})

test('a covered medicine is covered even when unavailable', () => {
  const s = suggest(rx, 90000, prices, ['diabetes'], { diabetes: 30 })
  expect(notes(s)).toEqual(['covered', 'full', 'full', 'full'])
  expect(ok(s).total).toBe(81000)
})

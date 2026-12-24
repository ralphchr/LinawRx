import { expect, test } from 'vitest'
import type { EventBody, MedId, PrescribedMed, RoomEvent } from '../types'
import { deriveCase, emptyCase } from './caseState'

let counter = 0
function ev(body: EventBody): RoomEvent {
  counter += 1
  return { ...body, id: `e${counter}`, createdAt: '2026-12-25T00:00:00Z' } as RoomEvent
}

const meds: PrescribedMed[] = [
  { id: 'diabetes', mark: 'full', minDays: 30 },
  { id: 'bp', mark: 'full', minDays: 30 },
  { id: 'cholesterol', mark: 'fewer', minDays: 14 },
  { id: 'vitamins', mark: 'wait', minDays: 0 },
]

const rx = () => ev({ type: 'prescription_saved', payload: { meds, date: '2026-12-25' } })
const report = (
  bought: { id: MedId; tablets: number }[],
  unavailable: MedId[] = [],
  urgent = false,
  date = '2026-12-26',
) => ev({ type: 'report_sent', payload: { bought, unavailable, date, urgent } })

test('no events gives the empty case', () => {
  expect(deriveCase([])).toEqual(emptyCase())
})

test('emptyCase returns fresh purchases each call and keeps the resetId', () => {
  const a = emptyCase('r1')
  const b = emptyCase()
  expect(a.resetId).toBe('r1')
  expect(b.resetId).toBeNull()
  expect(a.purchases).not.toBe(b.purchases)
  expect(a.purchases.bp).not.toBe(b.purchases.bp)
})

test('prescription_saved sets meds and date', () => {
  const s = deriveCase([rx()])
  expect(s.meds).toEqual(meds)
  expect(s.prescribedOn).toBe('2026-12-25')
})

test('a new prescription keeps purchases and decisions', () => {
  const s = deriveCase([
    rx(),
    report([{ id: 'bp', tablets: 10 }]),
    ev({ type: 'doctor_decision', payload: { medId: 'cholesterol', decision: 'gap_ok' } }),
    ev({ type: 'prescription_saved', payload: { meds: [meds[1]], date: '2026-12-27' } }),
  ])
  expect(s.meds).toEqual([meds[1]])
  expect(s.prescribedOn).toBe('2026-12-27')
  expect(s.purchases.bp).toEqual([{ date: '2026-12-26', tablets: 10 }])
  expect(s.decisions).toEqual({ cholesterol: 'gap_ok' })
})

test('report_sent appends purchases and skips zero tablets', () => {
  const s = deriveCase([
    rx(),
    report([{ id: 'diabetes', tablets: 30 }, { id: 'vitamins', tablets: 0 }]),
    report([{ id: 'diabetes', tablets: 5 }], [], false, '2026-12-28'),
  ])
  expect(s.reported).toBe(true)
  expect(s.purchases.diabetes).toEqual([
    { date: '2026-12-26', tablets: 30 },
    { date: '2026-12-28', tablets: 5 },
  ])
  expect(s.purchases.vitamins).toEqual([])
})

test('report_sent resets seen and lastAction', () => {
  const s = deriveCase([
    rx(),
    ev({ type: 'clinic_action', payload: { action: 'contacted' } }),
    report([{ id: 'bp', tablets: 1 }]),
  ])
  expect(s.seen).toBe(false)
  expect(s.lastAction).toBeNull()
})

test('unavailable is replaced by each report minus medicines bought in it', () => {
  const first = deriveCase([report([], ['bp', 'vitamins'])])
  expect(first.unavailable).toEqual(['bp', 'vitamins'])

  const second = deriveCase([report([], ['bp', 'vitamins']), report([{ id: 'bp', tablets: 30 }])])
  expect(second.unavailable).toEqual([])

  const third = deriveCase([
    report([], ['bp']),
    report([{ id: 'diabetes', tablets: 30 }], ['bp', 'diabetes']),
  ])
  expect(third.unavailable).toEqual(['bp'])
})

test('urgent becomes true and stays until a clinic action or decision', () => {
  const urgent = deriveCase([report([], [], true)])
  expect(urgent.urgent).toBe(true)

  const stays = deriveCase([report([], [], true), report([{ id: 'bp', tablets: 1 }], [], false)])
  expect(stays.urgent).toBe(true)

  const seenOnly = deriveCase([report([], [], true), ev({ type: 'clinic_seen', payload: {} })])
  expect(seenOnly.urgent).toBe(true)

  const acted = deriveCase([
    report([], [], true),
    ev({ type: 'clinic_action', payload: { action: 'to_doctor' } }),
  ])
  expect(acted.urgent).toBe(false)

  const decided = deriveCase([
    report([], [], true),
    ev({ type: 'doctor_decision', payload: { medId: 'bp', decision: 'cheaper_ok' } }),
  ])
  expect(decided.urgent).toBe(false)
})

test('clinic_seen, clinic_action and doctor_decision mark the case seen', () => {
  const seen = deriveCase([report([]), ev({ type: 'clinic_seen', payload: {} })])
  expect(seen.seen).toBe(true)
  expect(seen.lastAction).toBeNull()

  const acted = deriveCase([report([]), ev({ type: 'clinic_action', payload: { action: 'assistance' } })])
  expect(acted.seen).toBe(true)
  expect(acted.lastAction).toBe('assistance')

  const decided = deriveCase([
    report([]),
    ev({ type: 'doctor_decision', payload: { medId: 'cholesterol', decision: 'gap_ok' } }),
    ev({ type: 'doctor_decision', payload: { medId: 'bp', decision: 'cheaper_ok' } }),
  ])
  expect(decided.seen).toBe(true)
  expect(decided.decisions).toEqual({ cholesterol: 'gap_ok', bp: 'cheaper_ok' })
})

test('everything before the last reset is ignored', () => {
  const reset1 = ev({ type: 'reset', payload: {} })
  const reset2 = ev({ type: 'reset', payload: {} })
  const s = deriveCase([
    rx(),
    report([{ id: 'bp', tablets: 30 }], [], true),
    reset1,
    report([{ id: 'diabetes', tablets: 3 }]),
    reset2,
    rx(),
  ])
  expect(s.resetId).toBe(reset2.id)
  expect(s.meds).toEqual(meds)
  expect(s.reported).toBe(false)
  expect(s.urgent).toBe(false)
  expect(s.purchases.bp).toEqual([])
  expect(s.purchases.diabetes).toEqual([])
})

test('a reset as the last event gives an empty case with its id', () => {
  const reset = ev({ type: 'reset', payload: {} })
  expect(deriveCase([rx(), reset])).toEqual(emptyCase(reset.id))
})

test('deriveCase does not mutate its input or share arrays with it', () => {
  const events = [rx(), report([{ id: 'bp', tablets: 7 }], ['vitamins'], true)]
  const before = structuredClone(events)
  const s = deriveCase(events)
  expect(events).toEqual(before)
  expect(s.meds).not.toBe(meds)
  s.meds![0].mark = 'wait'
  s.purchases.bp!.push({ date: '2027-01-01', tablets: 1 })
  expect(events).toEqual(before)
})

import { expect, test } from 'vitest'
import type { CaseState, Day, MedId } from '../types'
import { MED_IDS } from '../types'
import { emptyCase } from './caseState'
import { classify, sortClinic } from './clinic'
import type { ClinicPatient } from './clinic'

const TODAY: Day = '2026-12-30'

function st(buy: Partial<Record<MedId, [Day, number]>>, over: Partial<CaseState> = {}): CaseState {
  const s = emptyCase()
  for (const id of MED_IDS) {
    const b = buy[id]
    if (b) s.purchases[id] = [{ date: b[0], tablets: b[1] }]
  }
  return {
    ...s,
    meds: [
      { id: 'diabetes', mark: 'full', minDays: 30 },
      { id: 'bp', mark: 'full', minDays: 30 },
      { id: 'cholesterol', mark: 'fewer', minDays: 14 },
      { id: 'vitamins', mark: 'wait', minDays: 0 },
    ],
    prescribedOn: '2026-12-25',
    reported: true,
    ...over,
  }
}

const D: Day = '2026-12-25'
const covered: Partial<Record<MedId, [Day, number]>> = {
  diabetes: [D, 30],
  bp: [D, 30],
  cholesterol: [D, 30],
}

test('urgent lists open gaps in ranked order', () => {
  const r = classify(st({ diabetes: [D, 30] }, { urgent: true }), TODAY)
  expect(r).toEqual({ group: 'urgent', medIds: ['bp', 'cholesterol'], runsOut: null })
})

test('urgent also reports the earliest run-out of another gap', () => {
  const r = classify(st({ bp: [D, 10] }, { urgent: true }), TODAY)
  expect(r.group).toBe('urgent')
  expect(r.medIds).toEqual(['diabetes', 'bp', 'cholesterol'])
  expect(r.runsOut).toBe('2027-01-03')
})

test('not_started when a non-wait medicine has no tablets', () => {
  const r = classify(st({ diabetes: [D, 30], bp: [D, 30] }), TODAY)
  expect(r).toEqual({ group: 'not_started', medIds: ['cholesterol'], runsOut: null })
})

test('not_started also fills runsOut from another running-out medicine', () => {
  const r = classify(st({ diabetes: [D, 30], bp: [D, 10] }), TODAY)
  expect(r).toEqual({ group: 'not_started', medIds: ['cholesterol'], runsOut: '2027-01-03' })
})

test('running_out uses the earliest end date', () => {
  const r = classify(
    st({ diabetes: [D, 30], bp: [D, 10], cholesterol: ['2026-12-29', 21] }),
    TODAY,
  )
  expect(r).toEqual({ group: 'running_out', medIds: ['bp', 'cholesterol'], runsOut: '2027-01-03' })
})

test('not_confirmed two days after the prescription, not before', () => {
  const base = { reported: false, prescribedOn: '2026-12-28' }
  expect(classify(st({}, base), TODAY).group).toBe('not_confirmed')
  expect(classify(st({}, { ...base, prescribedOn: '2026-12-29' }), TODAY).group).toBe('quiet')
})

test('quiet when fully covered, or never prescribed', () => {
  expect(classify(st(covered), TODAY).group).toBe('quiet')
  expect(classify(emptyCase(), TODAY).group).toBe('quiet')
})

test('gap_ok closes a gap; cheaper_ok does not', () => {
  const buy: Partial<Record<MedId, [Day, number]>> = { diabetes: [D, 30], bp: [D, 30] }
  expect(classify(st(buy, { decisions: { cholesterol: 'gap_ok' } }), TODAY).group).toBe('quiet')
  expect(classify(st(buy, { decisions: { cholesterol: 'cheaper_ok' } }), TODAY).group).toBe(
    'not_started',
  )
})

test('gap_ok removes a medicine from an urgent list', () => {
  const r = classify(st({ diabetes: [D, 30] }, { urgent: true, decisions: { bp: 'gap_ok' } }), TODAY)
  expect(r.medIds).toEqual(['cholesterol'])
})

test('skipped wait medicines stay quiet', () => {
  const r = classify(st(covered), TODAY)
  expect(r).toEqual({ group: 'quiet', medIds: [], runsOut: null })
})

function patient(key: string, state: CaseState): ClinicPatient {
  return { key, name: key, state }
}

test('sortClinic orders by group, then soonest run-out', () => {
  const input = [
    patient('quiet', st(covered)),
    patient('unconfirmed', st({}, { reported: false, prescribedOn: '2026-12-27' })),
    patient('late', st({ diabetes: [D, 30], bp: [D, 30], cholesterol: ['2026-12-29', 21] })),
    patient('notstarted', st({ diabetes: [D, 30], bp: [D, 30] })),
    patient('soon', st({ diabetes: [D, 30], bp: [D, 10], cholesterol: [D, 30] })),
    patient('urgent', st({}, { urgent: true })),
  ]
  const keys = input.map((p) => p.key)
  const rows = sortClinic(input, TODAY)
  expect(rows.map((r) => r.patient.key)).toEqual([
    'urgent',
    'notstarted',
    'soon',
    'late',
    'unconfirmed',
    'quiet',
  ])
  expect(rows.map((r) => r.group)).toEqual([
    'urgent',
    'not_started',
    'running_out',
    'running_out',
    'not_confirmed',
    'quiet',
  ])
  expect(input.map((p) => p.key)).toEqual(keys)
})

test('sortClinic breaks ties by oldest prescription, then keeps input order', () => {
  const rows = sortClinic(
    [
      patient('new', st(covered, { prescribedOn: '2026-12-26' })),
      patient('old', st(covered, { prescribedOn: '2026-12-24' })),
      patient('tie1', st(covered, { prescribedOn: '2026-12-26' })),
    ],
    TODAY,
  )
  expect(rows.map((r) => r.patient.key)).toEqual(['old', 'new', 'tie1'])
})

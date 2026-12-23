import { emptyCase } from './lib/caseState'
import type { ClinicPatient } from './lib/clinic'
import { addDays } from './lib/coverage'
import type { Day, PrescribedMed } from './types'

const meds: PrescribedMed[] = [
  { id: 'bp', mark: 'full', minDays: 14 },
  { id: 'diabetes', mark: 'full', minDays: 14 },
  { id: 'cholesterol', mark: 'fewer', minDays: 14 },
  { id: 'vitamins', mark: 'wait', minDays: 14 },
]

/** Invented patients that show how the list sorts. */
export function samplePatients(today: Day): ClinicPatient[] {
  const week = addDays(today, -11)
  const base = { ...emptyCase(), meds, reported: true, seen: true }
  return [
    {
      key: 'rosa',
      name: 'Aling Rosa',
      state: { ...base, prescribedOn: week, purchases: { bp: [{ date: week, tablets: 30 }], diabetes: [{ date: week, tablets: 30 }], cholesterol: [{ date: week, tablets: 14 }], vitamins: [] } },
    },
    {
      key: 'tino',
      name: 'Mang Tino',
      state: { ...base, prescribedOn: addDays(today, -1), unavailable: ['bp'], purchases: { bp: [], diabetes: [{ date: today, tablets: 30 }], cholesterol: [{ date: today, tablets: 30 }], vitamins: [] } },
    },
    { key: 'luz', name: 'Ate Luz', state: { ...emptyCase(), meds, prescribedOn: addDays(today, -3) } },
  ]
}

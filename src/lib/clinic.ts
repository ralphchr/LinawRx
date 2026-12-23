import type { CaseState, Day, MedId } from '../types'
import { RX_DAYS } from '../types'
import { coveredThrough, daysBetween, totalTablets } from './coverage'

export type ClinicGroup = 'urgent' | 'not_started' | 'running_out' | 'not_confirmed' | 'quiet'
export interface ClinicPatient {
  key: string
  name: string
  state: CaseState
}
export interface ClinicRow {
  patient: ClinicPatient
  group: ClinicGroup
  medIds: MedId[]
  runsOut: Day | null
}

const GROUP_ORDER: ClinicGroup[] = ['urgent', 'not_started', 'running_out', 'not_confirmed', 'quiet']

export function classify(
  state: CaseState,
  today: Day,
): { group: ClinicGroup; medIds: MedId[]; runsOut: Day | null } {
  // 'wait' medicines and 'gap_ok' decisions never count as gaps.
  const open = (state.meds ?? [])
    .filter((m) => m.mark !== 'wait' && state.decisions[m.id] !== 'gap_ok')
    .map((m) => m.id)
  const tablets = (id: MedId) => totalTablets(state.purchases[id])
  const none = open.filter((id) => tablets(id) === 0)
  const some = open.filter((id) => tablets(id) > 0 && tablets(id) < RX_DAYS)
  const ends = some
    .map((id) => coveredThrough(state.purchases[id]))
    .filter((d): d is Day => d !== null)
    .sort()
  const runsOut = ends[0] ?? null

  if (state.urgent) {
    return { group: 'urgent', medIds: open.filter((id) => tablets(id) < RX_DAYS), runsOut }
  }
  if (state.reported && none.length > 0) return { group: 'not_started', medIds: none, runsOut }
  if (state.reported && some.length > 0) return { group: 'running_out', medIds: some, runsOut }
  if (!state.reported && state.prescribedOn !== null && daysBetween(state.prescribedOn, today) >= 2) {
    return { group: 'not_confirmed', medIds: [], runsOut: null }
  }
  return { group: 'quiet', medIds: [], runsOut: null }
}

// Missing dates sort last.
function compareDay(a: Day | null, b: Day | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a < b ? -1 : 1
}

export function sortClinic(patients: ClinicPatient[], today: Day): ClinicRow[] {
  return patients
    .map((patient) => ({ patient, ...classify(patient.state, today) }))
    .sort(
      (a, b) =>
        GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) ||
        compareDay(a.runsOut, b.runsOut) ||
        compareDay(a.patient.state.prescribedOn, b.patient.state.prescribedOn),
    )
}

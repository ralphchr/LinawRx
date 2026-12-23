export type MedId = 'diabetes' | 'bp' | 'cholesterol' | 'vitamins'
export type Mark = 'full' | 'fewer' | 'wait'

/** Integer centavos. ₱3.50 is 350. */
export type Centavos = number
/** Calendar date in Asia/Manila, YYYY-MM-DD. */
export type Day = string

/** Array order is the doctor's ranking. minDays only matters when mark is 'fewer'. */
export interface PrescribedMed {
  id: MedId
  mark: Mark
  minDays: number
}

export interface Purchase {
  date: Day
  tablets: number
}

export type ClinicAction = 'contacted' | 'assistance' | 'to_doctor'
export type Decision = 'cheaper_ok' | 'gap_ok'

export type EventBody =
  | { type: 'prescription_saved'; payload: { meds: PrescribedMed[]; date: Day } }
  | {
      type: 'report_sent'
      payload: {
        bought: { id: MedId; tablets: number }[]
        unavailable: MedId[]
        date: Day
        urgent: boolean
      }
    }
  | { type: 'clinic_seen'; payload: Record<string, never> }
  | { type: 'clinic_action'; payload: { action: ClinicAction } }
  | { type: 'doctor_decision'; payload: { medId: MedId; decision: Decision } }
  | { type: 'reset'; payload: Record<string, never> }

export type RoomEvent = EventBody & { id: string; createdAt: string }

export interface CaseState {
  /** Id of the last reset event, or null. Phone drafts from another resetId are stale. */
  resetId: string | null
  meds: PrescribedMed[] | null
  prescribedOn: Day | null
  purchases: Record<MedId, Purchase[]>
  /** From the latest report, minus anything bought since. */
  unavailable: MedId[]
  reported: boolean
  /** True until a clinic action or doctor decision is recorded after the urgent report. */
  urgent: boolean
  seen: boolean
  lastAction: ClinicAction | null
  decisions: Partial<Record<MedId, Decision>>
}

/** Prescription length. Every sample medicine is one tablet a day. */
export const RX_DAYS = 30
export const MED_IDS: readonly MedId[] = ['diabetes', 'bp', 'cholesterol', 'vitamins']

/** A sample medicine's fixed id, or a short random one for a medicine the doctor typed in. */
export type MedId = string
export type SampleMedId = 'diabetes' | 'bp' | 'cholesterol' | 'vitamins'
export type BodyPart = 'heart' | 'kidneys' | 'vessels'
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
  /** The rest is missing on the sample medicines, which are one tablet a day for 30 days. */
  name?: string
  part?: BodyPart | 'none'
  perDay?: number
  days?: number
}

export interface Purchase {
  date: Day
  tablets: number
}

export type ClinicAction = 'contacted' | 'assistance' | 'to_doctor'
export type Decision = 'cheaper_ok' | 'gap_ok'

export type EventBody =
  | { type: 'prescription_saved'; payload: { meds: PrescribedMed[]; date: Day; patient?: string } }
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
  /** Nickname or initials. Missing on the demo. */
  patient: string | null
  prescribedOn: Day | null
  purchases: Partial<Record<MedId, Purchase[]>>
  /** From the latest report, minus anything bought since. */
  unavailable: MedId[]
  reported: boolean
  /** True until a clinic action or doctor decision is recorded after the urgent report. */
  urgent: boolean
  seen: boolean
  lastAction: ClinicAction | null
  decisions: Partial<Record<MedId, Decision>>
}

/** The longest prescription, and the length of every sample one. */
export const RX_DAYS = 30
export const MED_IDS: readonly SampleMedId[] = ['diabetes', 'bp', 'cholesterol', 'vitamins']

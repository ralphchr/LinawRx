import { RX_DAYS, type BodyPart, type Decision, type Mark, type PrescribedMed, type SampleMedId } from './types'

export const MED_NAME: Record<SampleMedId, string> = {
  diabetes: 'Diabetes medicine',
  bp: 'Blood pressure medicine',
  cholesterol: 'Cholesterol medicine',
  vitamins: 'Vitamins',
}

const SAMPLE_PART: Record<SampleMedId, BodyPart | 'none'> = { diabetes: 'kidneys', bp: 'heart', cholesterol: 'vessels', vitamins: 'none' }

/** What the doctor typed, or the sample medicine's name. */
export const nameOf = (m: PrescribedMed, samples = MED_NAME) => m.name ?? samples[m.id as SampleMedId]
export const partOf = (m: PrescribedMed) => m.part ?? SAMPLE_PART[m.id as SampleMedId]
export const lengthOf = (m: PrescribedMed) => m.days ?? RX_DAYS

export const MARK_NAME: Record<Mark, string> = {
  full: 'Buy in full',
  fewer: 'Fewer days OK',
  wait: 'Can wait',
}

export const DECISION_NAME: Record<Decision, string> = {
  cheaper_ok: 'Cheaper option approved',
  gap_ok: 'Marked OK for now',
}

export const STARTING_MEDS: PrescribedMed[] = [
  { id: 'diabetes', mark: 'full', minDays: 14 },
  { id: 'bp', mark: 'full', minDays: 14 },
  { id: 'cholesterol', mark: 'full', minDays: 14 },
  { id: 'vitamins', mark: 'full', minDays: 14 },
]

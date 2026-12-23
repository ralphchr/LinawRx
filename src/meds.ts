import type { Decision, Mark, MedId, PrescribedMed } from './types'

export const MED_NAME: Record<MedId, string> = {
  diabetes: 'Diabetes medicine',
  bp: 'Blood pressure medicine',
  cholesterol: 'Cholesterol medicine',
  vitamins: 'Vitamins',
}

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

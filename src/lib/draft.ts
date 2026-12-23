import type { EventBody, MedId } from '../types'

export type Step = 'meds' | 'budget' | 'plan' | 'bought' | 'review' | 'status'
export type Report = Extract<EventBody, { type: 'report_sent' }>

/** Lives only on this phone. Budget and prices never leave it. */
export interface Draft {
  resetId: string | null
  step: Step
  budget: string
  prices: Partial<Record<MedId, string>>
  unavailable: MedId[]
  bought: Partial<Record<MedId, string>>
  urgent: boolean
  /** Frozen once Send is tapped, so a retry can't create a second purchase. */
  outbox: { id: string; body: Report } | null
}

export const newDraft = (resetId: string | null, step: Step): Draft => ({
  resetId, step, budget: '', prices: {}, unavailable: [], bought: {}, urgent: false, outbox: null,
})

const key = (token: string) => `linawrx:${token}`

export function loadDraft(token: string, resetId: string | null): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(key(token)) ?? 'null') as Draft | null
    return draft && draft.resetId === resetId ? { ...newDraft(resetId, 'meds'), ...draft } : null
  } catch {
    return null
  }
}

export function saveDraft(token: string, draft: Draft) {
  try {
    localStorage.setItem(key(token), JSON.stringify(draft))
  } catch {
    // Storage is full or blocked. The draft still works until the tab closes.
  }
}

import type { CaseState, RoomEvent } from '../types'

export function emptyCase(resetId: string | null = null): CaseState {
  return {
    resetId,
    meds: null,
    patient: null,
    prescribedOn: null,
    purchases: { diabetes: [], bp: [], cholesterol: [], vitamins: [] },
    unavailable: [],
    reported: false,
    urgent: false,
    seen: false,
    lastAction: null,
    decisions: {},
  }
}

export function deriveCase(events: RoomEvent[]): CaseState {
  let start = 0
  let resetId: string | null = null
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].type === 'reset') {
      start = i + 1
      resetId = events[i].id
      break
    }
  }

  const state = emptyCase(resetId)
  for (const e of events.slice(start)) {
    switch (e.type) {
      case 'prescription_saved':
        state.meds = e.payload.meds.map((m) => ({ ...m }))
        state.prescribedOn = e.payload.date
        state.patient = e.payload.patient ?? null
        break
      case 'report_sent': {
        const bought = e.payload.bought.filter((b) => b.tablets > 0)
        for (const b of bought) {
          state.purchases[b.id] = [...(state.purchases[b.id] ?? []), { date: e.payload.date, tablets: b.tablets }]
        }
        state.reported = true
        state.unavailable = e.payload.unavailable.filter((id) => !bought.some((b) => b.id === id))
        state.seen = false
        state.lastAction = null
        state.urgent = state.urgent || e.payload.urgent
        break
      }
      case 'clinic_seen':
        state.seen = true
        break
      case 'clinic_action':
        state.seen = true
        state.lastAction = e.payload.action
        state.urgent = false
        break
      case 'doctor_decision':
        state.seen = true
        state.decisions = { ...state.decisions, [e.payload.medId]: e.payload.decision }
        state.urgent = false
        break
    }
  }
  return state
}

import { useRef, useState } from 'react'
import { sortClinic, type ClinicGroup, type ClinicRow } from '../lib/clinic'
import { coveredThrough, todayManila, totalTablets } from '../lib/coverage'
import { DECISION_NAME, MARK_NAME, MED_NAME } from '../meds'
import { samplePatients } from '../samples'
import { RX_DAYS, type CaseState, type ClinicAction, type EventBody } from '../types'
import { Enter } from '../ui/Enter'
import { dayEn } from '../ui/format'
import { Icon, type IconName } from '../ui/Icon'
import { moveSmoothly, reducedMotion } from '../ui/motion'
import { Strip } from '../ui/Strip'

const GROUP: Record<ClinicGroup, { label: string; icon: IconName }> = {
  urgent: { label: 'Asked for help', icon: 'alert' },
  not_started: { label: 'Not started', icon: 'ring' },
  running_out: { label: 'Running out', icon: 'clock' },
  not_confirmed: { label: 'Not confirmed', icon: 'ring' },
  quiet: { label: 'Nothing needed', icon: 'check' },
}
const ACTIONS: { action: ClinicAction; label: string }[] = [
  { action: 'contacted', label: 'Contacted patient' },
  { action: 'assistance', label: 'Suggested an assistance program' },
  { action: 'to_doctor', label: 'Passed to doctor' },
]

function reason(row: ClinicRow) {
  const names = row.medIds.map((id) => MED_NAME[id]).join(', ')
  if (row.group === 'running_out') return `${names}, until ${row.runsOut ? dayEn(row.runsOut) : 'unknown'}`
  if (row.group === 'not_confirmed') return `Prescribed ${dayEn(row.patient.state.prescribedOn!)}, no answer yet`
  if (row.group === 'quiet') return !row.patient.state.meds ? 'No prescription yet' : row.patient.state.reported ? 'Covered, or marked OK by the doctor' : 'Waiting for the patient’s first report'
  return names || 'Sent a message to the clinic'
}

export function Clinic({ state, send }: { state: CaseState; send: (body: EventBody) => Promise<void> }) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const details = useRef<HTMLElement>(null)
  const today = todayManila()
  const rows = sortClinic([{ key: 'ben', name: 'Lolo Ben', state }, ...samplePatients(today)], today)
  const open = rows.find((r) => r.patient.key === openKey)

  async function run(body: EventBody) {
    setBusy(true)
    setError(false)
    try {
      await send(body)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  function select(row: ClinicRow) {
    const show = () => {
      setOpenKey(row.patient.key)
      setError(false)
    }
    // On a phone the details sit below the list, so travel there instead of swapping in place.
    if (matchMedia('(max-width: 959px)').matches) {
      show()
      requestAnimationFrame(() => {
        details.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })
      })
    } else void moveSmoothly(show)
    if (row.patient.key === 'ben' && state.reported && !state.seen) void run({ type: 'clinic_seen', payload: {} })
  }

  const waiting = rows.filter((r) => r.group !== 'quiet').length
  return (
    <>
      <Enter className="head">
        <h1>{waiting} patients need a follow-up</h1>
        <p className="soft">Requests for help first, then the medicines that run out soonest</p>
      </Enter>
      <Enter className="clinic">
        <ul className="card stack" style={{ gap: 4, padding: 8 }}>
          {rows.map((row) => (
            <li key={row.patient.key} className="travels" style={{ '--as': `p-${row.patient.key}` }}>
              <button className="patient" aria-current={openKey === row.patient.key} onClick={() => select(row)}>
                <span style={{ fontWeight: 500 }}>{row.patient.name}</span>
                <span className={`tag ${row.group}`}><Icon name={GROUP[row.group].icon} />{GROUP[row.group].label}</span>
                <span className="what">{reason(row)}</span>
              </button>
            </li>
          ))}
        </ul>
        <section ref={details} className="card stack wide" style={{ scrollMarginTop: 88 }} aria-live="polite">
          {open ? (
            <Details key={open.patient.key} row={open} live={open.patient.key === 'ben'} busy={busy} error={error} act={(action) => run({ type: 'clinic_action', payload: { action } })} retrySeen={() => select(open)} />
          ) : (
            <p className="soft">Choose a patient to see what they bought and what’s missing</p>
          )}
        </section>
      </Enter>
    </>
  )
}

function Details({ row, live, busy, error, act, retrySeen }: { row: ClinicRow; live: boolean; busy: boolean; error: boolean; act: (a: ClinicAction) => void; retrySeen: () => void }) {
  const { state, name } = row.patient
  return (
    <>
      <div className="row between wrap">
        <h2>{name}</h2>
        <span className={`tag ${row.group}`}><Icon name={GROUP[row.group].icon} />{GROUP[row.group].label}</span>
      </div>
      {live && state.reported && !state.seen && !busy && (
        <div className="note row between wrap"><span>A new report came in</span><button className="btn" onClick={retrySeen}>Mark as seen</button></div>
      )}
      <ul className="rows">
        {(state.meds ?? []).map((m) => {
          const days = Math.min(RX_DAYS, totalTablets(state.purchases[m.id]))
          const through = coveredThrough(state.purchases[m.id])
          const decision = state.decisions[m.id]
          return (
            <li key={m.id} className="stack" style={{ gap: 12 }}>
              <div className="row between wrap" style={{ gap: '0 12px' }}>
                <h3>{MED_NAME[m.id]}</h3>
                <span className="muted">{MARK_NAME[m.mark]}{m.mark === 'fewer' && `, at least ${m.minDays}`}</span>
              </div>
              <Strip days={days} label={`${days} of 30 days bought`} />
              <p className="soft num">
                {state.unavailable.includes(m.id) ? 'Not available at the pharmacy' : !state.reported ? 'No report yet' : through ? `${days} of ${RX_DAYS} days bought, covered through ${dayEn(through)}` : 'Not bought'}
                {decision && days < RX_DAYS && `. ${DECISION_NAME[decision]}`}
              </p>
            </li>
          )
        })}
      </ul>
      {!state.meds && <p className="soft">The doctor hasn’t sent a prescription yet</p>}
      {live ? (
        state.reported && (
          <div className="stack">
            <h3>What did you do?</h3>
            <div className="row wrap">
              {ACTIONS.map((a) => (
                <button key={a.action} className={state.lastAction === a.action ? 'btn on' : 'btn'} aria-pressed={state.lastAction === a.action} disabled={busy} onClick={() => state.lastAction !== a.action && act(a.action)}>
                  {state.lastAction === a.action && <Icon name="check" />}{a.label}
                </button>
              ))}
            </div>
            <p role="status" className={error ? 'bad' : 'muted'}>{error ? 'Not saved yet. Try again.' : 'The patient sees this on their phone. Only the doctor can approve a cheaper option.'}</p>
          </div>
        )
      ) : (
        <p className="muted">Invented patient, shown to demonstrate the list</p>
      )}
    </>
  )
}

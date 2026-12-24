import { useRef, useState, type ReactNode } from 'react'
import { sortClinic, type ClinicGroup, type ClinicPatient, type ClinicRow } from '../lib/clinic'
import { coveredThrough, daysCovered, tabletsNeeded, todayManila, totalTablets } from '../lib/coverage'
import { DECISION_NAME, lengthOf, MARK_NAME, nameOf } from '../meds'
import type { ClinicAction, EventBody } from '../types'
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

function reason({ patient: { state }, group, medIds, runsOut }: ClinicRow) {
  const names = (state.meds ?? []).filter((m) => medIds.includes(m.id)).map((m) => nameOf(m)).join(', ')
  if (group === 'running_out') return runsOut ? `${names}, until ${dayEn(runsOut)}` : `${names}, less than a day`
  if (group === 'not_confirmed') return `Prescribed ${dayEn(state.prescribedOn!)}, no answer yet`
  if (group === 'quiet') return !state.meds ? 'No prescription yet' : state.reported ? 'Covered, or marked OK by the doctor' : 'Waiting for the patient’s first report'
  return names || 'Sent a message to the clinic'
}

interface Props {
  patients: ClinicPatient[]
  send: (key: string, body: EventBody) => Promise<void>
  /** The demo's one working patient. The others only show how the list sorts. */
  only?: string
  /** Where a patient's prescription opens. The demo has its own screen for it. */
  caseHash?: (key: string) => string
  add?: ReactNode
}

export function Clinic({ patients, send, only, caseHash, add }: Props) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const details = useRef<HTMLElement>(null)
  const rows = sortClinic(patients, todayManila())
  const open = rows.find((r) => r.patient.key === openKey)
  const works = (row: ClinicRow) => !only || row.patient.key === only

  async function run(key: string, body: EventBody) {
    setBusy(true)
    setError(false)
    try {
      await send(key, body)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  function select(row: ClinicRow) {
    const { key, state } = row.patient
    const show = () => {
      setOpenKey(key)
      setError(false)
    }
    // On a phone the details sit below the list, so travel there instead of swapping in place.
    if (matchMedia('(max-width: 959px)').matches) {
      show()
      requestAnimationFrame(() => {
        details.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' })
      })
    } else void moveSmoothly(show)
    if (works(row) && state.reported && !state.seen) void run(key, { type: 'clinic_seen', payload: {} })
  }

  const waiting = rows.filter((r) => r.group !== 'quiet').length
  return (
    <>
      <Enter className="head split">
        <div className="stack" style={{ gap: 8 }}>
          <h1>{rows.length === 0 ? 'No patients yet' : waiting === 0 ? 'Nobody needs a follow-up' : waiting === 1 ? '1 patient needs a follow-up' : `${waiting} patients need a follow-up`}</h1>
          <p className="soft">{rows.length === 0 ? 'Add a patient, rank their medicines, then share the link with them' : 'Requests for help first, then the medicines that run out soonest'}</p>
        </div>
        {add}
      </Enter>
      {rows.length > 0 && (
        <Enter className="clinic">
          <ul className="card stack" style={{ gap: 4, padding: 8 }}>
            {rows.map((row) => (
              <li key={row.patient.key} className="travels" style={{ '--as': `p-${row.patient.key}` }}>
                <button className="patient" aria-current={openKey === row.patient.key} onClick={() => select(row)}>
                  <span className="name">{row.patient.name}</span>
                  <span className={`tag ${row.group}`}><Icon name={GROUP[row.group].icon} />{GROUP[row.group].label}</span>
                  <span className="what">{reason(row)}</span>
                </button>
              </li>
            ))}
          </ul>
          <section ref={details} className="card stack wide" aria-live="polite">
            {open ? (
              <Details key={open.patient.key} row={open} live={works(open)} rx={caseHash?.(open.patient.key)} busy={busy} error={error} act={(action) => run(open.patient.key, { type: 'clinic_action', payload: { action } })} retrySeen={() => select(open)} />
            ) : (
              <p className="soft">Choose a patient to see what they bought and what’s missing</p>
            )}
          </section>
        </Enter>
      )}
    </>
  )
}

function Details({ row, live, rx, busy, error, act, retrySeen }: { row: ClinicRow; live: boolean; rx?: string; busy: boolean; error: boolean; act: (a: ClinicAction) => void; retrySeen: () => void }) {
  const { state, name } = row.patient
  return (
    <>
      <div className="row between wrap">
        <h2 className="name">{name}</h2>
        <span className={`tag ${row.group}`}><Icon name={GROUP[row.group].icon} />{GROUP[row.group].label}</span>
      </div>
      {live && state.reported && !state.seen && !busy && (
        <div className="note row between wrap"><span>A new report came in</span><button className="btn" onClick={retrySeen}>Mark as seen</button></div>
      )}
      <ul className="rows">
        {(state.meds ?? []).map((m) => {
          const bought = state.purchases[m.id]
          const [days, all] = [daysCovered(m, bought), lengthOf(m)]
          const through = coveredThrough(bought, m.perDay)
          const decision = state.decisions[m.id]
          return (
            <li key={m.id} className="stack" style={{ gap: 12 }}>
              <div className="row between wrap" style={{ gap: '0 12px' }}>
                <h3 className="name">{nameOf(m)}</h3>
                <span className="muted">{MARK_NAME[m.mark]}{m.mark === 'fewer' && `, at least ${m.minDays}`}</span>
              </div>
              <Strip days={days} of={all} label={`${days} of ${all} days bought`} />
              <p className="soft num">
                {state.unavailable.includes(m.id) ? 'Not available at the pharmacy' : !state.reported ? 'No report yet' : through ? `${days} of ${all} days bought, covered through ${dayEn(through)}` : 'Not bought'}
                {decision && tabletsNeeded(m, totalTablets(bought)) > 0 && `. ${DECISION_NAME[decision]}`}
              </p>
            </li>
          )
        })}
      </ul>
      {!state.meds && <p className="soft">The doctor hasn’t sent a prescription yet</p>}
      {live && state.reported && (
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
      )}
      {rx && <a className="btn" href={rx} style={{ justifySelf: 'start' }}>Open prescription</a>}
      {!live && <p className="muted">Invented patient, shown to demonstrate the list</p>}
    </>
  )
}

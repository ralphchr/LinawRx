import { useState } from 'react'
import { todayManila, totalTablets } from '../lib/coverage'
import { DECISION_NAME, MARK_NAME, MED_NAME, STARTING_MEDS } from '../meds'
import { roomHash } from '../route'
import { RX_DAYS, type CaseState, type Decision, type EventBody, type Mark, type MedId, type PrescribedMed } from '../types'
import { Choice } from '../ui/Choice'
import { Enter } from '../ui/Enter'
import { Icon } from '../ui/Icon'
import { moveSmoothly } from '../ui/motion'
import { QrCode } from '../ui/QrCode'
import { Strip } from '../ui/Strip'

const MARKS = (['full', 'fewer', 'wait'] as Mark[]).map((value) => ({ value, label: MARK_NAME[value] }))

interface Props {
  token: string
  state: CaseState
  send: (body: EventBody) => Promise<void>
}

export function Doctor({ token, state, send }: Props) {
  const [edits, setEdits] = useState<PrescribedMed[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const meds = edits ?? state.meds ?? STARTING_MEDS
  const unsaved = edits !== null || state.meds === null

  async function run(body: EventBody) {
    setBusy(true)
    setError(false)
    try {
      await send(body)
      return true
    } catch {
      setError(true)
      return false
    } finally {
      setBusy(false)
    }
  }

  const change = (id: MedId, patch: Partial<PrescribedMed>) => setEdits(meds.map((m) => (m.id === id ? { ...m, ...patch } : m)))

  // Only "fewer days" shows a slider, so only that choice moves the rows below it.
  function choose(m: PrescribedMed, mark: Mark) {
    if ((mark === 'fewer') === (m.mark === 'fewer')) change(m.id, { mark })
    else void moveSmoothly(() => change(m.id, { mark }))
  }

  function move(i: number, by: -1 | 1) {
    if (!meds[i + by]) return
    const next = [...meds]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    void moveSmoothly(() => setEdits(next))
  }

  async function save() {
    if (await run({ type: 'prescription_saved', payload: { meds, date: todayManila() } })) setEdits(null)
  }

  const gaps = state.reported ? (state.meds ?? []).filter((m) => m.mark !== 'wait' && totalTablets(state.purchases[m.id]) < RX_DAYS) : []

  return (
    <>
      <Enter className="head">
        <h1>Lolo Ben’s prescription</h1>
        <p className="soft">Four sample medicines, one tablet a day for 30 days. Put the most important first.</p>
      </Enter>
      <Enter className="doctor">
        <div className="stack wide">
          {gaps.length > 0 && (
            <section className="card stack" aria-labelledby="gaps">
              <h2 id="gaps">What Lolo Ben is still missing</h2>
              <ul className="rows">
                {gaps.map((m) => (
                  <Gap key={m.id} med={m} days={totalTablets(state.purchases[m.id])} decision={state.decisions[m.id]} busy={busy} decide={(decision) => run({ type: 'doctor_decision', payload: { medId: m.id, decision } })} />
                ))}
              </ul>
            </section>
          )}
          <section className="card stack wide travels panel" style={{ '--as': 'medicines' }} aria-label="Medicines in order">
            <ol className="rows">
              {meds.map((m, i) => (
                <li key={m.id} className="rank travels live" style={{ '--as': `med-${m.id}` }}>
                  <span className="pos num" aria-hidden="true">{i + 1}</span>
                  <h2>{MED_NAME[m.id]}</h2>
                  <div className="row" style={{ gap: 4 }}>
                    <button className="btn icon quiet" aria-disabled={i === 0} aria-label={`Move ${MED_NAME[m.id]} up`} onClick={() => move(i, -1)}><Icon name="up" /></button>
                    <button className="btn icon quiet" aria-disabled={i === meds.length - 1} aria-label={`Move ${MED_NAME[m.id]} down`} onClick={() => move(i, 1)}><Icon name="down" /></button>
                  </div>
                  <Choice name={`mark-${m.id}`} legend={`How to buy ${MED_NAME[m.id]}`} value={m.mark} options={MARKS} onChange={(mark) => choose(m, mark)} />
                  {m.mark === 'fewer' && (
                    <div className="under">
                      <label className="row wrap">
                        <span>At least</span>
                        <input type="range" min={1} max={RX_DAYS} value={m.minDays} onChange={(e) => change(m.id, { minDays: Number(e.target.value) })} style={{ flex: '1 1 160px', maxWidth: 280, accentColor: 'var(--blue)' }} />
                        <output className="num" style={{ minWidth: 64 }}>{m.minDays} days</output>
                      </label>
                      <Strip days={0} min={m.minDays} label={`Minimum ${m.minDays} of 30 days`} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
            <div className="row wrap travels live" style={{ '--as': 'save' }}>
              <button className="btn main" onClick={save} disabled={busy || !unsaved}>{busy ? 'Sending' : state.meds ? 'Send changes to the phone' : 'Send to the phone'}</button>
              <p role="status" className={error ? 'bad' : 'soft'}>{error ? 'Not saved yet. Try again.' : unsaved ? 'Not sent yet' : 'On the patient’s phone'}</p>
            </div>
          </section>
        </div>
        <Side token={token} busy={busy} reset={async () => { if (await run({ type: 'reset', payload: {} })) setEdits(null) }} />
      </Enter>
    </>
  )
}

function Gap({ med, days, decision, busy, decide }: { med: PrescribedMed; days: number; decision?: Decision; busy: boolean; decide: (d: Decision) => void }) {
  return (
    <li className="stack" style={{ gap: 12 }}>
      <div className="row between wrap" style={{ gap: '0 12px' }}>
        <h3>{MED_NAME[med.id]}</h3>
        <span className="soft num">{days} of {RX_DAYS} days bought</span>
      </div>
      <Strip days={days} min={med.mark === 'fewer' ? med.minDays : 0} label={`${days} of 30 days bought`} />
      <div className="row wrap even">
        {(['cheaper_ok', 'gap_ok'] as Decision[]).map((d) => (
          <button key={d} className={decision === d ? 'btn on' : 'btn'} aria-pressed={decision === d} disabled={busy} onClick={() => decision !== d && decide(d)}>
            {decision === d && <Icon name="check" />}
            {decision === d ? DECISION_NAME[d] : d === 'cheaper_ok' ? 'Approve cheaper option' : 'OK for now'}
          </button>
        ))}
      </div>
    </li>
  )
}

function Side({ token, busy, reset }: { token: string; busy: boolean; reset: () => void }) {
  const [copied, setCopied] = useState(false)
  const [asking, setAsking] = useState(false)
  const link = `${location.origin}${location.pathname}${roomHash(token, 'patient')}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <aside className="card stack" aria-labelledby="phone">
      <h2 id="phone">Open it on a phone</h2>
      <QrCode text={link} />
      <p className="soft">Scan to open Lolo Ben’s screen. Anyone with this link can see this demo room.</p>
      <div className="row wrap">
        <button className="btn" onClick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy link'}</button>
        <a className="btn quiet" href={roomHash(token, 'patient')}>Open here</a>
      </div>
      <div className="rows" style={{ borderTop: '1px solid var(--hair)', paddingTop: 16 }}>
        {asking ? (
          <div className="stack">
            <p>Reset clears this demo on every screen, including what the phone hasn’t sent.</p>
            <div className="row">
              <button className="btn" disabled={busy} onClick={() => { setAsking(false); reset() }}>Reset it</button>
              <button className="btn quiet" onClick={() => setAsking(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <button className="btn quiet" style={{ paddingLeft: 0 }} onClick={() => setAsking(true)}><Icon name="refresh" />Reset the demo</button>
        )}
      </div>
    </aside>
  )
}

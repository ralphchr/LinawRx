import { useRef, useState, type FormEvent } from 'react'
import { daysCovered, tabletsNeeded, todayManila, totalTablets } from '../lib/coverage'
import { DECISION_NAME, lengthOf, MARK_NAME, nameOf, STARTING_MEDS } from '../meds'
import { demoHash, linkTo, patientHash } from '../route'
import { RX_DAYS, type CaseState, type Decision, type EventBody, type Mark, type MedId, type PrescribedMed } from '../types'
import { Choice } from '../ui/Choice'
import { CopyLink } from '../ui/CopyLink'
import { Enter } from '../ui/Enter'
import { Icon } from '../ui/Icon'
import { moveSmoothly } from '../ui/motion'
import { QrCode } from '../ui/QrCode'
import { Strip } from '../ui/Strip'

const MARKS = (['full', 'fewer', 'wait'] as Mark[]).map((value) => ({ value, label: MARK_NAME[value] }))
const PARTS: { value: NonNullable<PrescribedMed['part']>; label: string }[] = [
  { value: 'heart', label: 'Heart' },
  { value: 'kidneys', label: 'Kidneys' },
  { value: 'vessels', label: 'Blood vessels' },
  { value: 'none', label: 'None of these' },
]
const PER_DAY = ['1', '2', '3', '4'].map((value) => ({ value, label: value }))
const MAX_MEDS = 12

const blank = (): PrescribedMed => ({ id: crypto.randomUUID().slice(0, 8), mark: 'full', minDays: 14, name: '', part: 'none', perDay: 1, days: RX_DAYS })
const tidy = (text: string) => text.trim().replace(/\s+/g, ' ')
const plural = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`

interface Props {
  token: string
  state: CaseState
  send: (body: EventBody) => Promise<void>
  /** A real patient of a clinic. Missing on the demo, which has four fixed medicines. */
  clinic?: { list: string; remove: () => Promise<void> }
}

export function Doctor({ token, state, send, clinic }: Props) {
  const [edits, setEdits] = useState<PrescribedMed[] | null>(null)
  const [typedName, setTypedName] = useState<string | null>(null)
  const [form, setForm] = useState<PrescribedMed | null>(() => (clinic && !state.meds ? blank() : null))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const meds = edits ?? state.meds ?? (clinic ? [] : STARTING_MEDS)
  const patient = typedName ?? state.patient ?? ''
  const who = clinic ? state.patient : 'Lolo Ben'
  const unsaved = edits !== null || typedName !== null || state.meds === null
  const missing = !clinic ? null : form ? 'Finish the medicine first' : !meds.length ? 'Add a medicine first' : !tidy(patient) ? 'Add the patient’s nickname first' : null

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

  function closeForm(next?: PrescribedMed[]) {
    void moveSmoothly(() => {
      if (next) setEdits(next)
      setForm(null)
    }).then(() => addButton.current?.focus({ preventScroll: true }))
  }

  const isNew = form !== null && !meds.some((m) => m.id === form.id)
  const keep = (med: PrescribedMed) => closeForm(isNew ? [...meds, med] : meds.map((m) => (m.id === med.id ? med : m)))

  async function save() {
    const date = todayManila()
    if (await run({ type: 'prescription_saved', payload: clinic ? { meds, date, patient: tidy(patient) } : { meds, date } })) {
      setEdits(null)
      setTypedName(null)
    }
  }

  const gaps = state.reported ? (state.meds ?? []).filter((m) => m.mark !== 'wait' && tabletsNeeded(m, totalTablets(state.purchases[m.id])) > 0) : []

  return (
    <>
      <Enter className="head">
        {clinic && <a className="btn quiet uplink" href={clinic.list}><Icon name="back" />All patients</a>}
        <h1 className="name">{who ? `${who}’s prescription` : 'New patient'}</h1>
        <p className="soft">{clinic ? 'Put the most important medicine first. The patient’s phone follows this order.' : 'Four sample medicines, one tablet a day for 30 days. Put the most important first.'}</p>
      </Enter>
      <Enter className="doctor">
        <div className="stack wide">
          {gaps.length > 0 && (
            <section className="card stack" aria-labelledby="gaps">
              <h2 id="gaps" className="name">What {who} is still missing</h2>
              <ul className="rows">
                {gaps.map((m) => (
                  <Gap key={m.id} med={m} days={daysCovered(m, state.purchases[m.id])} decision={state.decisions[m.id]} busy={busy} decide={(decision) => run({ type: 'doctor_decision', payload: { medId: m.id, decision } })} />
                ))}
              </ul>
            </section>
          )}
          <section className="card stack wide travels panel" style={{ '--as': 'medicines' }} aria-label="Medicines in order">
            {clinic && (
              <div className="field">
                <label htmlFor="patient" style={{ fontWeight: 500 }}>Patient’s nickname or initials</label>
                <input id="patient" className="text" autoComplete="off" maxLength={40} value={patient} onChange={(e) => setTypedName(e.target.value)} aria-describedby="patient-hint" />
                <p id="patient-hint" className="muted">Don’t use a full name. Your clinic only needs to recognize them.</p>
              </div>
            )}
            {meds.length > 0 && (
              <ol className="rows">
                {meds.map((m, i) => (
                  <li key={m.id} className={form?.id === m.id ? 'travels live' : clinic ? 'rank travels live edits' : 'rank travels live'} style={{ '--as': `med-${m.id}` }}>
                    {form?.id === m.id ? (
                      <MedForm med={form} focus save={keep} cancel={() => closeForm()} remove={() => closeForm(meds.filter((x) => x.id !== m.id))} />
                    ) : (
                      <>
                        <span className="pos num" aria-hidden="true">{i + 1}</span>
                        <div>
                          <h2 className="name">{nameOf(m)}</h2>
                          {m.perDay && <p className="muted num">{m.perDay} a day, {plural(lengthOf(m), 'day')}</p>}
                        </div>
                        <div className="row" style={{ gap: 4 }}>
                          {clinic && <button className="btn icon quiet" disabled={form !== null} aria-label={`Edit ${nameOf(m)}`} onClick={() => void moveSmoothly(() => setForm(m))}><Icon name="edit" /></button>}
                          <button className="btn icon quiet" aria-disabled={i === 0} aria-label={`Move ${nameOf(m)} up`} onClick={() => move(i, -1)}><Icon name="up" /></button>
                          <button className="btn icon quiet" aria-disabled={i === meds.length - 1} aria-label={`Move ${nameOf(m)} down`} onClick={() => move(i, 1)}><Icon name="down" /></button>
                        </div>
                        <Choice name={`mark-${m.id}`} legend={`How to buy ${nameOf(m)}`} value={m.mark} options={MARKS} onChange={(mark) => choose(m, mark)} />
                        {m.mark === 'fewer' && (
                          <div className="under">
                            <Days label="At least" value={m.minDays} max={lengthOf(m)} onChange={(minDays) => change(m.id, { minDays })} />
                            <Strip days={0} of={lengthOf(m)} min={m.minDays} label={`Minimum ${m.minDays} of ${lengthOf(m)} days`} />
                          </div>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {isNew && <MedForm med={form} focus={meds.length > 0} save={keep} cancel={meds.length > 0 ? () => closeForm() : undefined} />}
            {clinic && !form && meds.length < MAX_MEDS && (
              <button ref={addButton} className="btn travels live" style={{ '--as': 'add', justifySelf: 'start' }} onClick={() => void moveSmoothly(() => setForm(blank()))}><Icon name="plus" />Add a medicine</button>
            )}
            <div className="row wrap travels live" style={{ '--as': 'save' }}>
              <button className="btn main" onClick={save} disabled={busy || !unsaved || missing !== null}>{busy ? 'Sending' : state.meds ? 'Send changes to the phone' : clinic ? 'Save and get the patient’s link' : 'Send to the phone'}</button>
              <p role="status" className={error ? 'bad' : 'soft'}>{error ? 'Not saved yet. Try again.' : missing ?? (unsaved ? 'Not sent yet' : clinic ? 'Saved to the patient’s link' : 'On the patient’s phone')}</p>
            </div>
          </section>
        </div>
        {clinic && !state.meds ? (
          <aside className="card stack">
            <h2>The patient’s link</h2>
            <p className="soft">It shows here once you save. The patient scans it to see their medicines in your order, without an account.</p>
          </aside>
        ) : (
          <Side
            who={who ?? 'the patient'}
            hash={clinic ? patientHash(token) : demoHash(token, 'patient')}
            note={clinic ? 'Anyone with this link can read the prescription and send a report, but not change it.' : 'Anyone with this link can see this demo.'}
            busy={busy}
            wipe={
              clinic
                ? {
                    ask: 'Delete this patient',
                    warning: 'This deletes the prescription and every report for good, and the patient’s link stops working.',
                    yes: 'Delete for good',
                    run: async () => {
                      setBusy(true)
                      setError(false)
                      try {
                        await clinic.remove()
                        location.hash = clinic.list
                      } catch {
                        setError(true)
                        setBusy(false)
                      }
                    },
                  }
                : {
                    ask: 'Reset the demo',
                    warning: 'Reset clears this demo on every screen, including what the phone hasn’t sent.',
                    yes: 'Reset it',
                    run: async () => {
                      if (await run({ type: 'reset', payload: {} })) setEdits(null)
                    },
                  }
            }
          />
        )}
      </Enter>
    </>
  )
}

function Days({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (days: number) => void }) {
  return (
    <label className="row wrap">
      <span>{label}</span>
      <input type="range" min={1} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ flex: '1 1 120px', maxWidth: 280, accentColor: 'var(--blue)' }} />
      <output className="num" style={{ minWidth: 64 }}>{plural(value, 'day')}</output>
    </label>
  )
}

function MedForm({ med, focus, save, cancel, remove }: { med: PrescribedMed; focus: boolean; save: (m: PrescribedMed) => void; cancel?: () => void; remove?: () => void }) {
  const [m, setM] = useState(med)
  const [checked, setChecked] = useState(false)
  const name = tidy(m.name ?? '')
  const days = lengthOf(m)
  const bad = checked && !name

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (name) return save({ ...m, name, minDays: Math.min(m.minDays, days) })
    setChecked(true)
    e.currentTarget.querySelector('input')?.focus()
  }

  return (
    <form className="stack medform" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="med-name" style={{ fontWeight: 500 }}>Medicine and strength</label>
        <input id="med-name" className="text" autoFocus={focus} autoComplete="off" maxLength={60} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} aria-invalid={bad} aria-describedby="med-hint" />
        <p id="med-hint" className={bad ? 'bad' : 'muted'}>{bad ? 'Enter the medicine’s name' : 'Tablets or capsules only, for example Losartan 50 mg'}</p>
      </div>
      <div className="field">
        <p style={{ fontWeight: 500 }}>Helps protect</p>
        <Choice name="part" legend="Helps protect" value={m.part ?? 'none'} options={PARTS} onChange={(part) => setM({ ...m, part })} />
      </div>
      <div className="field">
        <p style={{ fontWeight: 500 }}>Tablets a day</p>
        <Choice name="per-day" legend="Tablets a day" value={String(m.perDay ?? 1)} options={PER_DAY} onChange={(v) => setM({ ...m, perDay: Number(v) })} />
      </div>
      <Days label="For" value={days} max={RX_DAYS} onChange={(d) => setM({ ...m, days: d })} />
      <div className="row wrap">
        <button className="btn on">{remove ? 'Keep changes' : 'Add to the list'}</button>
        {cancel && <button type="button" className="btn quiet" onClick={cancel}>Cancel</button>}
        {remove && <button type="button" className="btn quiet danger" onClick={remove}>Remove medicine</button>}
      </div>
    </form>
  )
}

function Gap({ med, days, decision, busy, decide }: { med: PrescribedMed; days: number; decision?: Decision; busy: boolean; decide: (d: Decision) => void }) {
  const all = lengthOf(med)
  return (
    <li className="stack" style={{ gap: 12 }}>
      <div className="row between wrap" style={{ gap: '0 12px' }}>
        <h3 className="name">{nameOf(med)}</h3>
        <span className="soft num">{days} of {all} days bought</span>
      </div>
      <Strip days={days} of={all} min={med.mark === 'fewer' ? med.minDays : 0} label={`${days} of ${all} days bought`} />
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

interface SideProps {
  who: string
  hash: string
  note: string
  busy: boolean
  wipe: { ask: string; warning: string; yes: string; run: () => void }
}

function Side({ who, hash, note, busy, wipe }: SideProps) {
  const [asking, setAsking] = useState(false)
  const link = linkTo(hash)
  return (
    <aside className="card stack" aria-labelledby="phone">
      <h2 id="phone">Open it on a phone</h2>
      <QrCode text={link} />
      <p className="soft name">Scan to open {who}’s screen. {note}</p>
      <div className="row wrap">
        <CopyLink link={link} label="Copy link" />
        <a className="btn quiet" href={hash}>Open here</a>
      </div>
      <div className="rows" style={{ borderTop: '1px solid var(--hair)', paddingTop: 16 }}>
        {asking ? (
          <div className="stack">
            <p>{wipe.warning}</p>
            <div className="row wrap">
              <button className="btn" disabled={busy} onClick={() => { setAsking(false); wipe.run() }}>{wipe.yes}</button>
              <button className="btn quiet" onClick={() => setAsking(false)}>Keep it</button>
            </div>
          </div>
        ) : (
          <button className="btn quiet" style={{ paddingLeft: 0 }} onClick={() => setAsking(true)}>{wipe.ask}</button>
        )}
      </div>
    </aside>
  )
}

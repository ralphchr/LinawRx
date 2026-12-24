import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { BodyView } from '../body/BodyView'
import { useCopy } from '../copy'
import { suggest, type SuggestionLine } from '../lib/budget'
import { coveredThrough, daysCovered, tabletsNeeded, todayManila, totalTablets } from '../lib/coverage'
import { loadDraft, newDraft, saveDraft, type Draft, type Report } from '../lib/draft'
import { formatPeso, parsePeso } from '../lib/money'
import { lengthOf, nameOf, partOf } from '../meds'
import type { CaseState, Centavos, EventBody, MedId, PrescribedMed, RoomEvent } from '../types'
import { Enter } from '../ui/Enter'
import { Icon } from '../ui/Icon'
import { lens } from '../ui/lens'
import { goTo, type Side } from '../ui/motion'
import { Strip } from '../ui/Strip'

const MAX_TABLETS = 120

type Go = (p: Partial<Draft>, side?: Side) => void

interface Props {
  token: string
  state: CaseState
  events: RoomEvent[]
  send: (body: EventBody, id?: string) => Promise<void>
}

export function Patient({ token, state, events, send }: Props) {
  const T = useCopy()
  const [draft, setDraft] = useState<Draft>(() => loadDraft(token, state.resetId) ?? newDraft(state.resetId, state.reported ? 'status' : 'meds'))
  const [sending, setSending] = useState<'idle' | 'busy' | 'failed'>(draft.outbox ? 'failed' : 'idle')
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }))
  const go: Go = (p, side = 'forward') => goTo(() => patch(p), side)
  const top = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const finished = useRef<string | null>(null)

  useEffect(() => saveDraft(token, draft), [token, draft])

  // A send can succeed even when its reply is lost. If the report is in the room, it arrived.
  const arrived = draft.outbox !== null && events.some((e) => e.id === draft.outbox!.id)
  function finish(id: string) {
    if (finished.current === id) return
    finished.current = id
    goTo(() => {
      setSending('idle')
      setDraft((d) => newDraft(d.resetId, 'status'))
    }, 'forward')
  }
  useEffect(() => {
    if (arrived) finish(draft.outbox!.id)
  }, [arrived])

  useLayoutEffect(() => {
    if (first.current) first.current = false
    else {
      scrollTo({ top: 0 })
      top.current?.querySelector('h1')?.focus({ preventScroll: true })
    }
  }, [draft.step])

  if (!state.meds) {
    return (
      <Enter className="head">
        <h1>{T.waitingTitle}</h1>
        <p className="soft">{T.waiting}</p>
      </Enter>
    )
  }

  const meds = state.meds
  const owned = Object.fromEntries(meds.map((m) => [m.id, totalTablets(state.purchases[m.id])])) as Record<MedId, number>
  const prices = Object.fromEntries(meds.map((m) => [m.id, parsePeso(draft.prices[m.id] ?? '') ?? undefined])) as Partial<Record<MedId, Centavos>>

  function report(): Report {
    const bought = meds.map((m) => ({ id: m.id, tablets: Number(draft.bought[m.id] || 0) })).filter((b) => b.tablets > 0)
    return {
      type: 'report_sent',
      payload: { bought, unavailable: draft.unavailable.filter((id) => !bought.some((b) => b.id === id)), date: todayManila(), urgent: draft.urgent },
    }
  }

  async function deliver() {
    const outbox = draft.outbox ?? { id: crypto.randomUUID(), body: report() }
    patch({ outbox })
    setSending('busy')
    try {
      await send(outbox.body, outbox.id)
      finish(outbox.id)
    } catch {
      setSending('failed')
    }
  }

  const newTrip = () => go(newDraft(state.resetId, 'budget'))
  const screen = {
    meds: () => <Meds meds={meds} patient={state.patient} next={() => go({ step: 'budget' })} />,
    budget: () => <Budget draft={draft} meds={meds.filter((m) => tabletsNeeded(m, owned[m.id]) > 0)} prices={prices} patch={patch} back={() => go({ step: state.reported ? 'status' : 'meds' }, 'back')} next={() => go({ step: 'plan' })} />,
    plan: () => <Plan draft={draft} meds={meds} prices={prices} owned={owned} go={go} />,
    bought: () => <Bought draft={draft} meds={meds} patch={patch} go={go} />,
    review: () => <Review body={draft.outbox?.body ?? report()} meds={meds} sending={sending} locked={draft.outbox !== null} back={() => go({ step: draft.urgent ? 'plan' : 'bought' }, 'back')} deliver={deliver} />,
    status: () => <Status state={state} meds={meds} events={events} newTrip={newTrip} />,
  }[draft.step]

  return (
    <div ref={top}>
      <Enter key={draft.step} className="stack wide">
        {screen()}
        <p className="note" style={{ fontSize: 16 }}>{T.safety}</p>
      </Enter>
    </div>
  )
}

const Title = ({ children, lead }: { children: ReactNode; lead?: string }) => (
  <div className="stack" style={{ gap: 8 }}>
    <h1 tabIndex={-1} style={{ outline: 0 }}>{children}</h1>
    {lead && <p className="soft name">{lead}</p>}
  </div>
)

function Dock({ back, children }: { back?: () => void; children: ReactNode }) {
  const T = useCopy()
  return (
    <>
      <div className="ribs edge foot" />
      <div className="dock bar" ref={lens}>
        {back && <button type="button" className="btn icon" style={{ width: 56 }} onClick={back} aria-label={T.back}><Icon name="back" /></button>}
        {children}
      </div>
    </>
  )
}

function Meds({ meds, patient, next }: { meds: PrescribedMed[]; patient: string | null; next: () => void }) {
  const T = useCopy()
  const [picked, setPicked] = useState<MedId>(meds[0].id)
  // The doctor may have just removed the picked one.
  const part = partOf(meds.find((m) => m.id === picked) ?? meds[0])
  return (
    <>
      <Title lead={patient ? T.medsFor(patient) : T.medsLead}>{T.medsTitle}</Title>
      <section className="card stack">
        <BodyView part={part === 'none' ? null : part} label={`${T.bodyLabel}. ${T.helps[part]}`} helps={T.helps[part]} />
        <ol className="stack" style={{ gap: 4 }}>
          {meds.map((m, i) => (
            <li key={m.id}>
              <button className="pick" aria-pressed={picked === m.id} onClick={() => setPicked(m.id)}>
                <span className="pos num">{i + 1}</span>
                <span className="name" style={{ fontWeight: 500 }}>{nameOf(m, T.med)}</span>
                <span className="soft" style={{ fontSize: 16 }}>{T.mark[m.mark]}{m.perDay && <><br />{T.dose(m.perDay, lengthOf(m))}</>}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <Dock><button className="btn main" onClick={next}>{T.toBudget}</button></Dock>
    </>
  )
}

function Money({ id, label, value, onChange, large, disabled, error, children }: { id: string; label: ReactNode; value: string; onChange: (v: string) => void; large?: boolean; disabled?: boolean; error?: string; children?: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id} className={large ? 'sr' : 'name'} style={{ fontWeight: 500 }}>{label}</label>
      <div className="row" style={{ gap: 8 }}>
        <div className={large ? 'money large' : 'money'}>
          <span aria-hidden="true">₱</span>
          <input id={id} inputMode="decimal" autoComplete="off" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} />
        </div>
        {children}
      </div>
      {error && <p id={`${id}-error`} className="bad" style={{ fontSize: 16 }}>{error}</p>}
    </div>
  )
}

function Budget({ draft, meds, prices, patch, back, next }: { draft: Draft; meds: PrescribedMed[]; prices: Partial<Record<MedId, Centavos>>; patch: (p: Partial<Draft>) => void; back: () => void; next: () => void }) {
  const T = useCopy()
  const [checked, setChecked] = useState(false)
  const badBudget = parsePeso(draft.budget) === null
  const badPrice = (id: MedId) => !draft.unavailable.includes(id) && !prices[id]

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!badBudget && !meds.some((m) => badPrice(m.id))) return next()
    setChecked(true)
    const form = e.currentTarget
    requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }

  const toggle = (id: MedId) => patch({ unavailable: draft.unavailable.includes(id) ? draft.unavailable.filter((x) => x !== id) : [...draft.unavailable, id] })

  return (
    <>
      <form id="budget-form" className="stack wide" onSubmit={submit} noValidate>
      <Title>{T.budgetTitle}</Title>
      <Money large id="budget" label={T.budget} value={draft.budget} onChange={(budget) => patch({ budget })} error={checked && badBudget ? T.badBudget : undefined} />
      <section className="card stack">
        <div>
          <h2>{T.pricesTitle}</h2>
          <p className="soft" style={{ fontSize: 16 }}>{T.pricesLead}</p>
        </div>
        <ul className="rows">
          {meds.map((m) => {
            const out = draft.unavailable.includes(m.id)
            return (
              <li key={m.id}>
                <Money id={`price-${m.id}`} label={<>{nameOf(m, T.med)}<span className="sr">, {T.perTablet}</span></>} value={out ? '' : draft.prices[m.id] ?? ''} disabled={out} onChange={(v) => patch({ prices: { ...draft.prices, [m.id]: v } })} error={checked && badPrice(m.id) ? T.badPrice : undefined}>
                  <button type="button" className={out ? 'btn on' : 'btn'} aria-pressed={out} onClick={() => toggle(m.id)} aria-label={`${T.unavailable}: ${nameOf(m, T.med)}`}>
                    {out && <Icon name="check" />}{T.unavailable}
                  </button>
                </Money>
              </li>
            )
          })}
        </ul>
      </section>
      </form>
      <Dock back={back}><button className="btn main" form="budget-form">{T.toPlan}</button></Dock>
    </>
  )
}

function Plan({ draft, meds, prices, owned, go }: { draft: Draft; meds: PrescribedMed[]; prices: Partial<Record<MedId, Centavos>>; owned: Record<MedId, number>; go: Go }) {
  const T = useCopy()
  const budget = parsePeso(draft.budget)
  const plan = budget === null ? null : suggest(meds, budget, prices, draft.unavailable, owned)
  const back = () => go({ step: 'budget' }, 'back')

  if (!plan || plan.kind === 'incomplete') {
    return (
      <>
        <Title lead={T.badPrice}>{T.pricesTitle}</Title>
        <Dock><button className="btn main" onClick={back}>{T.back}</button></Dock>
      </>
    )
  }

  if (plan.kind === 'short') {
    return (
      <>
        <Title lead={T.short(formatPeso(plan.missingAmount))}>{T.shortTitle}</Title>
        <p className="note" style={{ fontWeight: 500 }}>{T.pharmacist}</p>
        <div className="stack">
          <button className="btn" onClick={back}>{T.askGeneric}</button>
          <button className="btn quiet" onClick={() => go({ bought: {}, urgent: false, step: 'bought' })}>{T.recordAnyway}</button>
        </div>
        <Dock back={back}><button className="btn main" onClick={() => go({ bought: {}, urgent: true, step: 'review' })}>{T.messageClinic}</button></Dock>
      </>
    )
  }

  const buy = () => go({ bought: Object.fromEntries(plan.lines.map((l) => [l.id, String(l.tablets)])), urgent: false, step: 'bought' })
  return (
    <>
      <section className="hero">
        <h1 tabIndex={-1} style={{ outline: 0, fontSize: 18, lineHeight: 1.4, letterSpacing: 0 }}>{T.planTitle}</h1>
        <p className="big num" style={{ margin: '8px 0' }}>{formatPeso(plan.total)}</p>
        <p className="dim num">{T.left(formatPeso(plan.left))}</p>
        <ul style={{ marginTop: 8 }}>
          {plan.lines.map((l, i) => <PlanLine key={l.id} line={l} med={meds[i]} owned={owned[l.id]} />)}
        </ul>
      </section>
      <button className="btn" onClick={() => go({ bought: {}, urgent: true, step: 'review' })}>{T.messageClinic}</button>
      <Dock back={back}><button className="btn main" onClick={buy}>{T.didBuy}</button></Dock>
    </>
  )
}

function PlanLine({ line, med, owned }: { line: SuggestionLine; med: PrescribedMed; owned: number }) {
  const T = useCopy()
  const days = daysCovered(med, [{ date: todayManila(), tablets: owned + line.tablets }])
  return (
    <li className="stack" style={{ gap: 8 }}>
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <h2 className="name" style={{ fontSize: 18 }}>{nameOf(med, T.med)}</h2>
        {line.tablets > 0 && <span className="num" style={{ whiteSpace: 'nowrap' }}>{formatPeso(line.cost)}</span>}
      </div>
      {days > 0 && <Strip light days={days} of={lengthOf(med)} label={T.daysCovered(days, lengthOf(med))} />}
      <p className="dim num" style={{ fontSize: 16 }}>{line.tablets > 0 ? `${T.tablets(line.tablets)}, ${T.note[line.note].toLowerCase()}` : T.note[line.note]}</p>
    </li>
  )
}

function Bought({ draft, meds, patch, go }: { draft: Draft; meds: PrescribedMed[]; patch: (p: Partial<Draft>) => void; go: Go }) {
  const T = useCopy()
  const valid = (v: string) => /^\d{0,3}$/.test(v) && Number(v) <= MAX_TABLETS
  const set = (id: MedId, v: string) => patch({ bought: { ...draft.bought, [id]: v } })
  const allValid = meds.every((m) => valid(draft.bought[m.id] ?? ''))
  return (
    <>
      <Title lead={T.boughtLead}>{T.boughtTitle}</Title>
      <section className="card">
        <ul className="rows">
          {meds.map((m) => {
            const v = draft.bought[m.id] ?? ''
            const step = (by: number) => set(m.id, String(Math.min(MAX_TABLETS, Math.max(0, (Number(v) || 0) + by))))
            return (
              <li key={m.id} className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>
                  <label htmlFor={`n-${m.id}`} className="name" style={{ flex: 1, fontWeight: 500, lineHeight: 1.3 }}>{nameOf(m, T.med)}</label>
                  <button className="btn icon" style={{ fontSize: 24 }} onClick={() => step(-1)} aria-label={`${T.less}: ${nameOf(m, T.med)}`}>−</button>
                  <div className="money" style={{ flex: '0 0 72px', paddingLeft: 0 }}>
                    <input id={`n-${m.id}`} inputMode="numeric" autoComplete="off" placeholder="0" value={v} onChange={(e) => set(m.id, e.target.value.trim())} aria-invalid={!valid(v)} style={{ textAlign: 'center', paddingInline: 0 }} />
                  </div>
                  <button className="btn icon" style={{ fontSize: 24 }} onClick={() => step(1)} aria-label={`${T.more}: ${nameOf(m, T.med)}`}>+</button>
                </div>
                {!valid(v) && <p className="bad" style={{ fontSize: 16 }}>{T.badTablets}</p>}
              </li>
            )
          })}
        </ul>
      </section>
      <Dock back={() => go({ step: 'plan' }, 'back')}><button className="btn main" disabled={!allValid} onClick={() => go({ step: 'review' })}>{T.toReview}</button></Dock>
    </>
  )
}

function Review({ body, meds, sending, locked, back, deliver }: { body: Report; meds: PrescribedMed[]; sending: 'idle' | 'busy' | 'failed'; locked: boolean; back: () => void; deliver: () => void }) {
  const T = useCopy()
  const { bought, unavailable, date, urgent } = body.payload
  const lines = meds.filter((m) => bought.some((b) => b.id === m.id) || unavailable.includes(m.id))
  return (
    <>
      <Title>{T.reviewTitle}</Title>
      <section className="card stack">
        {urgent && <p className="note alert" style={{ fontWeight: 500 }}>{T.urgent}</p>}
        <p className="soft">{bought.length ? T.boughtOn(T.day(date)) : T.nothing}</p>
        {lines.length > 0 && (
          <ul className="rows">
            {lines.map((m) => {
              const b = bought.find((x) => x.id === m.id)
              return (
                <li key={m.id} className="row between">
                  <span className="name" style={{ fontWeight: 500 }}>{nameOf(m, T.med)}</span>
                  <span className="num soft" style={{ whiteSpace: 'nowrap' }}>{b ? T.tablets(b.tablets) : T.note.unavailable}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <p className="soft">{T.notSent}</p>
      <p role="alert" className="bad">{sending === 'failed' ? T.failed : ''}</p>
      <Dock back={locked ? undefined : back}>
        <button className="btn main" disabled={sending === 'busy'} onClick={deliver}>{sending === 'busy' ? T.sending : sending === 'failed' ? T.retry : T.send}</button>
      </Dock>
    </>
  )
}

function Status({ state, meds, events, newTrip }: { state: CaseState; meds: PrescribedMed[]; events: RoomEvent[]; newTrip: () => void }) {
  const T = useCopy()
  const short = (m: PrescribedMed) => tabletsNeeded(m, totalTablets(state.purchases[m.id])) > 0
  const cheaper = meds.filter((m) => state.decisions[m.id] === 'cheaper_ok' && short(m))
  const steps = [
    { label: state.reported ? T.sent : T.notYetSent, done: state.reported },
    { label: state.seen ? T.seen : T.notSeen, done: state.seen },
    ...(state.lastAction ? [{ label: T.action[state.lastAction], done: true }] : []),
  ]
  return (
    <>
      <Title>{T.statusTitle}</Title>
      {cheaper.map((m) => <p key={`${m.id}-${events.length}`} className="note name" role="status" style={{ fontWeight: 500 }}>{T.cheaper(m.name ?? nameOf(m, T.med).toLowerCase())}</p>)}
      <section className="card">
        <ul className="rows">
          {meds.map((m) => {
            const [days, all] = [daysCovered(m, state.purchases[m.id]), lengthOf(m)]
            const through = coveredThrough(state.purchases[m.id], m.perDay)
            return (
              <li key={m.id} className="stack" style={{ gap: 8 }}>
                <h2 className="name" style={{ fontSize: 18 }}>{nameOf(m, T.med)}</h2>
                <Strip days={days} of={all} label={T.daysCovered(days, all)} />
                <p className="soft" style={{ fontSize: 16 }}>{through ? T.through(T.day(through)) : state.unavailable.includes(m.id) ? T.note.unavailable : T.noTablets}</p>
                {state.decisions[m.id] === 'gap_ok' && short(m) && <p style={{ fontSize: 16, color: 'var(--good)', fontWeight: 500 }}>{T.gapOk}</p>}
              </li>
            )
          })}
        </ul>
      </section>
      <section className="card stack">
        <div role="status">
          <ol className="track">
            {steps.map((s) => <li key={s.label} className={s.done ? 'done' : undefined}><Icon name={s.done ? 'check' : 'ring'} />{s.label}</li>)}
          </ol>
        </div>
        <p className="muted" style={{ fontSize: 16 }}>{T.countNote}</p>
      </section>
      <Dock><button className="btn main" onClick={newTrip}>{cheaper.length ? T.newPrice : T.again}</button></Dock>
    </>
  )
}

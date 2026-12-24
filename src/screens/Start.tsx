import { useState } from 'react'
import { createClinic, createRoom, isConfigured, rememberedClinic } from '../lib/room'
import { clinicHash, demoHash } from '../route'
import { Enter } from '../ui/Enter'
import { Strip } from '../ui/Strip'

const EXAMPLE = [
  { name: 'Diabetes medicine', days: 30, cost: '₱90' },
  { name: 'Blood pressure medicine', days: 30, cost: '₱150' },
  { name: 'Cholesterol medicine', days: 21, cost: '₱252' },
  { name: 'Vitamins', days: 0, cost: 'Not this time' },
]

export function Start() {
  const [state, setState] = useState<'idle' | 'clinic' | 'demo' | 'failed'>('idle')
  const [clinic] = useState(rememberedClinic)
  const busy = !isConfigured || state === 'clinic' || state === 'demo'

  async function open(what: 'clinic' | 'demo') {
    setState(what)
    try {
      location.hash = what === 'demo' ? demoHash(await createRoom(), 'doctor') : clinicHash(clinic ?? (await createClinic()))
    } catch {
      setState('failed')
    }
  }

  return (
    <Enter className="start">
      <div className="stack wide">
        <h1>₱500 in hand, a ₱900 prescription. What gets bought first?</h1>
        <p className="lead">LinawRx follows the doctor’s ranking, suggests what the budget can cover, and shows the clinic what the patient still needs.</p>
        <div className="stack" style={{ gap: 12 }}>
          <div className="row wrap">
            <button className="btn main" onClick={() => open('clinic')} disabled={busy}>
              {state === 'clinic' ? 'Opening' : clinic ? 'Open your clinic' : 'Set up your clinic'}
            </button>
            <button className="btn" onClick={() => open('demo')} disabled={busy}>{state === 'demo' ? 'Opening' : 'Try the demo'}</button>
          </div>
          <p className="soft">No sign-up. The demo comes with an invented patient, Lolo Ben.</p>
        </div>
        <p role="alert" className="bad">
          {!isConfigured ? 'The database isn’t connected yet' : state === 'failed' ? 'That didn’t open. Check the connection and try again.' : ''}
        </p>
      </div>
      <section className="hero" aria-label="Example suggestion for Lolo Ben">
        <div className="row between">
          <p className="dim">Example: Lolo Ben’s budget</p>
          <p className="dim num">₱8 left</p>
        </div>
        <p className="big num" style={{ margin: '8px 0 12px' }}>₱500</p>
        <ul>
          {EXAMPLE.map((m) => (
            <li key={m.name} className="stack" style={{ gap: 12 }}>
              <div className="row between">
                <h2 style={{ fontSize: 16 }}>{m.name}</h2>
                <span className="num">{m.cost}</span>
              </div>
              <div className="row between">
                <Strip light days={m.days} label={`${m.days} of 30 days covered`} />
                <span className="dim num" style={{ whiteSpace: 'nowrap' }} aria-hidden="true">{m.days} days</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Enter>
  )
}

import { useState } from 'react'
import { Icon } from '../ui'
import { myGroups } from '../lib/model'
import { isoDate } from '../lib/seed'
import { isSignedIn } from '../lib/mode'
import type { P } from './common'

const GOALS = [30, 50, 80]

export default function Onboarding({ s, a, open, notify, go }: P) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [target, setTarget] = useState<number | null>(50)
  const [err, setErr] = useState('')
  const groups = myGroups(s)

  function finish() { a.finishOnboarding(); notify('You’re set up'); go('home') }
  function saveGoal() {
    if (target) {
      const n = new Date()
      a.saveGoal({ kind: 'distance', period: 'month', target, startsOn: isoDate(new Date(n.getFullYear(), n.getMonth(), 1)), endsOn: isoDate(new Date(n.getFullYear(), n.getMonth() + 1, 0)), status: 'active' })
    }
    setStep(3)
  }

  return (
    <div className="onboard">
      <header className="top"><span className="wordmark">goodfew.</span><span className="meta">{step > 0 ? `Step ${step} of 3` : ''}</span></header>
      {step > 0 && <div className="steps" aria-hidden="true">{[1, 2, 3].map(i => <i key={i} className={i <= step ? 'on' : ''} />)}</div>}

      {step === 0 && (
        <div className="ob-body">
          <h1 className="ob-h1">Run your way.<br />Bring friends.</h1>
          <p className="meta">Track your running and set goals on your own. Share runs with the groups you choose.</p>
          <div className="ob-actions">
            <button className="btn-primary wide" onClick={() => setStep(1)}>Get started</button>
            {!isSignedIn(s) && <button className="btn-secondary wide" onClick={() => { a.resetDemo(); go('home') }}>Explore with demo data</button>}
          </div>
          <p className="meta hint">{isSignedIn(s) ? 'You’re signed in. Your runs stay private until you share them with a group.' : 'Prototype. No account is created online and nothing leaves this device.'}</p>
        </div>
      )}

      {step === 1 && (
        <div className="ob-body">
          <h1 className="ob-h1">What should we call you?</h1>
          <label htmlFor="ob-name">Name</label>
          <input id="ob-name" className="input" value={name} onChange={e => { setName(e.target.value); setErr('') }} maxLength={24} autoFocus aria-invalid={!!err} />
          {err && <p className="error" role="alert">{err}</p>}
          <p className="meta hint">You can add a photo later from your profile.</p>
          <button className="btn-primary wide" onClick={() => { if (!name.trim()) { setErr('Enter your name to continue'); return } a.startNewRunner(name.trim()); setStep(2) }}>Continue</button>
        </div>
      )}

      {step === 2 && (
        <div className="ob-body">
          <h1 className="ob-h1">Set a monthly goal</h1>
          <p className="meta">Optional. You can change it any time in Goals.</p>
          <div className="chips" role="group" aria-label="Monthly distance">
            {GOALS.map(g => <button key={g} className={`chip${target === g ? ' on' : ''}`} aria-pressed={target === g} onClick={() => setTarget(g)}>{g} km</button>)}
            <button className={`chip${target === null ? ' on' : ''}`} aria-pressed={target === null} onClick={() => setTarget(null)}>No goal</button>
          </div>
          <button className="btn-primary wide" onClick={saveGoal}>{target ? `Set ${target} km` : 'Continue'}</button>
        </div>
      )}

      {step === 3 && (
        <div className="ob-body">
          <h1 className="ob-h1">Run with friends?</h1>
          <p className="meta">Groups are optional. Your runs stay private until you share them.</p>
          {groups.length > 0 && <p className="ob-done"><Icon name="check" size={16} /> In {groups.map(g => g.name).join(', ')}</p>}
          <div className="ob-actions">
            <button className="btn-secondary wide" onClick={() => open({ t: 'createGroup' })}>Create a group</button>
            <button className="btn-secondary wide" onClick={() => open({ t: 'joinGroup' })}>Join a group</button>
            <button className="btn-primary wide" onClick={finish}>{groups.length ? 'Go to Home' : 'Skip for now'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

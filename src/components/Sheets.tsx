import { isSignedIn } from '../lib/mode'
import { supabase } from '../lib/supabase'
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { EventTarget, Store, TargetType } from '../types'
import type { Actions } from '../lib/store'
import { Avatar, Icon, Sheet } from '../ui'
import { duration, parseDuration } from '../lib/format'
import { groupOf, myGroups, groupEvents, userOf, indexOf } from '../lib/model'
import { isoDate } from '../lib/seed'

export type SheetState =
  | { t: 'log' } | { t: 'editRun'; id: string } | { t: 'deleteRun'; id: string }
  | { t: 'goal'; id?: string } | { t: 'event'; id?: string } | { t: 'joinEvent'; id: string }
  | { t: 'createGroup' } | { t: 'joinGroup' } | { t: 'invite'; groupId: string }
  | { t: 'plan'; groupId: string; eventId?: string } | { t: 'encourageGroup'; groupId: string }
  | { t: 'nudge'; toId: string; runId?: string; groupId?: string } | { t: 'profile' }

interface Ctx { s: Store; a: Actions; close: () => void; notify: (m: string) => void; go: (hash: string) => void }

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <><label htmlFor={id}>{label}</label>{children}</>
}

function Chips({ options, value, onChange, multi = true, label }: { options: { id: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(o => {
        const on = value.includes(o.id)
        return (
          <button key={o.id} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on}
            onClick={() => onChange(multi ? (on ? value.filter(x => x !== o.id) : [...value, o.id]) : [o.id])}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

const today = () => isoDate(new Date())
const localDateTime = (date: string) => {
  const now = new Date()
  const [y, m, d] = date.split('-').map(Number)
  const at = new Date(y, m - 1, d, now.getHours(), now.getMinutes())
  return date === today() ? now.toISOString() : at.toISOString()
}

/* ---------- Run ---------- */
function RunForm({ c, id }: { c: Ctx; id?: string }) {
  const run = id ? c.s.runs.find(r => r.id === id) : undefined
  const groups = myGroups(c.s)
  const [dist, setDist] = useState(run ? String(run.distance) : '5.0')
  const [date, setDate] = useState(run?.date ?? today())
  const [time, setTime] = useState(run?.durationSec ? duration(run.durationSec) : '')
  const [note, setNote] = useState(run?.note ?? '')
  const [shared, setShared] = useState<string[]>(run?.sharedWith ?? [])
  const [err, setErr] = useState('')

  function submit() {
    const n = Number(dist)
    if (!n || n <= 0) { setErr('Enter a distance in kilometres'); return }
    const dur = parseDuration(time)
    if (dur === null) { setErr('Enter time as 46:20 or 1:02:10'); return }
    if (date > today()) { setErr('Pick today or an earlier date'); return }
    const payload = { date, distance: n, durationSec: dur, note: note.trim() || undefined, sharedWith: shared }
    if (run) { c.a.updateRun(run.id, payload); c.notify('Run updated') }
    else { c.a.logRun({ ...payload, at: localDateTime(date) }); c.notify(shared.length ? `Run logged · shared with ${shared.length} ${shared.length === 1 ? 'group' : 'groups'}` : 'Run logged · private') }
    c.close()
  }
  return (
    <Sheet title={run ? 'Edit run' : 'Log a run'} onClose={c.close}>
      <Field id="km" label="Distance (km)"><input id="km" className="input-lg" value={dist} onChange={e => { setDist(e.target.value); setErr('') }} inputMode="decimal" aria-invalid={!!err && !Number(dist)} /></Field>
      <div className="two">
        <Field id="rd" label="Date"><input id="rd" className="input" type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} /></Field>
        <Field id="rt" label="Time (optional)"><input id="rt" className="input" value={time} onChange={e => { setTime(e.target.value); setErr('') }} placeholder="46:20" inputMode="numeric" /></Field>
      </div>
      <Field id="rn" label="Note (optional)"><input id="rn" className="input" value={note} onChange={e => setNote(e.target.value)} placeholder="Wet one today." /></Field>
      <div className="share-label">Share with</div>
      {groups.length ? <Chips label="Share with groups" options={groups.map(g => ({ id: g.id, label: g.name }))} value={shared} onChange={setShared} />
        : <p className="meta">You’re not in a group yet, so this run stays private.</p>}
      {groups.length > 0 && <p className="meta hint">{shared.length ? 'Only these groups can see this run.' : 'Private. Only you can see this run.'}</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={submit}>{run ? 'Save changes' : 'Add run'}</button>
    </Sheet>
  )
}

function DeleteRun({ c, id }: { c: Ctx; id: string }) {
  return (
    <Sheet title="Delete this run?" onClose={c.close}>
      <p className="meta">It will be removed from your history, your goals and any groups it was shared with.</p>
      <div className="actions">
        <button className="btn-secondary" onClick={c.close}>Keep</button>
        <button className="btn-primary" onClick={() => { c.a.deleteRun(id); c.close(); c.notify('Run deleted'); c.go('runs') }}>Delete</button>
      </div>
    </Sheet>
  )
}

/* ---------- Goal ---------- */
function weekRange(): [string, string] {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  const e = new Date(d); e.setDate(e.getDate() + 6)
  return [isoDate(d), isoDate(e)]
}
function monthRange(): [string, string] {
  const n = new Date()
  return [isoDate(new Date(n.getFullYear(), n.getMonth(), 1)), isoDate(new Date(n.getFullYear(), n.getMonth() + 1, 0))]
}

function GoalForm({ c, id }: { c: Ctx; id?: string }) {
  const goal = id ? c.s.goals.find(g => g.id === id) : undefined
  const [kind, setKind] = useState<string[]>([goal?.kind ?? 'distance'])
  const [period, setPeriod] = useState<string[]>([goal?.period ?? 'month'])
  const [target, setTarget] = useState(goal ? String(goal.target) : '50')
  const [err, setErr] = useState('')
  function save() {
    const n = Number(target)
    if (!n || n <= 0) { setErr('Enter a target above zero'); return }
    const [from, to] = period[0] === 'week' ? weekRange() : monthRange()
    c.a.saveGoal({ id: goal?.id, kind: kind[0] as 'distance' | 'runs', period: period[0] as 'week' | 'month', target: n,
      startsOn: goal ? goal.startsOn : from, endsOn: goal ? goal.endsOn : to, status: goal?.status ?? 'active' })
    c.close(); c.notify(goal ? 'Goal updated' : 'Goal added')
  }
  return (
    <Sheet title={goal ? 'Edit goal' : 'New goal'} onClose={c.close}>
      <div className="share-label">Type</div>
      <Chips label="Goal type" multi={false} options={[{ id: 'distance', label: 'Distance' }, { id: 'runs', label: 'Number of runs' }]} value={kind} onChange={setKind} />
      <div className="share-label">Period</div>
      <Chips label="Goal period" multi={false} options={[{ id: 'week', label: 'Each week' }, { id: 'month', label: 'This month' }]} value={period} onChange={setPeriod} />
      <Field id="gt" label={kind[0] === 'distance' ? 'Target (km)' : 'Target (runs)'}>
        <input id="gt" className="input-lg" value={target} onChange={e => { setTarget(e.target.value); setErr('') }} inputMode="decimal" aria-invalid={!!err} />
      </Field>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={save}>{goal ? 'Save changes' : 'Add goal'}</button>
      {goal && goal.status === 'active' && (
        <div className="actions">
          <button className="btn-secondary" onClick={() => { c.a.setGoalStatus(goal.id, 'completed'); c.close(); c.notify('Goal marked complete') }}>Mark complete</button>
          <button className="btn-secondary" onClick={() => { c.a.setGoalStatus(goal.id, 'archived'); c.close(); c.notify('Goal archived') }}>Archive</button>
        </div>
      )}
      {goal && goal.status !== 'active' && <button className="btn-secondary wide" onClick={() => { c.a.setGoalStatus(goal.id, 'active'); c.close(); c.notify('Goal reopened') }}>Reopen</button>}
    </Sheet>
  )
}

/* ---------- Event ---------- */
function TargetEditor({ value, onChange }: { value: EventTarget; onChange: (t: EventTarget) => void }) {
  const [text, setText] = useState(value.timeSec ? duration(value.timeSec) : '')
  return (
    <>
      <div className="share-label">Your target</div>
      <Chips label="Target" multi={false} options={[{ id: 'finish', label: 'Finish' }, { id: 'time', label: 'Under a time' }, { id: 'pb', label: 'Personal best' }]} value={[value.type]}
        onChange={v => onChange({ type: v[0] as TargetType, timeSec: value.timeSec })} />
      {value.type === 'time' && (
        <Field id="tt" label="Target time">
          <input id="tt" className="input" value={text} placeholder="1:55:00" inputMode="numeric"
            onChange={e => { setText(e.target.value); const d = parseDuration(e.target.value); onChange({ type: 'time', timeSec: typeof d === 'number' ? d : undefined }) }} />
        </Field>
      )}
    </>
  )
}
const timeOk = (t: EventTarget) => t.type !== 'time' || !!t.timeSec

function EventForm({ c, id }: { c: Ctx; id?: string }) {
  const ev = id ? c.s.events.find(e => e.id === id) : undefined
  const mine = ev?.participants.find(p => p.userId === c.s.meId)
  const groups = myGroups(c.s)
  const [name, setName] = useState(ev?.name ?? '')
  const [date, setDate] = useState(ev?.date ?? '')
  const [dist, setDist] = useState(ev ? String(ev.distanceKm) : '10')
  const [target, setTarget] = useState<EventTarget>(mine?.target ?? { type: 'finish' })
  const [shared, setShared] = useState<string[]>(ev?.sharedWith ?? [])
  const [err, setErr] = useState('')
  function save() {
    const d = Number(dist)
    if (!name.trim()) { setErr('Give the race a name'); return }
    if (!date || (!ev && date < today())) { setErr('Pick a date in the future'); return }
    if (!d || d <= 0) { setErr('Enter the race distance in kilometres'); return }
    if (!timeOk(target)) { setErr('Enter a target time like 1:55:00'); return }
    c.a.saveEvent({ id: ev?.id, name: name.trim(), date, distanceKm: d, sharedWith: shared, target })
    c.close(); c.notify(ev ? 'Race updated' : shared.length ? 'Race added and shared' : 'Race added')
  }
  return (
    <Sheet title={ev ? 'Edit race' : 'Add a race'} onClose={c.close}>
      <Field id="en" label="Race name"><input id="en" className="input" value={name} onChange={e => { setName(e.target.value); setErr('') }} placeholder="Glasgow 10K" /></Field>
      <div className="two">
        <Field id="ed" label="Date"><input id="ed" className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field id="ek" label="Distance (km)"><input id="ek" className="input" value={dist} onChange={e => setDist(e.target.value)} inputMode="decimal" /></Field>
      </div>
      <Chips label="Common distances" multi={false} options={[{ id: '5', label: '5K' }, { id: '10', label: '10K' }, { id: '21.1', label: 'Half' }, { id: '42.2', label: 'Marathon' }]} value={[dist]} onChange={v => setDist(v[0])} />
      <TargetEditor value={target} onChange={t => { setTarget(t); setErr('') }} />
      <div className="share-label">Share with</div>
      {groups.length ? <Chips label="Share with groups" options={groups.map(g => ({ id: g.id, label: g.name }))} value={shared} onChange={setShared} />
        : <p className="meta">Join or create a group to share this race.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={save}>{ev ? 'Save changes' : 'Add race'}</button>
      {ev && ev.ownerId === c.s.meId && (
        <button className="btn-secondary wide" onClick={() => { c.a.deleteEvent(ev.id); c.close(); c.notify('Race deleted'); c.go('goals') }}>Delete race</button>
      )}
    </Sheet>
  )
}

function JoinEvent({ c, id }: { c: Ctx; id: string }) {
  const ev = c.s.events.find(e => e.id === id)
  const [target, setTarget] = useState<EventTarget>({ type: 'finish' })
  const [err, setErr] = useState('')
  if (!ev) return null
  return (
    <Sheet title={`Join ${ev.name}`} onClose={c.close}>
      <TargetEditor value={target} onChange={t => { setTarget(t); setErr('') }} />
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={() => { if (!timeOk(target)) { setErr('Enter a target time like 1:55:00'); return } c.a.joinEvent(id, target); c.close(); c.notify('You’re in') }}>Join</button>
    </Sheet>
  )
}

/* ---------- Groups ---------- */
const link = (code: string) => `${window.location.origin}${window.location.pathname}#join-${code}`
function CopyLink({ c, code }: { c: Ctx; code: string }) {
  const url = link(code)
  return (
    <div className="invite-box">
      <div><div className="meta">Invitation code</div><b className="code">{code}</b></div>
      <button className="btn-secondary" onClick={() => { navigator.clipboard?.writeText(url).then(() => c.notify('Link copied'), () => c.notify('Copy the code instead')) }}>Copy link</button>
      <p className="meta full">Prototype only. Nothing is sent, but anyone with this code can join on this device.</p>
    </div>
  )
}

function CreateGroup({ c }: { c: Ctx }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [made, setMade] = useState<{ id: string; name: string; code: string } | null>(null)
  const [err, setErr] = useState('')
  if (made) {
    return (
      <Sheet title={`${made.name} is ready`} onClose={c.close}>
        <p className="meta">Invite friends with this code or link.</p>
        <CopyLink c={c} code={made.code} />
        <button className="btn-primary wide" onClick={() => { if (!c.s.onboarded) c.a.finishOnboarding(); c.close(); c.go(`group-${made.id}`) }}>Open group</button>
      </Sheet>
    )
  }
  return (
    <Sheet title="Create a group" onClose={c.close}>
      <Field id="gn" label="Group name"><input id="gn" className="input" value={name} onChange={e => { setName(e.target.value); setErr('') }} placeholder="Sunday Runners" maxLength={32} /></Field>
      <Field id="gd" label="Description (optional)"><input id="gd" className="input" value={desc} onChange={e => setDesc(e.target.value)} maxLength={80} /></Field>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={async () => { if (!name.trim()) { setErr('Give the group a name'); return } try { const g = await c.a.createGroup(name.trim(), desc.trim() || undefined); setMade({ id: g.id, name: g.name, code: g.code }) } catch { setErr('Couldn’t create the group. Check your connection and try again.') } }}>Create group</button>
    </Sheet>
  )
}

function JoinGroup({ c }: { c: Ctx }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  return (
    <Sheet title="Join a group" onClose={c.close}>
      <Field id="jc" label="Invitation code"><input id="jc" className="input" value={code} onChange={e => { setCode(e.target.value); setErr('') }} placeholder="PARKRUN" autoCapitalize="characters" aria-invalid={!!err} /></Field>
      {!isSignedIn(c.s) && <p className="meta hint">Demo codes: PARKRUN joins Park Run Crew.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={async () => {
        let r: Awaited<ReturnType<typeof c.a.joinGroup>>
        try { r = await c.a.joinGroup(code, c.s) } catch { setErr('Couldn’t join. Check your connection and try again.'); return }
        if (r === null) { setErr('That code doesn’t match a group'); return }
        if (r === 'member') { setErr('You’re already in that group'); return }
        if (!c.s.onboarded) c.a.finishOnboarding()
        c.close(); c.notify(`Joined ${r.name}`); c.go(`group-${r.id}`)
      }}>Join group</button>
    </Sheet>
  )
}

function Invite({ c, groupId }: { c: Ctx; groupId: string }) {
  const g = groupOf(c.s, groupId)
  if (!g) return null
  const left = 8 - g.memberIds.length
  return (
    <Sheet title={`Invite to ${g.name}`} onClose={c.close}>
      <p className="meta">{left > 0 ? `${left} places left.` : 'This group is full.'}</p>
      <CopyLink c={c} code={g.code} />
    </Sheet>
  )
}

function Plan({ c, groupId, eventId }: { c: Ctx; groupId: string; eventId?: string }) {
  const g = groupOf(c.s, groupId)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('08:00')
  const [place, setPlace] = useState('')
  const [dist, setDist] = useState('')
  const [who, setWho] = useState<string[]>(g?.memberIds ?? [])
  const [ev, setEv] = useState<string[]>(eventId ? [eventId] : [])
  const [err, setErr] = useState('')
  if (!g) return null
  const events = groupEvents(c.s, groupId)
  function save() {
    if (!date || date < today()) { setErr('Pick a date from today onwards'); return }
    if (!place.trim()) { setErr('Add a meeting point'); return }
    if (dist && !(Number(dist) > 0)) { setErr('Distance must be above zero'); return }
    if (!who.includes(c.s.meId)) { setErr('Include yourself, or leave the full group selected'); return }
    c.a.planRun({ groupId, date, time, place: place.trim(), distanceKm: dist ? Number(dist) : undefined, inviteeIds: who, eventId: ev[0] })
    c.close(); c.notify(`Run planned · ${who.length - 1} invited (simulated)`)
  }
  return (
    <Sheet title="Plan a run" onClose={c.close}>
      <div className="two">
        <Field id="pd" label="Date"><input id="pd" className="input" type="date" value={date} min={today()} onChange={e => { setDate(e.target.value); setErr('') }} /></Field>
        <Field id="pt" label="Time"><input id="pt" className="input" type="time" value={time} onChange={e => setTime(e.target.value)} /></Field>
      </div>
      <Field id="pp" label="Meeting point"><input id="pp" className="input" value={place} onChange={e => { setPlace(e.target.value); setErr('') }} placeholder="Victoria Park, main gate" /></Field>
      <Field id="pk" label="Distance in km (optional)"><input id="pk" className="input" value={dist} onChange={e => setDist(e.target.value)} inputMode="decimal" /></Field>
      <div className="share-label">Invite</div>
      <Chips label="Invite members" options={g.memberIds.map(id => ({ id, label: id === c.s.meId ? 'You' : userOf(c.s, id)?.name ?? '' }))} value={who} onChange={setWho} />
      {events.length > 0 && <>
        <div className="share-label">Training for (optional)</div>
        <Chips label="Race" options={events.map(e => ({ id: e.id, label: e.name }))} value={ev} onChange={v => setEv(ev[0] === v[v.length - 1] ? [] : [v[v.length - 1]])} />
      </>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={save}>Send invites</button>
    </Sheet>
  )
}

const CHEERS = ['Great work this week', 'Keep it going', 'Proud of you all', 'See you on Sunday']
const NUDGES = ['Thinking of you. Easy run soon?', 'You’ve got this', 'No pressure. Whenever you’re ready', 'Missing you on the road']

function Message({ c, title, note, options, onSend }: { c: Ctx; title: string; note: string; options: string[]; onSend: (t: string) => void }) {
  const [text, setText] = useState('')
  return (
    <Sheet title={title} onClose={c.close}>
      <p className="meta">{note}</p>
      <div className="chips">{options.map(o => <button key={o} className="chip" onClick={() => onSend(o)}>{o}</button>)}</div>
      <Field id="msg" label="Or write your own"><input id="msg" className="input" value={text} onChange={e => setText(e.target.value)} placeholder="Write something kind" maxLength={140} /></Field>
      <button className="btn-primary wide" onClick={() => text.trim() && onSend(text.trim())} disabled={!text.trim()}>Send</button>
    </Sheet>
  )
}

/* ---------- Profile ---------- */
function Profile({ c }: { c: Ctx }) {
  const me = userOf(c.s, c.s.meId)
  const [name, setName] = useState(me?.name ?? '')
  const [err, setErr] = useState('')
  function pick(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setErr('Choose an image file'); return }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.width, img.height)
      const cv = document.createElement('canvas'); cv.width = cv.height = 320
      cv.getContext('2d')?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320)
      c.a.setProfile(name.trim() || me?.name || 'Me', cv.toDataURL('image/jpeg', 0.85)); URL.revokeObjectURL(url); c.close(); c.notify('Photo updated')
    }
    img.onerror = () => { setErr('Couldn’t read that image. Try another.'); URL.revokeObjectURL(url) }
    img.src = url
  }
  return (
    <Sheet title="Profile" onClose={c.close}>
      <div className="photo-row">
        <Avatar name={me?.name ?? '?'} index={indexOf(c.s, c.s.meId)} size={72} id={c.s.meId} src={me?.photo} />
        <div>
          <label className="btn-secondary file-btn" htmlFor="photo-file"><Icon name="camera" size={20} /> Choose photo</label>
          <input id="photo-file" className="sr-only" type="file" accept="image/*" onChange={e => pick(e.target.files?.[0])} />
          {me?.photo && <button className="text-btn" onClick={() => { c.a.setProfile(me.name, undefined); c.close(); c.notify('Photo removed') }}>Remove</button>}
        </div>
      </div>
      <Field id="pn" label="Name"><input id="pn" className="input" value={name} onChange={e => setName(e.target.value)} maxLength={24} /></Field>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn-primary wide" onClick={() => { if (name.trim()) { c.a.setName(name.trim()); c.close(); c.notify('Profile saved') } }}>Save</button>
      <p className="meta hint">Distances are in kilometres. Photos stay on this device.</p>
      <div className="actions">
        <button className="btn-secondary" onClick={() => { c.close(); c.go('welcome') }}>Replay setup</button>
        {isSignedIn(c.s)
          ? <button className="btn-secondary" onClick={() => { void supabase?.auth.signOut() }}>Sign out</button>
          : <button className="btn-secondary" onClick={() => { c.a.resetDemo(); c.close(); c.notify('Demo data restored'); c.go('home') }}>Reset demo</button>}
      </div>
    </Sheet>
  )
}

export default function SheetHost({ sheet, ...c }: Ctx & { sheet: SheetState | null }) {
  if (!sheet) return null
  switch (sheet.t) {
    case 'log': return <RunForm c={c} />
    case 'editRun': return <RunForm c={c} id={sheet.id} />
    case 'deleteRun': return <DeleteRun c={c} id={sheet.id} />
    case 'goal': return <GoalForm c={c} id={sheet.id} />
    case 'event': return <EventForm c={c} id={sheet.id} />
    case 'joinEvent': return <JoinEvent c={c} id={sheet.id} />
    case 'createGroup': return <CreateGroup c={c} />
    case 'joinGroup': return <JoinGroup c={c} />
    case 'invite': return <Invite c={c} groupId={sheet.groupId} />
    case 'plan': return <Plan c={c} groupId={sheet.groupId} eventId={sheet.eventId} />
    case 'encourageGroup': {
      const g = groupOf(c.s, sheet.groupId)
      return <Message c={c} title="Encourage the group" note={`Everyone in ${g?.name} will see this.`} options={CHEERS}
        onSend={t => { c.a.post(sheet.groupId, t); c.close(); c.notify('Sent to the group') }} />
    }
    case 'nudge': {
      const u = userOf(c.s, sheet.toId)
      return <Message c={c} title={`Encourage ${u?.name}`} note={`Only ${u?.name} will see this.`} options={NUDGES}
        onSend={t => { c.a.nudge(sheet.toId, t, sheet.runId, sheet.groupId); c.close(); c.notify(`Sent to ${u?.name}`) }} />
    }
    case 'profile': return <Profile c={c} />
  }
}

import { useState } from 'react'
import { Icon } from '../ui'
import Chart from '../components/Chart'
import { EventRow, GoalRow, UserAvatar } from '../components/Rows'
import { groupOf, isEnded, myRuns, nameOf, todayIso, visibleEvents, targetText } from '../lib/model'
import { daysUntil, dayDate, duration, km, ordinalList } from '../lib/format'
import { Back } from './common'
import type { P } from './common'
import { NotFound } from './Groups'

const lead = <span className="lead"><Icon name="goals" size={20} /></span>

export function Goals({ s, open }: P) {
  const [showPast, setShowPast] = useState(false)
  const mine = s.goals.filter(g => g.userId === s.meId)
  const live = mine.filter(g => g.status === 'active' && !isEnded(g))
  const past = mine.filter(g => !(g.status === 'active' && !isEnded(g))).sort((a, b) => b.endsOn.localeCompare(a.endsOn))
  const events = visibleEvents(s)
  return (
    <div>
      <header className="page-head"><h1>Goals</h1></header>
      <div className="actions top-actions">
        <button className="btn-primary" onClick={() => open({ t: 'goal' })}><Icon name="plus" size={20} /> New goal</button>
        <button className="btn-secondary" onClick={() => open({ t: 'event' })}><Icon name="plus" size={20} /> Add a race</button>
      </div>

      <section aria-labelledby="ev-h" className="block tight">
        <div className="section-head"><h2 id="ev-h">Upcoming events</h2><span className="meta">{events.length}</span></div>
        {events.length ? <div className="event-list">{events.map(e => <EventRow key={e.id} s={s} event={e} href={`#event-${e.id}`} />)}</div>
          : <div className="empty"><p className="empty-title">No races yet</p><p className="meta">Add a race to train for. You can share it with your groups.</p></div>}
      </section>

      <section aria-labelledby="dg-h" className="block">
        <div className="section-head"><h2 id="dg-h">Distance goals</h2><span className="meta">{live.length} active</span></div>
        {live.length ? (
          <ul className="rows">{live.map(g => <li key={g.id}><GoalRow s={s} goal={g} onClick={() => open({ t: 'goal', id: g.id })} lead={lead} /></li>)}</ul>
        ) : <div className="empty"><p className="empty-title">No active goals</p><p className="meta">Set a weekly or monthly target.</p></div>}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="hg-h" className="block">
          <div className="section-head">
            <h2 id="hg-h">History</h2>
            <button className="text-btn" onClick={() => setShowPast(v => !v)} aria-expanded={showPast}>{showPast ? 'Hide' : `Show ${past.length}`}</button>
          </div>
          {showPast && <ul className="rows past">{past.map(g => <li key={g.id}><GoalRow s={s} goal={g} onClick={() => open({ t: 'goal', id: g.id })} lead={lead} /></li>)}</ul>}
        </section>
      )}
    </div>
  )
}

export function EventDetail({ s, open, notify, a, id }: P & { id: string }) {
  const e = s.events.find(x => x.id === id)
  const mineGroups = new Set(s.groups.filter(g => g.memberIds.includes(s.meId)).map(g => g.id))
  const visible = e && (e.ownerId === s.meId || e.participants.some(p => p.userId === s.meId) || e.sharedWith.some(g => mineGroups.has(g)))
  if (!e || !visible) return <NotFound back="goals" />
  const me = e.participants.find(p => p.userId === s.meId)
  const d = daysUntil(e.date)
  const past = d < 0
  const runs = myRuns(s)
  const from = (() => { const x = new Date(); x.setDate(x.getDate() - 56); return x.toISOString().slice(0, 10) })()
  const training = runs.filter(r => r.date >= from && r.date <= todayIso())
  const trainKm = training.reduce((t, r) => t + r.distance, 0)
  const weeks = 8
  const longest = Math.max(0, ...training.map(r => r.distance))
  const groups = e.sharedWith.map(g => groupOf(s, g)).filter(Boolean)
  const canShare = e.ownerId === s.meId
  const others = e.participants.filter(p => p.userId !== s.meId)

  return (
    <div className="detail">
      <Back label="Goals" to="goals" />
      <header className="page-head"><h1 className="ev-title">{e.name}</h1></header>
      <div className="race static-race">
        <span className="race-info">
          <span className="race-name">{dayDate(e.date)}</span>
          <span className="race-sub">{km(e.distanceKm)} km</span>
          <span className="race-sub">{past ? 'Completed' : me ? `Your target: ${targetText(me.target, x => duration(x))}` : 'You haven’t joined yet'}</span>
        </span>
        <span className="race-count"><span className="count-n">{past ? 'Done' : d === 0 ? 'Today' : d}</span>{!past && d > 0 && <span className="count-l">{d === 1 ? 'day' : 'days'}</span>}</span>
      </div>

      <div className="d-actions single">
        {me ? <>
          {!past && <button className="btn-primary" onClick={() => open({ t: 'event', id: e.id })}><Icon name="edit" size={20} /> Edit target</button>}
          {!past && e.ownerId !== s.meId && <button className="btn-secondary" onClick={() => { a.leaveEvent(e.id); notify('You left this event') }}>Leave event</button>}
        </> : <button className="btn-primary" onClick={() => open({ t: 'joinEvent', id: e.id })}>Join event</button>}
      </div>

      {me && (
        <section className="d-block" aria-label="Training">
          <div className="section-head"><h2>Training progress</h2><span className="meta">Last {weeks} weeks</span></div>
          <dl className="d-stats">
            <div><dt>Distance</dt><dd>{km(trainKm)}<i> km</i></dd></div>
            <div><dt>Runs</dt><dd>{training.length}</dd></div>
            <div><dt>Longest</dt><dd>{km(longest)}<i> km</i></dd></div>
          </dl>
          <Chart title="Your distance" acts={runs} anchor={todayIso()} defaultMode="month" />
        </section>
      )}

      <section className="d-block" aria-label="Participants">
        <div className="section-head"><h2>Running</h2><span className="meta">{e.participants.length}</span></div>
        <ul className="rows">
          {e.participants.map(p => (
            <li key={p.userId} className="part">
              <UserAvatar s={s} id={p.userId} size={40} />
              <span className="row-body"><span className="row-name">{nameOf(s, p.userId)}</span><span className="row-sub">{targetText(p.target, x => duration(x))}</span></span>
            </li>
          ))}
        </ul>
        {others.length === 0 && <p className="meta">Just you so far. Share it with a group so friends can join.</p>}
      </section>

      <section className="d-block" aria-label="Sharing">
        <div className="section-head"><h2>Shared with</h2>{canShare && <button className="text-btn" onClick={() => open({ t: 'event', id: e.id })}>Change</button>}</div>
        <p className="ctx-line">{groups.length ? ordinalList(groups.map(g => g!.name)) : 'Private. Only you can see this race.'}</p>
        {groups.length > 0 && me && !past && (
          <div className="actions">
            {groups.filter(g => g!.memberIds.includes(s.meId)).slice(0, 2).map(g => (
              <button key={g!.id} className="btn-secondary" onClick={() => open({ t: 'plan', groupId: g!.id, eventId: e.id })}><Icon name="plan" size={20} /> Plan a run · {g!.name}</button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

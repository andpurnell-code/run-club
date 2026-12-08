import type { ReactNode } from 'react'
import type { Goal, PlannedRun, RaceEvent, Run, Store } from '../types'
import { Arrow, Avatar, Icon } from '../ui'
import { clock, dayDate, daysUntil, duration, km, lastRan, ordinalList, pace, relativeDay } from '../lib/format'
import { goalProgress, indexOf, nameOf, userOf } from '../lib/model'
import { targetText } from '../lib/model'

export function UserAvatar({ s, id, size }: { s: Store; id: string; size: number }) {
  const u = userOf(s, id)
  return <Avatar name={u?.name ?? '?'} index={indexOf(s, id)} size={size} id={id} src={u?.photo} />
}

export function Kudos({ count, mine, disabled, label, onClick, tone }: { count: number; mine: boolean; disabled?: boolean; label: string; onClick: () => void; tone?: 'lime' }) {
  if (disabled && count === 0) return <span className="kudos-spacer" />
  return (
    <button className={`kudos${mine ? ' on' : ''}${tone ? ` ${tone}` : ''}`} onClick={onClick} disabled={disabled} aria-pressed={disabled ? undefined : mine} aria-label={label}>
      <Icon name="heart" size={22} filled={mine} />
      {count > 0 && <span key={count}>{count}</span>}
    </button>
  )
}

export function RunRow({ s, run, tag, onKudos }: { s: Store; run: Run; tag?: string; onKudos?: (id: string) => void }) {
  const isMe = run.userId === s.meId
  const name = nameOf(s, run.userId)
  const when = `${relativeDay(run.date)}${run.at ? ` · ${clock(run.at)}` : ''}`
  const stats = [duration(run.durationSec), run.durationSec ? `${pace(run.distance, run.durationSec)} /km` : ''].filter(Boolean)
  return (
    <li className="feed-item">
      <a className="feed-link arrow-host" href={`#run-${run.id}`} aria-label={`${name}, ${km(run.distance)} kilometres, ${when}. Open run`}>
        <UserAvatar s={s} id={run.userId} size={40} />
        <div className="feed-body">
          <div className="feed-who"><span>{name}</span><span className="meta">{when}</span></div>
          <div className="feed-stats">
            <b>{km(run.distance)}</b><i>km</i>
            {stats.map(x => <span key={x} className="dot">{x}</span>)}
          </div>
          {run.note && <p className="feed-note">{run.note}</p>}
          {tag && <p className="feed-tag">{tag}</p>}
        </div>
      </a>
      {onKudos
        ? <Kudos count={run.kudos.length} mine={run.kudos.includes(s.meId)} disabled={isMe}
            label={isMe ? `${run.kudos.length} kudos on your run` : `Give kudos to ${userOf(s, run.userId)?.name}`} onClick={() => onKudos(run.id)} />
        : <span className="kudos-spacer" />}
    </li>
  )
}

export function PostRow({ s, fromId, text, at, tag }: { s: Store; fromId: string; text: string; at: string; tag?: string }) {
  return (
    <li className="feed-item">
      <div className="feed-link static">
        <UserAvatar s={s} id={fromId} size={40} />
        <div className="feed-body">
          <div className="feed-who"><span>{nameOf(s, fromId)} to the group</span><span className="meta">{relativeDay(at.slice(0, 10))} · {clock(at)}</span></div>
          <p className="feed-msg">{text}</p>
          {tag && <p className="feed-tag">{tag}</p>}
        </div>
      </div>
      <span className="kudos-spacer" />
    </li>
  )
}

export function RaceCard({ s, event, onOpen, note }: { s: Store; event: RaceEvent; onOpen: () => void; note?: string }) {
  const d = daysUntil(event.date)
  const names = [...event.participants].sort((a, b) => (a.userId === s.meId ? -1 : b.userId === s.meId ? 1 : 0)).map(p => nameOf(s, p.userId))
  return (
    <button className="race arrow-host" onClick={onOpen}>
      <span className="race-info">
        <span className="race-name">{event.name}</span>
        <span className="race-sub">{dayDate(event.date)} · {km(event.distanceKm)} km</span>
        <span className="race-sub">{note ?? `${ordinalList(names)} running`}</span>
      </span>
      <span className="race-count">
        <Arrow dir="up-right" size={20} />
        <span className="count-n">{d === 0 ? 'Today' : d}</span>
        {d !== 0 && <span className="count-l">{d === 1 ? 'day' : 'days'}</span>}
      </span>
    </button>
  )
}

export function Moment({ title, meta, kudos }: { title: string; meta: ReactNode; kudos: ReactNode }) {
  return (
    <div className="moment">
      <div className="moment-body">
        <div className="moment-title">{title}</div>
        <div className="moment-meta">{meta}</div>
      </div>
      {kudos}
    </div>
  )
}

/** One goal as a progress row: name, value, bar, context. */
export function GoalRow({ s, goal, href, onClick, lead, runs }: { s: Store; goal: Goal; href?: string; onClick?: () => void; lead?: ReactNode; runs?: Run[] }) {
  const p = goalProgress(goal, runs ?? s.runs)
  const pct = Math.min(100, (p.value / goal.target) * 100)
  const unit = goal.kind === 'distance' ? 'km' : goal.target === 1 ? 'run' : 'runs'
  const title = goal.kind === 'distance' ? `${km(goal.target)} km ${goal.period === 'week' ? 'a week' : 'this month'}` : `${goal.target} ${goal.target === 1 ? 'run' : 'runs'} a ${goal.period}`
  const sub = goal.status !== 'active' ? `${goal.status === 'completed' ? 'Completed' : 'Archived'} · ${dayDate(goal.endsOn)}`
    : goal.endsOn < new Date().toISOString().slice(0, 10) ? `Ended ${dayDate(goal.endsOn)}`
    : `${p.runs} ${p.runs === 1 ? 'run' : 'runs'}${p.last ? ` · last ${lastRan(p.last)}` : ''} · ends ${dayDate(goal.endsOn)}`
  const inner = (
    <>
      <span className="av-wrap">{lead}</span>
      <span className="row-body">
        <span className="row-top">
          <span className="row-name">{title}</span>
          <span className="row-val"><b>{km(p.value)}</b><i>/ {goal.kind === 'distance' ? km(goal.target) : goal.target} {unit}</i></span>
        </span>
        <span className="bar"><i style={{ ['--w' as string]: `${pct}%` }} /></span>
        <span className="row-sub">{sub}</span>
      </span>
      <Arrow dir="up-right" size={18} />
    </>
  )
  return href
    ? <a className="row arrow-host goal-row" href={href}>{inner}</a>
    : <button className="row arrow-host goal-row" onClick={onClick}>{inner}</button>
}

export function PlanRow({ s, plan, onRsvp }: { s: Store; plan: PlannedRun; onRsvp: (id: string, r: 'going' | 'maybe' | 'no') => void }) {
  const mine = plan.rsvps[s.meId]
  const going = plan.inviteeIds.filter(id => plan.rsvps[id] === 'going')
  const invited = plan.inviteeIds.includes(s.meId)
  const event = s.events.find(e => e.id === plan.eventId)
  return (
    <li className="plan">
      <div className="plan-main">
        <div className="plan-when">{dayDate(plan.date)} · {plan.time}</div>
        <div className="plan-place">{plan.place}{plan.distanceKm ? ` · ${km(plan.distanceKm)} km` : ''}</div>
        <div className="meta">{nameOf(s, plan.organiserId)} organising · {going.length} going{event ? ` · training for ${event.name}` : ''}</div>
        <ul className="stack small" aria-label="Going">{going.map(id => <li key={id}><UserAvatar s={s} id={id} size={24} /></li>)}</ul>
      </div>
      {invited && (
        <div className="seg rsvp" role="group" aria-label="Your reply">
          {([['going', 'Going'], ['maybe', 'Maybe'], ['no', 'Can’t']] as const).map(([v, label]) => (
            <button key={v} aria-pressed={mine === v} onClick={() => onRsvp(plan.id, v)}>{label}</button>
          ))}
        </div>
      )}
    </li>
  )
}

export function EventRow({ s, event, href }: { s: Store; event: RaceEvent; href: string }) {
  const d = daysUntil(event.date)
  const me = event.participants.find(p => p.userId === s.meId)
  return (
    <a className="event-row arrow-host" href={href}>
      <span className="event-main">
        <span className="event-name">{event.name}</span>
        <span className="meta">{dayDate(event.date)} · {km(event.distanceKm)} km{me ? ` · ${targetText(me.target, x => duration(x))}` : ' · Not joined'}</span>
        <span className="meta">{event.participants.length} running{event.sharedWith.length ? ` · shared with ${event.sharedWith.map(id => s.groups.find(g => g.id === id)?.name).filter(Boolean).join(', ')}` : ' · Private'}</span>
      </span>
      <span className="event-days"><b>{d}</b><i>{d === 1 ? 'day' : 'days'}</i></span>
      <Arrow dir="up-right" size={18} />
    </a>
  )
}

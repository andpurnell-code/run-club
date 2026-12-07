import { useState } from 'react'
import { Arrow, Icon } from '../ui'
import Chart from '../components/Chart'
import { RunRow, UserAvatar } from '../components/Rows'
import { canSeeRun, eventsForRun, goalsForRun, myRuns, sharedGroupsOf, todayIso, visibleRuns } from '../lib/model'
import { clock, dayDate, duration, shortDate, km, longDate, ordinalList, pace, relativeDay } from '../lib/format'
import { Back } from './common'
import type { P } from './common'
import { NotFound } from './Groups'

export function Runs({ s, open }: P) {
  const runs = myRuns(s).sort((a, b) => (b.at ?? b.date).localeCompare(a.at ?? a.date))
  const month = todayIso().slice(0, 7)
  const thisMonth = runs.filter(r => r.date.startsWith(month))
  const timed = thisMonth.filter(r => r.durationSec)
  const avg = timed.length ? pace(timed.reduce((t, r) => t + r.distance, 0), timed.reduce((t, r) => t + (r.durationSec ?? 0), 0)) : ''
  const dist = thisMonth.reduce((t, r) => t + r.distance, 0)
  const names = (ids: string[]) => ids.map(id => s.groups.find(g => g.id === id)?.name).filter(Boolean) as string[]
  return (
    <div>
      <header className="page-head page-head-row">
        <h1>Runs</h1>
        <button className="btn-primary compact" onClick={() => open({ t: 'log' })}><Icon name="plus" size={18} /> Log run</button>
      </header>
      {runs.length === 0 ? (
        <div className="empty"><p className="empty-title">No runs yet</p><p className="meta">Log a run to start your history. You choose which groups can see it.</p>
          <button className="btn-primary" onClick={() => open({ t: 'log' })}>Log a run</button></div>
      ) : (
        <>
          <div className="d-hero"><b>{km(dist)}</b><span>km this month</span></div>
          <dl className="d-stats">
            <div><dt>Runs</dt><dd>{thisMonth.length}</dd></div>
            <div><dt>Avg pace</dt><dd>{avg || '–'}{avg && <i> /km</i>}</dd></div>
            <div><dt>Longest</dt><dd>{km(Math.max(0, ...thisMonth.map(r => r.distance)))}<i> km</i></dd></div>
          </dl>
          <div className="d-block"><Chart title="Your distance" acts={runs} anchor={todayIso()} defaultMode="month" /></div>
          <section className="d-block" aria-labelledby="yr-h">
            <div className="section-head"><h2 id="yr-h">Your runs</h2><span className="meta">{runs.length} total · {km(runs.reduce((t, r) => t + r.distance, 0))} km</span></div>
            <ul className="feed">
              {runs.map(r => <RunRow key={r.id} s={s} run={r} tag={r.sharedWith.length ? `Shared with ${ordinalList(names(r.sharedWith))}` : 'Private'} onKudos={() => undefined} />)}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

export function RunDetail({ s, a, open, id }: P & { id: string }) {
  const run = s.runs.find(r => r.id === id)
  const [, force] = useState(0)
  if (!run || !canSeeRun(s, run)) return <NotFound back="runs" />
  const isMe = run.userId === s.meId
  const owner = s.users.find(u => u.id === run.userId)
  const name = isMe ? 'You' : owner?.name ?? ''
  const poss = isMe ? 'Your' : `${owner?.name}’s`
  const visible = visibleRuns(s).filter(r => r.userId === run.userId)
  const totalKm = visible.reduce((t, r) => t + r.distance, 0)
  const goals = isMe ? goalsForRun(s, run) : []
  const events = isMe ? eventsForRun(s, run) : []
  const groups = isMe ? sharedGroupsOf(s, run) : []
  const iGave = run.kudos.includes(s.meId)
  const kudosFrom = run.kudos.map(x => (x === s.meId ? 'you' : s.users.find(u => u.id === x)?.name ?? '')).sort((x, y) => (x === 'you' ? -1 : y === 'you' ? 1 : 0))
  const received = s.nudges.filter(n => n.runId === run.id && n.toId === s.meId)
  const sent = s.nudges.filter(n => n.runId === run.id && n.fromId === s.meId)

  const others = visible.filter(r => r.id !== run.id)
  const avgSec = (() => { const t = others.filter(r => r.durationSec); const d = t.reduce((x, r) => x + r.distance, 0); return d ? t.reduce((x, r) => x + (r.durationSec ?? 0), 0) / d : 0 })()
  const thisSec = run.durationSec ? run.durationSec / run.distance : 0
  const insight = others.length && others.every(r => r.distance < run.distance) ? `${poss} longest run` : thisSec && avgSec && avgSec - thisSec >= 5 ? `${Math.round(avgSec - thisSec)} sec/km faster than ${isMe ? 'your' : `${owner?.name}’s`} average` : ''

  return (
    <div className="detail">
      <Back label={isMe ? 'Runs' : 'Back'} to={isMe ? 'runs' : 'groups'} />
      <header className="d-head">
        <UserAvatar s={s} id={run.userId} size={48} />
        <div><div className="d-name">{name}</div><div className="meta">{longDate(run.date)}{run.at ? ` · ${clock(run.at)}` : ''}</div></div>
      </header>
      <div className="d-hero"><b>{km(run.distance)}</b><span>km</span></div>
      <dl className="d-stats">
        {run.durationSec ? <div><dt>Time</dt><dd>{duration(run.durationSec)}</dd></div> : null}
        {run.durationSec ? <div><dt>Pace</dt><dd>{pace(run.distance, run.durationSec)}<i> /km</i></dd></div> : null}
        <div><dt>Date</dt><dd>{shortDate(run.date)}</dd></div>
      </dl>
      {insight && <p className="d-insight"><Icon name="check" size={16} /> {insight}</p>}
      {run.note && <p className="d-note">{run.note}</p>}

      {isMe ? (
        <>
          <section className="d-block" aria-label="Counts towards">
            <h2>Counts towards</h2>
            <ul className="ctx">
              {goals.map(g => <li key={g.id}><a href="#goals" className="arrow-host">{g.kind === 'distance' ? `${km(g.target)} km ${g.period === 'week' ? 'a week' : 'this month'}` : `${g.target} runs a ${g.period}`}<Arrow dir="up-right" size={16} /></a></li>)}
              {events.map(e => <li key={e.id}><a href={`#event-${e.id}`} className="arrow-host">Training for {e.name}<Arrow dir="up-right" size={16} /></a></li>)}
              {!goals.length && !events.length && <li className="meta">No goals or races cover this date.</li>}
            </ul>
          </section>
          <section className="d-block" aria-label="Shared with">
            <div className="section-head"><h2>Shared with</h2><button className="text-btn" onClick={() => open({ t: 'editRun', id: run.id })}>Change</button></div>
            <p className="ctx-line">{groups.length ? groups.map(g => g.name).join(', ') : 'Private. Only you can see this run.'}</p>
            {run.kudos.length > 0 && <p className="meta">{run.kudos.length} kudos from {ordinalList(kudosFrom)}</p>}
          </section>
          {received.length > 0 && (
            <section className="d-block" aria-label="Encouragement">
              <h2>Encouragement</h2>
              <ul className="notes">{received.map(n => <li key={n.id}><b>{s.users.find(u => u.id === n.fromId)?.name}</b><span>{n.text}</span><i className="meta">{relativeDay(n.at.slice(0, 10))}</i></li>)}</ul>
            </section>
          )}
          <div className="actions d-manage">
            <button className="btn-secondary" onClick={() => open({ t: 'editRun', id: run.id })}><Icon name="edit" size={20} /> Edit</button>
            <button className="btn-secondary" onClick={() => open({ t: 'deleteRun', id: run.id })}><Icon name="trash" size={20} /> Delete</button>
          </div>
        </>
      ) : (
        <>
          <div className="d-actions">
            <button className={`btn-kudos${iGave ? ' on' : ''}`} aria-pressed={iGave} onClick={() => { a.toggleKudos(run.id); force(x => x + 1) }}>
              <Icon name="heart" size={22} filled={iGave} /><span>{iGave ? 'Kudos given' : 'Give kudos'}</span>
            </button>
            <button className="btn-secondary" onClick={() => open({ t: 'nudge', toId: run.userId, runId: run.id })}><Icon name="chat" size={20} /> Encourage</button>
          </div>
          {run.kudos.length > 0 && <p className="meta d-from">{kudosFrom.length === 1 && kudosFrom[0] === 'you' ? 'You gave kudos' : `Kudos from ${ordinalList(kudosFrom)}`}</p>}
          {sent.length > 0 && <p className="meta d-from">You sent: “{sent[sent.length - 1].text}”</p>}
        </>
      )}

      <section className="d-block" aria-label="Distance">
        <Chart title={`${poss} distance`} acts={visible} anchor={run.date} defaultMode="month" focus />
      </section>

      {others.length > 0 && (
        <section className="d-block" aria-labelledby="more-h">
          <div className="section-head"><h2 id="more-h">More from {isMe ? 'you' : owner?.name}</h2><span className="meta">{km(totalKm)} km in {visible.length} runs</span></div>
          <ul className="more">
            {[...others].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 4).map(r => (
              <li key={r.id}><a className="more-row arrow-host" href={`#run-${r.id}`}>
                <span className="more-date">{dayDate(r.date)}</span><span className="more-km"><b>{km(r.distance)}</b> km</span>
                <span className="more-pace meta">{r.durationSec ? `${pace(r.distance, r.durationSec)} /km` : ''}</span><Arrow dir="up-right" size={16} />
              </a></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

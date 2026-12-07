import { useMemo } from 'react'
import { Arrow, Icon } from '../ui'
import Chart from '../components/Chart'
import FeedList from '../components/FeedList'
import { EventRow, GoalRow, Kudos, Moment, PlanRow, RaceCard, RunRow, UserAvatar } from '../components/Rows'
import { groupFeed } from '../lib/feed'
import { goalProgress, groupAchievers, groupEvents, groupOf, groupPlans, groupRuns, monthGoal, myGroups, nameOf, todayIso, activeGoals } from '../lib/model'
import { dayDate, km, lastRan, ordinalList, pace, relativeDay } from '../lib/format'
import { Back } from './common'
import type { P } from './common'

/* ---------- Groups landing ---------- */
export function Groups({ s, open }: P) {
  const groups = myGroups(s)
  return (
    <div>
      <header className="page-head"><h1>Groups</h1></header>
      <div className="actions top-actions">
        <button className="btn-primary" onClick={() => open({ t: 'createGroup' })}><Icon name="plus" size={20} /> Create a group</button>
        <button className="btn-secondary" onClick={() => open({ t: 'joinGroup' })}><Icon name="invite" size={20} /> Join a group</button>
      </div>
      {groups.length === 0 ? (
        <div className="empty"><p className="empty-title">No groups yet</p><p className="meta">Create one, or join with an invitation code. You can keep running on your own in the meantime.</p></div>
      ) : (
        <ul className="rows group-list">
          {groups.map(g => {
            const runs = groupRuns(s, g.id).sort((x, y) => (y.at ?? y.date).localeCompare(x.at ?? x.date))
            const latest = runs[0]
            const plan = groupPlans(s, g.id)[0]
            return (
              <li key={g.id}>
                <a className="row group-card arrow-host" href={`#group-${g.id}`} aria-label={`${g.name}, ${g.memberIds.length} members`}>
                  <span className="group-body">
                    <span className="group-top">
                      <span className="group-title">{g.name}</span>
                      <span className="meta">{g.memberIds.length} {g.memberIds.length === 1 ? 'member' : 'members'}</span>
                    </span>
                    <ul className="stack">{g.memberIds.slice(0, 6).map(id => <li key={id}><UserAvatar s={s} id={id} size={28} /></li>)}</ul>
                    <span className="row-sub">{latest ? `${nameOf(s, latest.userId)} ran ${km(latest.distance)} km · ${relativeDay(latest.date).toLowerCase()}` : 'No shared runs yet'}</span>
                    {plan && <span className="row-sub strong">Run planned · {dayDate(plan.date)}, {plan.time}</span>}
                  </span>
                  <Arrow dir="up-right" size={18} />
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* ---------- Group detail (the former Home) ---------- */
export function GroupDetail({ s, a, open, notify, go, id }: P & { id: string }) {
  const g = groupOf(s, id)
  const feed = useMemo(() => groupFeed(s, id).slice(0, 4), [s, id])
  if (!g || !g.memberIds.includes(s.meId)) return <NotFound back="groups" />
  const runs = groupRuns(s, id)
  const events = groupEvents(s, id)
  const next = events[0]
  const achievers = groupAchievers(s, id).slice(0, 2)
  const plans = groupPlans(s, id)

  return (
    <div className="home">
      <Back label="Groups" to="groups" />
      <section className="group" aria-label="Group">
        <h1 className="group-h1">{g.name}</h1>
        {g.description && <p className="meta">{g.description}</p>}
        <div className="group-row">
          <ul className="stack" aria-label={`${g.memberIds.length} members`}>{g.memberIds.map(m => <li key={m}><UserAvatar s={s} id={m} size={32} /></li>)}</ul>
          <span className="meta">{g.memberIds.length} of 8</span>
          <button className="text-btn" onClick={() => open({ t: 'invite', groupId: id })}><Icon name="invite" size={18} /> Invite</button>
        </div>
      </section>

      {next && (
        <RaceCard s={s} event={next} onOpen={() => go(`event-${next.id}`)}
          note={`${ordinalList(next.participants.filter(p => g.memberIds.includes(p.userId)).map(p => nameOf(s, p.userId)))} running`} />
      )}
      {events.length > 1 && (
        <div className="more-events">
          <div className="meta">Upcoming events</div>
          {events.slice(1).map(e => <EventRow key={e.id} s={s} event={e} href={`#event-${e.id}`} />)}
        </div>
      )}

      {achievers.map(x => {
        const key = `${x.goal.id}:${id}`
        const list = s.celebrations[key] ?? []
        const mine = x.userId === s.meId
        const who = nameOf(s, x.userId)
        return (
          <Moment key={key} title={`${who} smashed it.`} meta={<><b>{km(x.value)}</b> km in {x.runs} {x.runs === 1 ? 'run' : 'runs'} · goal achieved</>}
            kudos={<Kudos tone="lime" count={list.length} mine={list.includes(s.meId)} disabled={mine} label={mine ? `${list.length} kudos on your goal` : `Celebrate ${who}'s goal`} onClick={() => a.toggleCelebrate(key)} />} />
        )
      })}

      <section aria-labelledby="mp-h" className="block">
        <div className="section-head"><h2 id="mp-h">Member progress</h2></div>
        <ul className="rows">
          {g.memberIds.map(m => {
            const goal = monthGoal(s, m)
            const theirs = runs.filter(r => r.userId === m).sort((x, y) => y.date.localeCompare(x.date))
            const p = goal ? goalProgress(goal, theirs) : null
            const total = theirs.reduce((t, r) => t + r.distance, 0)
            const done = p ? p.done : false
            const n = p ? p.runs : theirs.length
            const last = p ? p.last : theirs[0]?.date
            const sub = n && last ? `${n} ${n === 1 ? 'run' : 'runs'} · last ${lastRan(last)}` : 'No shared runs yet'
            return (
              <li key={m}>
                <a className="row arrow-host" href={`#member-${id}-${m}`} aria-label={`${nameOf(s, m)}: ${km(p ? p.value : total)} kilometres${goal ? ` of ${goal.target}` : ''}${done ? ', goal achieved' : ''}. ${sub}`}>
                  <span className="av-wrap"><UserAvatar s={s} id={m} size={40} />{done && <span className="badge"><Icon name="check" size={12} /></span>}</span>
                  <span className="row-body">
                    <span className="row-top">
                      <span className="row-name">{nameOf(s, m)}</span>
                      <span className="row-val"><b>{km(p ? p.value : total)}</b><i>{goal ? `/ ${km(goal.target)} km` : 'km · no goal'}</i></span>
                    </span>
                    <span className="bar"><i style={{ ['--w' as string]: `${goal ? Math.min(100, ((p?.value ?? 0) / goal.target) * 100) : 0}%` }} /></span>
                    <span className="row-sub">{sub}</span>
                  </span>
                  <Arrow dir="up-right" size={18} />
                </a>
              </li>
            )
          })}
        </ul>
        <Chart title="Group distance" acts={runs} anchor={todayIso()} />
      </section>

      <div className="actions">
        <button className="btn-primary" onClick={() => open({ t: 'plan', groupId: id })}><Icon name="plan" size={20} /> Plan a run</button>
        <button className="btn-secondary" onClick={() => open({ t: 'encourageGroup', groupId: id })}><Icon name="chat" size={20} /> Encourage</button>
      </div>

      {plans.length > 0 && (
        <section className="block" aria-labelledby="pl-h">
          <div className="section-head"><h2 id="pl-h">Planned runs</h2></div>
          <ul className="plans">{plans.map(p => <PlanRow key={p.id} s={s} plan={p} onRsvp={(pid, r) => { a.rsvp(pid, r); notify(r === 'going' ? 'You’re going' : 'Reply saved') }} />)}</ul>
        </section>
      )}

      <section aria-labelledby="ga-h" className="block">
        <div className="section-head">
          <h2 id="ga-h">Group activity</h2>
          <a className="text-btn arrow-host" href={`#groupact-${id}`}>See all <Arrow dir="right" size={16} /></a>
        </div>
        {feed.length ? <FeedList s={s} items={feed} onKudos={a.toggleKudos} /> : <p className="meta">Nothing shared with this group yet. Share a run when you log it.</p>}
      </section>
    </div>
  )
}

export function GroupActivity({ s, a, id }: P & { id: string }) {
  const g = groupOf(s, id)
  if (!g || !g.memberIds.includes(s.meId)) return <NotFound back="groups" />
  const items = groupFeed(s, id)
  return (
    <div>
      <Back label={g.name} to={`group-${id}`} />
      <header className="page-head"><h1>Group activity</h1></header>
      {items.length ? <FeedList s={s} items={items} onKudos={a.toggleKudos} /> : <p className="meta">Nothing shared with this group yet.</p>}
    </div>
  )
}

/* ---------- Member profile (within a group) ---------- */
export function MemberProfile({ s, a, open, id, uid }: P & { id: string; uid: string }) {
  const g = groupOf(s, id)
  if (!g || !g.memberIds.includes(s.meId) || !g.memberIds.includes(uid)) return <NotFound back="groups" />
  const isMe = uid === s.meId
  const runs = groupRuns(s, id, uid).sort((x, y) => (y.at ?? y.date).localeCompare(x.at ?? x.date))
  const goals = activeGoals(s, uid)
  const events = groupEvents(s, id).filter(e => e.participants.some(p => p.userId === uid))
  const month = runs.filter(r => r.date.startsWith(todayIso().slice(0, 7)))
  const total = month.reduce((t, r) => t + r.distance, 0)
  const timed = month.filter(r => r.durationSec)
  const avg = timed.length ? pace(timed.reduce((t, r) => t + r.distance, 0), timed.reduce((t, r) => t + (r.durationSec ?? 0), 0)) : ''
  const latest = runs[0]
  const name = nameOf(s, uid)
  return (
    <div className="detail">
      <Back label={g.name} to={`group-${id}`} />
      <header className="d-head">
        <UserAvatar s={s} id={uid} size={48} />
        <div><div className="d-name">{name}</div><div className="meta">Runs shared with {g.name}</div></div>
      </header>
      <div className="d-hero"><b>{km(total)}</b><span>km this month</span></div>
      <dl className="d-stats">
        <div><dt>Runs</dt><dd>{month.length}</dd></div>
        <div><dt>Avg pace</dt><dd>{avg || '–'}{avg && <i> /km</i>}</dd></div>
        <div><dt>Longest</dt><dd>{km(Math.max(0, ...month.map(r => r.distance)))}<i> km</i></dd></div>
      </dl>

      <div className="d-actions">
        {isMe ? (
          <>
            <button className="btn-primary" onClick={() => open({ t: 'log' })}><Icon name="plus" size={20} /> Log a run</button>
            <a className="btn-secondary" href="#goals"><Icon name="goals" size={20} /> Edit goals</a>
          </>
        ) : (
          <>
            <button className={`btn-kudos${latest?.kudos.includes(s.meId) ? ' on' : ''}`} disabled={!latest} onClick={() => latest && a.toggleKudos(latest.id)} aria-pressed={!!latest?.kudos.includes(s.meId)}>
              <Icon name="heart" size={22} filled={!!latest?.kudos.includes(s.meId)} /><span>{latest?.kudos.includes(s.meId) ? 'Kudos given' : 'Give kudos'}</span>
            </button>
            <button className="btn-secondary" onClick={() => open({ t: 'nudge', toId: uid, groupId: id, runId: latest?.id })}><Icon name="chat" size={20} /> Encourage</button>
          </>
        )}
      </div>

      <section className="d-block" aria-label="Goals">
        <h2>Goals</h2>
        {goals.length ? (
          <ul className="rows">{goals.map(goal => <li key={goal.id}><GoalRow s={s} goal={goal} runs={runs} href={isMe ? '#goals' : undefined} onClick={isMe ? undefined : () => undefined} lead={<span className="lead"><Icon name="goals" size={20} /></span>} /></li>)}</ul>
        ) : <p className="meta">No active goals.</p>}
      </section>

      <section className="d-block" aria-label="Distance">
        <Chart title={`${isMe ? 'Your' : `${name}’s`} distance`} acts={runs} anchor={todayIso()} defaultMode="month" />
      </section>

      {events.length > 0 && (
        <section className="d-block" aria-label="Upcoming events">
          <h2>Upcoming events</h2>
          {events.map(e => <EventRow key={e.id} s={s} event={e} href={`#event-${e.id}`} />)}
        </section>
      )}

      <section className="d-block" aria-label="Run history">
        <div className="section-head"><h2>Run history</h2><span className="meta">{runs.length} shared</span></div>
        {runs.length ? <ul className="feed">{runs.map(r => <RunRow key={r.id} s={s} run={r} onKudos={a.toggleKudos} />)}</ul> : <p className="meta">No runs shared with this group yet.</p>}
      </section>
    </div>
  )
}

export function NotFound({ back }: { back: string }) {
  return (
    <div>
      <Back label="Back" to={back} />
      <div className="empty"><p className="empty-title">Not available</p><p className="meta">It may have been removed, or isn’t shared with you.</p></div>
    </div>
  )
}

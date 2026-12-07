import { useMemo } from 'react'
import { Arrow, Icon } from '../ui'
import Chart from '../components/Chart'
import FeedList from '../components/FeedList'
import { GoalRow, Kudos, Moment, PlanRow, RaceCard, UserAvatar } from '../components/Rows'
import { homeFeed } from '../lib/feed'
import { activeGoals, groupAchievers, myEvents, myGroups, myRuns, todayIso } from '../lib/model'
import { km, ordinalList } from '../lib/format'
import type { P } from './common'

export default function Home({ s, a, open, notify, go }: P) {
  const groups = myGroups(s)
  const runs = myRuns(s)
  const event = myEvents(s)[0]
  const goals = activeGoals(s, s.meId).sort((x, y) => (x.period === 'month' ? -1 : 1) - (y.period === 'month' ? -1 : 1))
  const feed = useMemo(() => homeFeed(s).slice(0, 4), [s])

  // Achievements across my groups, one celebration per person per goal.
  const seen = new Set<string>()
  const moments = groups.flatMap(g => groupAchievers(s, g.id).map(x => ({ ...x, group: g }))).filter(x => {
    const k = `${x.goal.id}`; if (seen.has(k)) return false; seen.add(k); return true
  }).slice(0, 2)

  const pending = s.planned.filter(p => p.date >= todayIso() && p.inviteeIds.includes(s.meId) && !p.rsvps[s.meId] && groups.some(g => g.id === p.groupId))
  const eventGroups = event ? s.groups.filter(g => event.sharedWith.includes(g.id)) : []

  return (
    <div className="home">
      <header className="top">
        <span className="wordmark">goodfew.</span>
        <button className="me" aria-label="Profile" onClick={() => open({ t: 'profile' })}><UserAvatar s={s} id={s.meId} size={40} /></button>
      </header>

      {event && (
        <RaceCard s={s} event={event} onOpen={() => go(`event-${event.id}`)}
          note={`${ordinalList(event.participants.map(p => (p.userId === s.meId ? 'You' : s.users.find(u => u.id === p.userId)?.name ?? '')))} running${eventGroups.length ? ` · ${eventGroups.map(g => g.name).join(', ')}` : ''}`} />
      )}

      {moments.map(m => {
        const key = `${m.goal.id}:${m.group.id}`
        const list = s.celebrations[key] ?? []
        const mine = m.userId === s.meId
        const who = mine ? 'You' : s.users.find(u => u.id === m.userId)?.name
        return (
          <Moment key={key} title={`${who} smashed it.`}
            meta={<><b>{km(m.value)}</b> km in {m.runs} {m.runs === 1 ? 'run' : 'runs'} · {m.group.name}</>}
            kudos={<Kudos tone="lime" count={list.length} mine={list.includes(s.meId)} disabled={mine} label={mine ? `${list.length} kudos on your goal` : `Celebrate ${who}'s goal`} onClick={() => a.toggleCelebrate(key)} />} />
        )
      })}

      <section aria-labelledby="mine-h" className="block">
        <div className="section-head">
          <h2 id="mine-h">Your running</h2>
          <button className="text-btn" onClick={() => open({ t: 'log' })}><Icon name="plus" size={18} /> Log run</button>
        </div>
        {goals.length ? (
          <ul className="rows">
            {goals.map(g => (
              <li key={g.id}><GoalRow s={s} goal={g} href="#goals" lead={<span className="lead"><Icon name="goals" size={20} /></span>} /></li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p className="empty-title">No goals yet</p>
            <p className="meta">Set a distance target, or add a race to train for.</p>
            <button className="btn-secondary" onClick={() => open({ t: 'goal' })}>Add a goal</button>
          </div>
        )}
        {runs.length > 0 ? <Chart title="Your distance" acts={runs} anchor={todayIso()} /> : (
          <div className="empty"><p className="empty-title">No runs yet</p><p className="meta">Log your first run to see your week here.</p></div>
        )}
        <div className="actions">
          <button className="btn-primary" onClick={() => open({ t: 'log' })}><Icon name="plus" size={20} /> Log a run</button>
          <button className="btn-secondary" onClick={() => open({ t: 'goal' })}><Icon name="goals" size={20} /> New goal</button>
        </div>
      </section>

      {pending.length > 0 && (
        <section className="block" aria-labelledby="inv-h">
          <div className="section-head"><h2 id="inv-h">Invitations</h2></div>
          <ul className="plans">{pending.map(p => <PlanRow key={p.id} s={s} plan={p} onRsvp={(id, r) => { a.rsvp(id, r); notify('Reply sent (simulated)') }} />)}</ul>
        </section>
      )}

      <section className="block" aria-labelledby="grp-h">
        <div className="section-head">
          <h2 id="grp-h">{groups.length ? 'From your groups' : 'Groups'}</h2>
          <a className="text-btn arrow-host" href="#groups">{groups.length ? 'See all' : 'Get started'} <Arrow dir="right" size={16} /></a>
        </div>
        {groups.length === 0 ? (
          <div className="empty">
            <p className="empty-title">Run with friends</p>
            <p className="meta">Create a group or join one with a code. Your runs stay private until you share them.</p>
            <div className="actions wide-actions">
              <button className="btn-primary" onClick={() => open({ t: 'createGroup' })}>Create a group</button>
              <button className="btn-secondary" onClick={() => open({ t: 'joinGroup' })}>Join a group</button>
            </div>
          </div>
        ) : feed.length ? <FeedList s={s} items={feed} onKudos={a.toggleKudos} /> : <p className="meta">Nothing shared yet. Activity from your groups appears here.</p>}
      </section>
    </div>
  )
}

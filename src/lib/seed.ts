import type { Goal, Run, Store } from '../types'

const p = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`

export function createSeed(): Store {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0)
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0)
  const mon = new Date(today); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7))
  const sun = new Date(mon); sun.setDate(sun.getDate() + 6)
  const add = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return isoDate(d) }

  const stamp = (daysAgo: number, h: number, m: number, clamp: boolean) => {
    const d = new Date(today)
    d.setDate(d.getDate() - daysAgo)
    if (clamp && d < monthStart) d.setTime(monthStart.getTime())
    d.setHours(h, m, 0, 0)
    return { date: isoDate(d), at: d.toISOString() }
  }
  const PACE: Record<string, number> = { andrew: 372, gregor: 345, sarah: 361, lisa: 388, priya: 330, tom: 400 }
  const run = (id: string, userId: string, daysAgo: number, distance: number, groups: string[], note?: string, h = 7, m = 30, clamp = true): Run => {
    const wobble = ((id.charCodeAt(id.length - 1) * 7) % 21) - 10
    return { id, userId, ...stamp(daysAgo, h, m, clamp), distance, durationSec: Math.round(distance * (PACE[userId] + wobble)), note, sharedWith: groups, kudos: [] }
  }

  const runs: Run[] = [
    run('a1', 'andrew', 16, 5.0, ['g1'], 'First one in.'),
    run('a2', 'andrew', 11, 8.2, ['g1', 'g2']),
    run('a3', 'andrew', 7, 6.8, ['g1']),
    run('a4', 'andrew', 3, 12.0, ['g1', 'g2'], 'Nearly talked myself out of it.'),
    run('a5', 'andrew', 2, 5.0, [], 'Easy one. Just for me.', 6, 50),
    run('o1', 'andrew', 20, 10.0, ['g1'], undefined, 7, 30, false),
    run('o2', 'andrew', 24, 12.0, [], undefined, 7, 30, false),
    run('o3', 'andrew', 28, 8.0, ['g1'], undefined, 7, 30, false),
    run('o4', 'andrew', 34, 10.0, ['g1'], undefined, 7, 30, false),
    run('g1r', 'gregor', 17, 10.0, ['g1']), run('g2r', 'gregor', 13, 9.0, ['g1']),
    run('g3r', 'gregor', 8, 11.0, ['g1']), run('g4r', 'gregor', 4, 8.0, ['g1']),
    run('g5r', 'gregor', 0, 8.0, ['g1'], 'Wet one today.', 8, 42),
    run('s1r', 'sarah', 15, 7.0, ['g1']), run('s2r', 'sarah', 10, 8.0, ['g1']),
    run('s3r', 'sarah', 5, 9.5, ['g1']), run('s4r', 'sarah', 1, 5.5, ['g1'], 'Lunch run. Done.', 12, 40),
    run('l1r', 'lisa', 14, 6.0, ['g1']), run('l2r', 'lisa', 9, 7.5, ['g1']), run('l3r', 'lisa', 1, 8.5, ['g1'], undefined, 18, 15),
    run('p1r', 'priya', 12, 10.0, ['g2']), run('p2r', 'priya', 6, 12.0, ['g2'], 'Hills.'), run('p3r', 'priya', 0, 6.0, ['g2'], undefined, 7, 5),
    run('t1r', 'tom', 9, 5.0, ['g2']), run('t2r', 'tom', 4, 6.0, ['g2'], 'Back at it.'),
  ]

  const monthGoal = (userId: string, target: number): Goal => ({
    id: `m-${userId}`, userId, kind: 'distance', period: 'month', target, startsOn: isoDate(monthStart), endsOn: isoDate(monthEnd), status: 'active',
  })
  const goals: Goal[] = [
    monthGoal('andrew', 50), monthGoal('gregor', 80), monthGoal('sarah', 30), monthGoal('lisa', 40), monthGoal('priya', 60), monthGoal('tom', 35),
    { id: 'w-andrew', userId: 'andrew', kind: 'distance', period: 'week', target: 20, startsOn: isoDate(mon), endsOn: isoDate(sun), status: 'active' },
    { id: 'r-andrew', userId: 'andrew', kind: 'runs', period: 'week', target: 3, startsOn: isoDate(mon), endsOn: isoDate(sun), status: 'active' },
    { id: 'old-andrew', userId: 'andrew', kind: 'distance', period: 'month', target: 40, startsOn: isoDate(lastMonthStart), endsOn: isoDate(lastMonthEnd), status: 'completed' },
  ]

  return {
    meId: 'andrew',
    onboarded: true,
    users: ['Andrew', 'Gregor', 'Sarah', 'Lisa', 'Priya', 'Tom'].map(n => ({ id: n.toLowerCase(), name: n })),
    groups: [
      { id: 'g1', name: 'Sunday Runners', description: 'Easy miles, big breakfasts.', memberIds: ['andrew', 'gregor', 'sarah', 'lisa'], code: 'SUNDAY', createdAt: add(-80) },
      { id: 'g2', name: 'Work Lot', memberIds: ['andrew', 'priya', 'tom'], code: 'WORKLOT', createdAt: add(-40) },
      { id: 'g3', name: 'Park Run Crew', description: 'Saturday mornings.', memberIds: ['priya', 'tom', 'gregor'], code: 'PARKRUN', createdAt: add(-200) },
    ],
    runs,
    goals,
    events: [
      { id: 'e1', ownerId: 'andrew', name: 'Edinburgh Half Marathon', date: add(24), distanceKm: 21.1, sharedWith: ['g1'],
        participants: [{ userId: 'andrew', target: { type: 'time', timeSec: 6900 } }, { userId: 'sarah', target: { type: 'finish' } }, { userId: 'lisa', target: { type: 'time', timeSec: 7800 } }] },
      { id: 'e2', ownerId: 'priya', name: 'Glasgow 10K', date: add(75), distanceKm: 10, sharedWith: ['g2'],
        participants: [{ userId: 'priya', target: { type: 'time', timeSec: 3300 } }] },
      { id: 'e3', ownerId: 'andrew', name: 'Spring Marathon', date: add(160), distanceKm: 42.2, sharedWith: [],
        participants: [{ userId: 'andrew', target: { type: 'finish' } }] },
    ],
    planned: [
      { id: 'pl1', groupId: 'g1', organiserId: 'sarah', date: add(2), time: '08:00', place: 'Victoria Park, main gate', distanceKm: 10,
        inviteeIds: ['andrew', 'gregor', 'sarah', 'lisa'], rsvps: { sarah: 'going', gregor: 'going' }, eventId: 'e1' },
    ],
    posts: [],
    nudges: [{ id: 'n1', fromId: 'sarah', toId: 'andrew', runId: 'a4', groupId: 'g1', text: 'Great effort. That one was hard.', at: stamp(2, 9, 5, false).at }],
    celebrations: {},
  }
}

/** A brand-new runner: none of Andrew's data, but the demo friends and groups exist so a code can be tried. */
export function emptyStore(name: string): Store {
  const d = createSeed()
  const drop = (id: string) => id !== 'andrew'
  return {
    ...d,
    meId: 'me',
    onboarded: false,
    users: [{ id: 'me', name }, ...d.users.filter(u => drop(u.id))],
    groups: d.groups.map(g => ({ ...g, memberIds: g.memberIds.filter(drop) })),
    runs: d.runs.filter(r => drop(r.userId)),
    goals: d.goals.filter(g => drop(g.userId)),
    events: d.events.filter(e => drop(e.ownerId)).map(e => ({ ...e, participants: e.participants.filter(p => drop(p.userId)) })),
    planned: d.planned.map(p => ({ ...p, inviteeIds: p.inviteeIds.filter(drop), rsvps: {} })),
    nudges: [], posts: [], celebrations: {},
  }
}

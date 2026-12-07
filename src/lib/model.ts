import type { Goal, Group, PlannedRun, RaceEvent, Run, Store, User } from '../types'
import { isoDate } from './seed'

export const todayIso = () => isoDate(new Date())
export const userOf = (s: Store, id: string): User | undefined => s.users.find(u => u.id === id)
export const nameOf = (s: Store, id: string) => (id === s.meId ? 'You' : userOf(s, id)?.name ?? 'Someone')
export const indexOf = (s: Store, id: string) => Math.max(0, s.users.findIndex(u => u.id === id))
export const myGroups = (s: Store): Group[] => s.groups.filter(g => g.memberIds.includes(s.meId))
export const groupOf = (s: Store, id: string) => s.groups.find(g => g.id === id)
export const myRuns = (s: Store): Run[] => s.runs.filter(r => r.userId === s.meId)

/** Runs a group can see: shared with that group and owned by one of its members. */
export function groupRuns(s: Store, groupId: string, userId?: string): Run[] {
  const g = groupOf(s, groupId)
  if (!g) return []
  return s.runs.filter(r => r.sharedWith.includes(groupId) && g.memberIds.includes(r.userId) && (!userId || r.userId === userId))
}

/** Runs I may see: my own, plus anything shared with a group I belong to. Each run appears once. */
export function visibleRuns(s: Store): Run[] {
  const mine = new Set(myGroups(s).map(g => g.id))
  return s.runs.filter(r => r.userId === s.meId || r.sharedWith.some(id => mine.has(id)))
}
export const canSeeRun = (s: Store, r: Run) => visibleRuns(s).some(x => x.id === r.id)
/** Groups (that I am also in) a run is shared with. */
export const sharedGroupsOf = (s: Store, r: Run) => s.groups.filter(g => r.sharedWith.includes(g.id))

const inRange = (r: { date: string }, from: string, to: string) => r.date >= from && r.date <= to
export function goalProgress(g: Goal, runs: Run[]) {
  const list = runs.filter(r => r.userId === g.userId && inRange(r, g.startsOn, g.endsOn))
  const value = g.kind === 'distance' ? list.reduce((t, r) => t + r.distance, 0) : list.length
  return { value, runs: list.length, last: [...list].sort((a, b) => b.date.localeCompare(a.date))[0]?.date, done: value >= g.target }
}
export const isEnded = (g: Goal) => g.endsOn < todayIso()
export const isLive = (g: Goal) => g.status === 'active' && !isEnded(g)
export const activeGoals = (s: Store, userId: string) => s.goals.filter(g => g.userId === userId && isLive(g))
export const monthGoal = (s: Store, userId: string) => activeGoals(s, userId).find(g => g.kind === 'distance' && g.period === 'month')
/** Goals a run counts towards (by date), for the run's owner. */
export const goalsForRun = (s: Store, r: Run) => s.goals.filter(g => g.userId === r.userId && g.status !== 'archived' && inRange(r, g.startsOn, g.endsOn))
export const eventsForRun = (s: Store, r: Run) =>
  s.events.filter(e => e.participants.some(p => p.userId === r.userId) && e.date >= r.date && daysBetween(r.date, e.date) <= 120)

export function daysBetween(a: string, b: string) {
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number)
  return Math.round((new Date(pb[0], pb[1] - 1, pb[2]).getTime() - new Date(pa[0], pa[1] - 1, pa[2]).getTime()) / 86400000)
}

export const upcomingEvents = (s: Store) => [...s.events].filter(e => e.date >= todayIso()).sort((a, b) => a.date.localeCompare(b.date))
export const myEvents = (s: Store) => upcomingEvents(s).filter(e => e.participants.some(p => p.userId === s.meId))
/** Events I can see: ones I take part in, own, or that are shared with one of my groups. */
export const visibleEvents = (s: Store) => {
  const mine = new Set(myGroups(s).map(g => g.id))
  return upcomingEvents(s).filter(e => e.ownerId === s.meId || e.participants.some(p => p.userId === s.meId) || e.sharedWith.some(id => mine.has(id)))
}
export const groupEvents = (s: Store, groupId: string): RaceEvent[] => upcomingEvents(s).filter(e => e.sharedWith.includes(groupId))
export const groupPlans = (s: Store, groupId: string): PlannedRun[] =>
  s.planned.filter(p => p.groupId === groupId && p.date >= todayIso()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

/** Members who hit their monthly goal using only runs shared with the group. */
export function groupAchievers(s: Store, groupId: string) {
  const g = groupOf(s, groupId)
  if (!g) return []
  return g.memberIds.flatMap(id => {
    const goal = monthGoal(s, id)
    if (!goal) return []
    const p = goalProgress(goal, groupRuns(s, groupId, id))
    return p.done ? [{ userId: id, goal, value: p.value, runs: p.runs }] : []
  })
}

export function targetText(t: { type: string; timeSec?: number }, fmt: (sec?: number) => string) {
  return t.type === 'time' ? `Under ${fmt(t.timeSec)}` : t.type === 'pb' ? 'Personal best' : 'Finish'
}

import type { Nudge, Post, Run, Store } from '../types'
import { sortKey } from './format'
import { groupRuns, myGroups, visibleRuns } from './model'

export type FeedItem =
  | { kind: 'run'; id: string; at: string; run: Run; groups: string[] }
  | { kind: 'post'; id: string; at: string; post: Post; groups: string[] }
  | { kind: 'nudge'; id: string; at: string; nudge: Nudge; groups: string[] }

const key = (date: string, at?: string) => sortKey(date, at)

/** Activity across the groups I am in. Each run appears once, however many groups it is shared with. */
export function homeFeed(s: Store): FeedItem[] {
  const mine = myGroups(s)
  const ids = new Set(mine.map(g => g.id))
  const name = (gid: string) => s.groups.find(g => g.id === gid)?.name ?? ''
  const runs: FeedItem[] = visibleRuns(s).filter(r => r.userId !== s.meId).map(r => ({
    kind: 'run', id: r.id, at: key(r.date, r.at), run: r, groups: r.sharedWith.filter(g => ids.has(g)).map(name),
  }))
  const posts: FeedItem[] = s.posts.filter(p => ids.has(p.groupId)).map(p => ({ kind: 'post', id: p.id, at: p.at, post: p, groups: [name(p.groupId)] }))
  const nudges: FeedItem[] = s.nudges.filter(n => n.toId === s.meId).map(n => ({ kind: 'nudge', id: n.id, at: n.at, nudge: n, groups: [] }))
  return [...runs, ...posts, ...nudges].sort((a, b) => b.at.localeCompare(a.at))
}

export function groupFeed(s: Store, groupId: string): FeedItem[] {
  const runs: FeedItem[] = groupRuns(s, groupId).map(r => ({ kind: 'run', id: r.id, at: key(r.date, r.at), run: r, groups: [] }))
  const posts: FeedItem[] = s.posts.filter(p => p.groupId === groupId).map(p => ({ kind: 'post', id: p.id, at: p.at, post: p, groups: [] }))
  return [...runs, ...posts].sort((a, b) => b.at.localeCompare(a.at))
}

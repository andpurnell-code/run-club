export interface User { id: string; name: string; photo?: string }

/** A run belongs to one user. Groups only see it through sharedWith. */
export interface Run {
  id: string
  userId: string
  date: string
  at?: string
  distance: number
  durationSec?: number
  note?: string
  sharedWith: string[]
  kudos: string[]
}

export type GoalKind = 'distance' | 'runs'
export type GoalStatus = 'active' | 'completed' | 'archived'
export interface Goal {
  id: string
  userId: string
  kind: GoalKind
  period: 'week' | 'month'
  target: number
  startsOn: string
  endsOn: string
  status: GoalStatus
}

export type TargetType = 'finish' | 'time' | 'pb'
export interface EventTarget { type: TargetType; timeSec?: number }
export interface RaceEvent {
  id: string
  ownerId: string
  name: string
  date: string
  distanceKm: number
  sharedWith: string[]
  participants: { userId: string; target: EventTarget }[]
}

export interface Group { id: string; name: string; description?: string; memberIds: string[]; code: string; createdAt: string }

export type Rsvp = 'going' | 'maybe' | 'no'
export interface PlannedRun {
  id: string
  groupId: string
  organiserId: string
  date: string
  time: string
  place: string
  distanceKm?: number
  inviteeIds: string[]
  rsvps: Record<string, Rsvp>
  eventId?: string
}

export interface Post { id: string; groupId: string; fromId: string; text: string; at: string }
export interface Nudge { id: string; fromId: string; toId: string; runId?: string; groupId?: string; text: string; at: string }

export interface Store {
  meId: string
  onboarded: boolean
  users: User[]
  groups: Group[]
  runs: Run[]
  goals: Goal[]
  events: RaceEvent[]
  planned: PlannedRun[]
  posts: Post[]
  nudges: Nudge[]
  celebrations: Record<string, string[]>
}

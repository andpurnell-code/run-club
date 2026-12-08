import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventTarget, Goal, Group, PlannedRun, RaceEvent, Rsvp, Run, Store } from '../types'
import { createSeed, emptyStore, isoDate } from './seed'
import { api, fetchRemote } from './remote'

const KEY = 'goodfew-store-v4'
const localKey = (uid: string) => `goodfew-local-${uid}`
const uid = () => Math.random().toString(36).slice(2, 9)
const uuid = () => crypto.randomUUID()

/** Demo mode: the whole store lives in this browser. */
function load(): Store {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) } catch { /* use seed */ }
  return createSeed()
}
/** Signed-in mode: people, groups and runs come from the server. Goals, events, plans, posts and nudges are still device-only. */
type LocalOnly = Pick<Store, 'goals' | 'events' | 'planned' | 'posts' | 'nudges' | 'celebrations'>
function loadSignedIn(meId: string): Store {
  let l: Partial<LocalOnly> = {}
  try { const raw = localStorage.getItem(localKey(meId)); if (raw) l = JSON.parse(raw) } catch { /* none */ }
  return { meId, onboarded: false, users: [], groups: [], runs: [], goals: l.goals ?? [], events: l.events ?? [], planned: l.planned ?? [], posts: l.posts ?? [], nudges: l.nudges ?? [], celebrations: l.celebrations ?? {} }
}
function save(s: Store, signedIn: boolean) {
  try {
    if (!signedIn) { localStorage.setItem(KEY, JSON.stringify(s)); return }
    const l: LocalOnly = { goals: s.goals, events: s.events, planned: s.planned, posts: s.posts, nudges: s.nudges, celebrations: s.celebrations }
    localStorage.setItem(localKey(s.meId), JSON.stringify(l))
  } catch { /* storage unavailable */ }
}

export type NewRun = { date: string; at?: string; distance: number; durationSec?: number; note?: string; sharedWith: string[] }
export type Actions = ReturnType<typeof useStore>['actions']

export function useStore(userId: string | null = null) {
  const signedIn = !!userId
  const [state, setState] = useState<Store>(() => (userId ? loadSignedIn(userId) : load()))
  const [ready, setReady] = useState(!userId)
  const [syncError, setSyncError] = useState<string | null>(null)
  const commit = useCallback((fn: (s: Store) => Store) => setState(prev => { const next = fn(prev); save(next, signedIn); return next }), [signedIn])

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      const r = await fetchRemote(userId)
      setState(prev => {
        const photo = prev.users.find(u => u.id === userId)?.photo
        const users = r.users.map(u => (u.id === userId && photo ? { ...u, photo } : u))
        return { ...prev, meId: userId, users, groups: r.groups, runs: r.runs, onboarded: r.onboarded }
      })
      setSyncError(null)
    } catch (e) { setSyncError(e instanceof Error ? e.message : 'Could not reach the server') }
    setReady(true)
  }, [userId])
  const pending = useRef(0)
  /** Run a server write, then re-sync. On failure the local optimistic change is rolled back by the refresh. */
  const remote = useCallback(async (fn: () => Promise<unknown>) => {
    pending.current++
    try { await fn() } catch (e) { setSyncError(e instanceof Error ? e.message : 'Could not save') }
    finally { pending.current--; await refresh() }
  }, [refresh])
  useEffect(() => {
    if (!userId) return
    const first = window.setTimeout(() => { void refresh() }, 0)
    const on = () => { if (document.visibilityState === 'visible' && pending.current === 0) refresh() }
    document.addEventListener('visibilitychange', on)
    const t = window.setInterval(on, 30000)
    return () => { window.clearTimeout(first); document.removeEventListener('visibilitychange', on); window.clearInterval(t) }
  }, [userId, refresh])
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

  const actions = {
    logRun: (r: NewRun) => {
      const id = signedIn ? uuid() : uid()
      commit(s => ({ ...s, runs: [...s.runs, { id, userId: s.meId, kudos: [], ...r }] }))
      if (signedIn) void remote(() => api.insertRun({ id, ...r }))
    },
    updateRun: (id: string, patch: Partial<Run>) => {
      commit(s => ({ ...s, runs: s.runs.map(r => (r.id === id && r.userId === s.meId ? { ...r, ...patch } : r)) }))
      if (signedIn) void remote(() => api.updateRun(id, patch))
    },
    deleteRun: (id: string) => {
      commit(s => ({ ...s, runs: s.runs.filter(r => !(r.id === id && r.userId === s.meId)) }))
      if (signedIn) void remote(() => api.deleteRun(id))
    },
    toggleKudos: (runId: string) => {
      const run = state.runs.find(r => r.id === runId)
      if (!run || run.userId === state.meId) return
      const on = !run.kudos.includes(state.meId)
      commit(s => ({ ...s, runs: s.runs.map(r => (r.id === runId ? { ...r, kudos: toggle(r.kudos, s.meId) } : r)) }))
      if (signedIn) void remote(() => api.setKudos(runId, state.meId, on))
    },
    toggleCelebrate: (key: string) => commit(s => ({ ...s, celebrations: { ...s.celebrations, [key]: toggle(s.celebrations[key] ?? [], s.meId) } })),

    createGroup: async (name: string, description?: string): Promise<Group> => {
      if (signedIn) {
        const g = await api.createGroup(name, description)
        await refresh()
        return { id: g.id, name: g.name, code: g.code, description, memberIds: [], createdAt: isoDate(new Date()) }
      }
      const g: Group = { id: uid(), name, description, memberIds: [], code: name.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase() + Math.floor(10 + Math.random() * 89), createdAt: isoDate(new Date()) }
      commit(s => ({ ...s, groups: [...s.groups, { ...g, memberIds: [s.meId] }] }))
      return g
    },
    /** Returns the group, 'member' if already in it, or null when the code is unknown. */
    joinGroup: async (code: string, current: Store): Promise<Group | 'member' | null> => {
      if (signedIn) {
        const mine = current.groups.find(x => x.code.toLowerCase() === code.trim().toLowerCase())
        if (mine) return 'member'
        const g = await api.joinGroup(code)
        if (!g) return null
        await refresh()
        return { id: g.id, name: g.name, code: g.code, memberIds: [], createdAt: isoDate(new Date()) }
      }
      const g = current.groups.find(x => x.code.toLowerCase() === code.trim().toLowerCase())
      if (!g) return null
      if (g.memberIds.includes(current.meId)) return 'member'
      commit(s => ({ ...s, groups: s.groups.map(x => (x.id === g.id ? { ...x, memberIds: [...x.memberIds, s.meId] } : x)) }))
      return g
    },
    post: (groupId: string, text: string) => commit(s => ({ ...s, posts: [...s.posts, { id: uid(), groupId, fromId: s.meId, text, at: new Date().toISOString() }] })),
    nudge: (toId: string, text: string, runId?: string, groupId?: string) =>
      commit(s => ({ ...s, nudges: [...s.nudges, { id: uid(), fromId: s.meId, toId, runId, groupId, text, at: new Date().toISOString() }] })),
    planRun: (p: Omit<PlannedRun, 'id' | 'organiserId' | 'rsvps'>) =>
      commit(s => ({ ...s, planned: [...s.planned, { ...p, id: uid(), organiserId: s.meId, rsvps: { [s.meId]: 'going' } }] })),
    rsvp: (planId: string, status: Rsvp) => commit(s => ({ ...s, planned: s.planned.map(p => (p.id === planId ? { ...p, rsvps: { ...p.rsvps, [s.meId]: status } } : p)) })),

    saveGoal: (g: Omit<Goal, 'id' | 'userId'> & { id?: string }) =>
      commit(s => g.id
        ? { ...s, goals: s.goals.map(x => (x.id === g.id ? { ...x, ...g } : x)) }
        : { ...s, goals: [...s.goals, { ...g, id: uid(), userId: s.meId }] }),
    setGoalStatus: (id: string, status: Goal['status']) => commit(s => ({ ...s, goals: s.goals.map(x => (x.id === id ? { ...x, status } : x)) })),

    saveEvent: (e: { id?: string; name: string; date: string; distanceKm: number; sharedWith: string[]; target: EventTarget }) =>
      commit(s => e.id
        ? { ...s, events: s.events.map(x => (x.id === e.id ? { ...x, name: e.name, date: e.date, distanceKm: e.distanceKm, sharedWith: e.sharedWith,
            participants: x.participants.map(pp => (pp.userId === s.meId ? { ...pp, target: e.target } : pp)) } : x)) }
        : { ...s, events: [...s.events, { id: uid(), ownerId: s.meId, name: e.name, date: e.date, distanceKm: e.distanceKm, sharedWith: e.sharedWith, participants: [{ userId: s.meId, target: e.target }] }] }),
    joinEvent: (id: string, target: EventTarget) => commit(s => ({ ...s, events: s.events.map(x => (x.id === id
      ? { ...x, participants: [...x.participants.filter(pp => pp.userId !== s.meId), { userId: s.meId, target }] } : x)) })),
    leaveEvent: (id: string) => commit(s => ({ ...s, events: s.events.map(x => (x.id === id ? { ...x, participants: x.participants.filter(pp => pp.userId !== s.meId) } : x)) })),
    deleteEvent: (id: string) => commit(s => ({ ...s, events: s.events.filter(x => !(x.id === id && x.ownerId === s.meId)) })),

    setProfile: (name: string, photo?: string) => {
      commit(s => ({ ...s, users: s.users.map(u => (u.id === s.meId ? { ...u, name, photo } : u)) }))
      if (signedIn) void remote(() => api.setProfile(state.meId, { name }))
    },
    finishOnboarding: () => {
      commit(s => ({ ...s, onboarded: true }))
      if (signedIn) void remote(() => api.setProfile(state.meId, { onboarded: true }))
    },
    startNewRunner: (name: string) => {
      if (signedIn) { commit(s => ({ ...s, users: s.users.map(u => (u.id === s.meId ? { ...u, name } : u)) })); void remote(() => api.setProfile(state.meId, { name })); return }
      commit(() => emptyStore(name))
    },
    resetDemo: () => commit(() => createSeed()),
    setName: (name: string) => {
      commit(s => ({ ...s, users: s.users.map(u => (u.id === s.meId ? { ...u, name } : u)) }))
      if (signedIn) void remote(() => api.setProfile(state.meId, { name }))
    },
  }
  return { state, actions, ready, syncError, signedIn }
}

export type { RaceEvent }

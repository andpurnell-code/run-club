import type { Group, Run, Store, User } from '../types'
import { supabase } from './supabase'

const db = () => { if (!supabase) throw new Error('Backend not configured'); return supabase }
const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data as T }

export type Remote = Pick<Store, 'users' | 'groups' | 'runs'> & { onboarded: boolean }

/** Everything the signed-in user is allowed to see. Row-level security does the filtering. */
export async function fetchRemote(meId: string): Promise<Remote> {
  const c = db()
  const [profiles, groups, members, runs, links, kudos] = await Promise.all([
    c.from('profiles').select('id,name,photo_url,onboarded'),
    c.from('groups').select('id,name,description,code,created_at'),
    c.from('group_members').select('group_id,user_id'),
    c.from('runs').select('id,user_id,run_date,started_at,distance_km,duration_sec,note').order('run_date', { ascending: false }).limit(1000),
    c.from('run_groups').select('run_id,group_id'),
    c.from('kudos').select('run_id,user_id'),
  ])
  const P = must(profiles), G = must(groups), M = must(members), R = must(runs), L = must(links), K = must(kudos)
  const users: User[] = P.map(p => ({ id: p.id, name: p.name, photo: p.photo_url ?? undefined }))
  const gs: Group[] = G.map(g => ({
    id: g.id, name: g.name, description: g.description ?? undefined, code: g.code, createdAt: String(g.created_at).slice(0, 10),
    memberIds: M.filter(m => m.group_id === g.id).map(m => m.user_id),
  }))
  const rs: Run[] = R.map(r => ({
    id: r.id, userId: r.user_id, date: r.run_date, at: r.started_at ?? undefined,
    distance: Number(r.distance_km), durationSec: r.duration_sec ?? undefined, note: r.note ?? undefined,
    sharedWith: L.filter(l => l.run_id === r.id).map(l => l.group_id),
    kudos: K.filter(k => k.run_id === r.id).map(k => k.user_id),
  }))
  return { users, groups: gs, runs: rs, onboarded: !!P.find(p => p.id === meId)?.onboarded }
}

export const api = {
  async insertRun(r: { id: string; date: string; at?: string; distance: number; durationSec?: number; note?: string; sharedWith: string[] }) {
    const c = db()
    must(await c.from('runs').insert({ id: r.id, run_date: r.date, started_at: r.at ?? null, distance_km: r.distance, duration_sec: r.durationSec ?? null, note: r.note ?? null }).select('id'))
    if (r.sharedWith.length) must(await c.rpc('set_run_sharing', { p_run: r.id, p_groups: r.sharedWith }))
  },
  async updateRun(id: string, p: Partial<Run>) {
    const c = db()
    const row: Record<string, unknown> = {}
    if (p.date !== undefined) row.run_date = p.date
    if (p.at !== undefined) row.started_at = p.at
    if (p.distance !== undefined) row.distance_km = p.distance
    if ('durationSec' in p) row.duration_sec = p.durationSec ?? null
    if ('note' in p) row.note = p.note ?? null
    if (Object.keys(row).length) must(await c.from('runs').update(row).eq('id', id).select('id'))
    if (p.sharedWith) must(await c.rpc('set_run_sharing', { p_run: id, p_groups: p.sharedWith }))
  },
  async deleteRun(id: string) { must(await db().from('runs').delete().eq('id', id).select('id')) },
  async setKudos(runId: string, userId: string, on: boolean) {
    const c = db()
    if (on) must(await c.from('kudos').upsert({ run_id: runId, user_id: userId }).select('run_id'))
    else must(await c.from('kudos').delete().eq('run_id', runId).eq('user_id', userId).select('run_id'))
  },
  async createGroup(name: string, description?: string) {
    const g = must(await db().rpc('create_group', { p_name: name, p_description: description ?? null })) as { id: string; name: string; code: string }
    return g
  },
  /** Resolves to the group, or null when the code is unknown. */
  async joinGroup(code: string) {
    const r = await db().rpc('join_group', { p_code: code })
    if (r.error) { if (r.error.message.includes('unknown code')) return null; throw new Error(r.error.message) }
    return r.data as { id: string; name: string; code: string }
  },
  async setProfile(id: string, p: { name?: string; photo?: string | null; onboarded?: boolean }) {
    const row: Record<string, unknown> = {}
    if (p.name !== undefined) row.name = p.name
    if (p.photo !== undefined) row.photo_url = p.photo
    if (p.onboarded !== undefined) row.onboarded = p.onboarded
    must(await db().from('profiles').update(row).eq('id', id).select('id'))
  },
}

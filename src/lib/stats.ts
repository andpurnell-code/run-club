type Activity = { date: string; distance: number }
import { dayDate, shortDate } from './format'

export type Mode = 'week' | 'month'
export interface Bucket { key: string; label: string; caption: string; value: number; runs: number; future: boolean; anchor: boolean }

const p = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
const parse = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d) }
const add = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const monday = (d: Date) => add(d, -((d.getDay() + 6) % 7))
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec']

export function buckets(acts: Activity[], mode: Mode, anchorIso: string, now = new Date()): Bucket[] {
  const today = iso(now)
  const anchor = parse(anchorIso)
  const sum = (from: string, to: string) => {
    const list = acts.filter(a => a.date >= from && a.date <= to)
    return { value: list.reduce((s, a) => s + a.distance, 0), runs: list.length }
  }
  if (mode === 'week') {
    const start = monday(anchor)
    return Array.from({ length: 7 }, (_, i) => {
      const day = iso(add(start, i))
      return { key: day, label: 'MTWTFSS'[i], caption: dayDate(day), ...sum(day, day), future: day > today, anchor: day === anchorIso.slice(0, 10) }
    })
  }
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const out: Bucket[] = []
  for (let s = monday(first); s <= last; s = add(s, 7)) {
    const from = iso(s), to = iso(add(s, 6))
    const sd = s.getDate(), ed = add(s, 6)
    const caption = s.getMonth() === ed.getMonth() ? `${sd}–${ed.getDate()} ${MONTHS[ed.getMonth()]}` : `${shortDate(from)} – ${shortDate(to)}`
    out.push({ key: from, label: s.getMonth() === anchor.getMonth() ? String(sd) : `${sd} ${MONTHS[s.getMonth()]}`, caption, ...sum(from, to), future: from > today, anchor: anchorIso.slice(0, 10) >= from && anchorIso.slice(0, 10) <= to })
  }
  return out
}

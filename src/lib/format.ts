const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec']
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const parseDay = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d) }

export const monthName = (iso: string) => MONTH_LONG[parseDay(iso).getMonth()]

export function km(n: number): string {
  const r = Math.round(n * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}

export function daysUntil(iso: string, now = new Date()): number {
  return Math.round((parseDay(iso).getTime() - startOfDay(now).getTime()) / 86400000)
}

export function shortDate(iso: string): string {
  const d = parseDay(iso)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function relativeDay(iso: string, now = new Date()): string {
  const diff = daysUntil(iso, now)
  if (diff === 0) return 'Today'
  if (diff === -1) return 'Yesterday'
  return shortDate(iso)
}

export function whenLabel(date: string, at?: string, now = new Date()): string {
  const day = relativeDay(date, now)
  if (!at) return day
  const time = new Date(at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
  return `${day} · ${time}`
}

export const sortKey = (date: string, at?: string) => at ?? `${date}T12:00:00`

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function dayDate(iso: string): string {
  const d = parseDay(iso)
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function longDate(iso: string): string {
  const d = parseDay(iso)
  return `${WEEKDAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTH_LONG[d.getMonth()]}`
}

export function clock(at?: string): string {
  return at ? new Date(at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }) : ''
}

export function duration(sec?: number): string {
  if (!sec) return ''
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60)
  const p = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`
}

export function pace(distanceKm: number, sec?: number): string {
  if (!sec || !distanceKm) return ''
  const per = sec / distanceKm
  return `${Math.floor(per / 60)}:${String(Math.round(per % 60)).padStart(2, '0')}`
}

/** Parses 46:20, 1:02:10 or plain minutes. Returns undefined when blank, null when invalid. */
export function parseDuration(text: string): number | undefined | null {
  const t = text.trim()
  if (!t) return undefined
  const parts = t.split(':').map(p => Number(p))
  if (parts.some(n => !Number.isFinite(n) || n < 0)) return null
  if (parts.length === 1) return parts[0] > 0 ? Math.round(parts[0] * 60) : null
  if (parts.length === 2) return parts[0] * 60 + parts[1] > 0 ? parts[0] * 60 + parts[1] : null
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  return null
}

export function lastRan(date: string, now = new Date()): string {
  const diff = -daysUntil(date, now)
  if (diff <= 0) return 'today'
  if (diff === 1) return 'yesterday'
  if (diff < 7) return `${diff} days ago`
  return shortDate(date)
}

export const ordinalList = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

import { useMemo, useState } from 'react'
import { buckets } from '../lib/stats'
import type { Mode } from '../lib/stats'
import { km, monthName, shortDate } from '../lib/format'

type Pt = { date: string; distance: number }
const BAR_H = 72

/**
 * Week / Month distance chart. With `focus` the anchor's bar is selected (used on a run's detail page);
 * otherwise it opens on the period total and a tapped bar shows that day or week.
 */
export default function Chart({ title, acts, anchor, defaultMode = 'week', focus = false }: { title: string; acts: Pt[]; anchor: string; defaultMode?: Mode; focus?: boolean }) {
  const [mode, setMode] = useState<Mode>(defaultMode)
  const [picked, setPicked] = useState<string | null>(null)
  const data = useMemo(() => buckets(acts, mode, anchor), [acts, mode, anchor])
  const anchorKey = data.find(b => b.anchor)?.key
  const selKey = data.some(b => b.key === picked) ? picked : focus ? anchorKey : null
  const sel = data.find(b => b.key === selKey)
  const total = data.reduce((t, b) => t + b.value, 0)
  const runs = data.reduce((t, b) => t + b.runs, 0)
  const max = Math.max(...data.map(b => b.value), 1)
  const unit = mode === 'week' ? 'day' : 'week'
  const caption = sel ? sel.caption : mode === 'week' ? `Week of ${shortDate(data[0].key)}` : monthName(anchor)
  const value = sel ? sel.value : total
  const count = sel ? sel.runs : runs

  return (
    <div className="chart">
      <div className="chart-head">
        <span className="chart-title">{title}</span>
        <div className="seg" role="group" aria-label="Chart range">
          {(['week', 'month'] as Mode[]).map(m => (
            <button key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setPicked(null) }}>{m === 'week' ? 'Week' : 'Month'}</button>
          ))}
        </div>
      </div>
      <div className="chart-read" aria-live="polite">
        <span className="chart-val"><b>{km(value)}</b> km</span>
        <span className="meta">{caption} · {count} {count === 1 ? 'run' : 'runs'}</span>
      </div>
      <div className="bars" role="group" aria-label={`Distance by ${unit}`}>
        {data.map(b => (
          <button
            key={b.key}
            className={`bar-col${b.key === selKey ? ' sel' : ''}${b.future ? ' future' : ''}${b.anchor ? ' anchor' : ''}${!selKey ? ' all' : ''}`}
            aria-pressed={b.key === selKey}
            aria-label={`${b.caption}: ${km(b.value)} km, ${b.runs} ${b.runs === 1 ? 'run' : 'runs'}`}
            onClick={() => setPicked(b.key === picked ? null : b.key)}
          >
            <span className="bar-track"><span className="bar-fill" style={{ height: Math.max(b.value ? 4 : 2, (b.value / max) * BAR_H) }} /></span>
            <span className="bar-label">{b.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

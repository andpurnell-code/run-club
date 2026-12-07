import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

const TINTS = [
  { bg: '#e3e5d6', fg: '#23261c' },
  { bg: '#dde1e6', fg: '#1f252b' },
  { bg: '#e8e4dd', fg: '#2a2620' },
  { bg: '#e0e6da', fg: '#202a1d' },
]

/** Photo from a member's upload or /avatars/<id>.jpg, with initials as the fallback. */
export function Avatar({ name, index, size = 44, src, id }: { name: string; index: number; size?: number; src?: string; id?: string }) {
  const t = TINTS[index % TINTS.length]
  const candidate = src ?? (id ? `${import.meta.env.BASE_URL}avatars/${id}.jpg` : undefined)
  const [failed, setFailed] = useState<string | null>(null)
  const showImg = candidate && failed !== candidate
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, background: t.bg, color: t.fg, fontSize: Math.round(size * 0.42) , borderRadius: '50%' }}
    >
      {showImg
        ? <img src={candidate} alt="" width={size} height={size} onError={() => setFailed(candidate)} />
        : name.trim()[0]?.toUpperCase()}
    </span>
  )
}

const paths: Record<string, ReactNode> = {
  home: <path d="M4 11.2 12 4l8 7.2V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  activity: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M7.5 13h2l1.5-3.5 2.2 6 1.6-3.5h1.7" /></>,
  runs: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" /></>,
  goals: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" /></>,
  groups: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19c.3-3.2 2.7-5 6-5s5.7 1.8 6 5M16 5.6a3.2 3.2 0 0 1 0 5.8M18 14.3c1.7.6 2.8 2 3 4.7" /></>,
  invite: <><circle cx="9.5" cy="8.5" r="3.5" /><path d="M3 20c.4-3.4 3-5.5 6.5-5.5 1.2 0 2.3.2 3.2.7M18 13v6M15 16h6" /></>,
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plan: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16M12 13v5M9.5 15.5h5" /></>,
  chat: <path d="M20 11.5a7.5 7.5 0 0 1-10.8 6.7L4.5 19.5l1.3-4.4A7.5 7.5 0 1 1 20 11.5z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  edit: <path d="M5 19l1-4L16.5 4.5a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L9 18zM14.5 6.5l3 3" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  camera: <><path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
}

export function Icon({ name, size = 22, filled = false }: { name: string; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'check' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  )
}

/**
 * Directional arrow system. One drawing, four directions, square caps.
 *  up-right = open a detail   down = expand or switch   right = continue
 * Hover or focus on the parent (.arrow-host) sends the arrow out and brings a copy in behind it.
 */
const ARROW_PATH = 'M4 12h15.5M12.5 5l7 7-7 7'
const ROT = { right: 0, 'up-right': -45, down: 90, up: -90, left: 180 } as const

export function Arrow({ dir, size = 20 }: { dir: keyof typeof ROT; size?: number }) {
  const glyph = (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" style={{ transform: `rotate(${ROT[dir]}deg)` }} aria-hidden="true" focusable="false">
      <path d={ARROW_PATH} />
    </svg>
  )
  return (
    <span className={`arrow a-${dir}`} style={{ width: size, height: size }} aria-hidden="true">
      <span className="a-out">{glyph}</span>
      <span className="a-in">{glyph}</span>
    </span>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('input,textarea,button')?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); prev?.focus() }
  }, [onClose])
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref} onClick={e => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { useStore } from './lib/store'
import SheetHost from './components/Sheets'
import type { SheetState } from './components/Sheets'
import Home from './screens/Home'
import { Groups, GroupDetail, GroupActivity, MemberProfile } from './screens/Groups'
import { Runs, RunDetail } from './screens/Runs'
import { Goals, EventDetail } from './screens/Goals'
import Onboarding from './screens/Onboarding'
import SignIn from './screens/SignIn'
import { supabase, backendConfigured } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'
import { Icon } from './ui'
import './index.css'

type Route =
  | { name: 'home' | 'groups' | 'runs' | 'goals' | 'welcome' }
  | { name: 'group' | 'groupact' | 'run' | 'event'; id: string }
  | { name: 'member'; id: string; uid: string }

function parse(hash: string): Route {
  const h = hash.replace(/^#/, '')
  if (h === 'groups' || h === 'runs' || h === 'goals' || h === 'welcome') return { name: h }
  const [head, ...rest] = h.split('-')
  const tail = rest.join('-')
  if ((head === 'group' || head === 'groupact' || head === 'run' || head === 'event') && tail) return { name: head, id: tail }
  if (head === 'member' && rest.length >= 2) return { name: 'member', id: rest[0], uid: rest.slice(1).join('-') }
  return { name: 'home' }
}

const NAV = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'groups', label: 'Groups', icon: 'groups' },
  { id: 'runs', label: 'Runs', icon: 'activity' },
  { id: 'goals', label: 'Goals', icon: 'goals' },
] as const

const DEMO_KEY = 'goodfew-demo'

/** Chooses between signed-in mode (Supabase) and local demo mode. */
export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(backendConfigured ? undefined : null)
  const [demo, setDemo] = useState(() => { try { return localStorage.getItem(DEMO_KEY) === '1' } catch { return false } })

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, sess) => { setSession(sess); if (sess) window.location.hash = window.location.hash.includes('access_token') ? '' : window.location.hash })
    return () => data.subscription.unsubscribe()
  }, [])

  const chooseDemo = (on: boolean) => { setDemo(on); try { if (on) localStorage.setItem(DEMO_KEY, '1'); else localStorage.removeItem(DEMO_KEY) } catch { /* ignore */ } }

  if (backendConfigured) {
    if (session === undefined) return <div className="app"><main className="screen" /></div>
    if (!session && !demo) return <div className="app"><main className="screen"><SignIn onDemo={() => chooseDemo(true)} /></main></div>
  }
  return <Shell key={session?.user.id ?? 'demo'} userId={session?.user.id ?? null} onLeaveDemo={() => chooseDemo(false)} />
}

function Shell({ userId, onLeaveDemo }: { userId: string | null; onLeaveDemo: () => void }) {
  const { state: s, actions: a, ready, syncError } = useStore(userId)
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const on = () => { setRoute(parse(window.location.hash)); setSheet(null); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2800)
    return () => window.clearTimeout(t)
  }, [toast])

  const notify = useCallback((m: string) => setToast(m), [])
  const go = useCallback((hash: string) => { window.location.hash = hash }, [])
  const close = useCallback(() => setSheet(null), [])
  const open = useCallback((sh: SheetState) => setSheet(sh), [])

  const onboarding = !s.onboarded || route.name === 'welcome'
  const p = { s, a, open, notify, go }
  void onLeaveDemo

  const active = onboarding ? '' : ({ home: 'home', groups: 'groups', group: 'groups', groupact: 'groups', member: 'groups', runs: 'runs', run: 'runs', goals: 'goals', event: 'goals', welcome: '' } as const)[route.name]

  return (
    <div className="app">
      <main className="screen" id="main">
        {syncError && <p className="error" role="alert">Couldn’t sync: {syncError}</p>}
        {!ready && <p className="meta">Loading…</p>}
        {ready && onboarding && <Onboarding {...p} />}
        {ready && !onboarding && route.name === 'home' && <Home {...p} />}
        {ready && !onboarding && route.name === 'groups' && <Groups {...p} />}
        {ready && !onboarding && route.name === 'group' && <GroupDetail {...p} id={route.id} />}
        {ready && !onboarding && route.name === 'groupact' && <GroupActivity {...p} id={route.id} />}
        {ready && !onboarding && route.name === 'member' && <MemberProfile {...p} id={route.id} uid={route.uid} />}
        {ready && !onboarding && route.name === 'runs' && <Runs {...p} />}
        {ready && !onboarding && route.name === 'run' && <RunDetail {...p} id={route.id} />}
        {ready && !onboarding && route.name === 'goals' && <Goals {...p} />}
        {ready && !onboarding && route.name === 'event' && <EventDetail {...p} id={route.id} />}
      </main>

      {!onboarding && (
        <nav className="nav" aria-label="Main">
          <div className="nav-inner">
            {NAV.map(n => (
              <a key={n.id} href={`#${n.id}`} className={active === n.id ? 'active' : ''} aria-current={active === n.id ? 'page' : undefined}>
                <Icon name={n.icon} size={26} /><span>{n.label}</span>
              </a>
            ))}
          </div>
        </nav>
      )}

      <div className="toast" role="status" aria-live="polite">{toast}</div>
      <SheetHost sheet={sheet} s={s} a={a} close={close} notify={notify} go={go} />
    </div>
  )
}

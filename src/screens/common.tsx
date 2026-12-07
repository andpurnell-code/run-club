import type { Store } from '../types'
import type { Actions } from '../lib/store'
import type { SheetState } from '../components/Sheets'
import { Arrow } from '../ui'

export interface P { s: Store; a: Actions; open: (sh: SheetState) => void; notify: (m: string) => void; go: (hash: string) => void }

export function Back({ label, to }: { label: string; to: string }) {
  return (
    <a className="back arrow-host" href={`#${to}`}><Arrow dir="left" size={18} /> {label}</a>
  )
}

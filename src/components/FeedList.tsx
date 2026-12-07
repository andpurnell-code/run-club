import type { Store } from '../types'
import type { FeedItem } from '../lib/feed'
import { PostRow, RunRow, UserAvatar } from './Rows'
import { clock, relativeDay } from '../lib/format'
import { nameOf } from '../lib/model'

export default function FeedList({ s, items, onKudos }: { s: Store; items: FeedItem[]; onKudos: (id: string) => void }) {
  return (
    <ul className="feed">
      {items.map(it => {
        if (it.kind === 'run') return <RunRow key={it.id} s={s} run={it.run} tag={it.groups.join(', ') || undefined} onKudos={onKudos} />
        if (it.kind === 'post') return <PostRow key={it.id} s={s} fromId={it.post.fromId} text={it.post.text} at={it.post.at} tag={it.groups.join(', ') || undefined} />
        const n = it.nudge
        return (
          <li key={it.id} className="feed-item">
            <div className="feed-link static">
              <UserAvatar s={s} id={n.fromId} size={40} />
              <div className="feed-body">
                <div className="feed-who"><span>{nameOf(s, n.fromId)} encouraged you</span><span className="meta">{relativeDay(n.at.slice(0, 10))} · {clock(n.at)}</span></div>
                <p className="feed-msg">{n.text}</p>
                <p className="feed-tag">Only you can see this</p>
              </div>
            </div>
            <span className="kudos-spacer" />
          </li>
        )
      })}
    </ul>
  )
}

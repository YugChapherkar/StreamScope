import React, { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Radio,
  Layers,
  Clapperboard,
  BookOpen,
} from 'lucide-react'
import guide from '../../GUIDE.md?raw'
import './docs.css'

const sections = guide
  .split(/^## /m)
  .slice(1)
  .map((chunk) => {
    const [title, ...lines] = chunk.split('\n')
    return { title, body: lines.join('\n'), id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-') }
  })
function CodeBlock({ children }: React.ComponentProps<'pre'>) {
  const [label, set] = useState('Copy')
  const ref = React.useRef<HTMLPreElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(ref.current?.textContent || '')
      set('Copied')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(ref.current!)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
      set('Text selected')
    }
    setTimeout(() => set('Copy'), 2000)
  }
  return (
    <div className="snippet">
      <button onClick={copy} aria-live="polite">
        {label === 'Copied' ? <Check /> : <Copy />}
        {label}
      </button>
      <pre ref={ref}>{children}</pre>
    </div>
  )
}
export default function Docs() {
  const [current, set] = useState(sections[0].id)
  useEffect(() => {
    const update = () =>
      set(
        sections
          .filter(
            (s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) < 120,
          )
          .at(-1)?.id || sections[0].id,
      )
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return (
    <main className="guide">
      <div className="toc">
        <div className="chapterLabel">
          <BookOpen /> Documentation
        </div>
        <div className="chapterLinks">
          {sections.map((s) => (
            <a
              key={s.id}
              href={'#' + s.id}
              aria-current={s.id === current ? 'location' : undefined}
            >
              {s.title}
            </a>
          ))}
        </div>
        <a className="guideFile" download href="/reference/GUIDE.md">
          <Download />
          Download guide
        </a>
      </div>
      <article>
        <h1>StreamScope guide</h1>
        <p className="lead">Play a stream, check its quality or add the player to your own site.</p>
        <div className="examples">
          {(
            [
              ['hls', 'HLS', '.m3u8', Radio],
              ['dash', 'DASH', '.mpd', Layers],
              ['mp4', 'MP4', '.mp4', Clapperboard],
            ] as const
          ).map(([mode, name, suffix, Icon]) => (
            <a
              key={mode}
              href={
                '/' +
                mode +
                '-player#v=1&src=' +
                encodeURIComponent(location.origin + '/media/demo' + suffix)
              }
            >
              <Icon />
              <span>
                {name} sample<small>{suffix}</small>
              </span>
              <ArrowUpRight />
            </a>
          ))}
        </div>
        <p className="hint">Choose a sample to fill in the URL, then press Play.</p>
        {sections.map((s, i) => (
          <section id={s.id} key={s.id}>
            <h2>
              <span>{String(i + 1).padStart(2, '0')}</span>
              {s.title}
            </h2>
            {s.id === 'player-sdk' && (
              <div className="references">
                <a href="/host.html">
                  Open playground <ArrowUpRight />
                </a>
                <a href="/sdk/player.d.ts" download>
                  TypeScript reference <Download />
                </a>
                <a href="/reference/ReactPlayer.tsx" download>
                  React example <Download />
                </a>
              </div>
            )}
            {s.id === 'manifest-api' && (
              <div className="references">
                <a href="/reference/openapi.yaml" download>
                  OpenAPI specification <Download />
                </a>
                <a href="/reference/inspect.json" download>
                  HLS request <Download />
                </a>
              </div>
            )}
            <Markdown components={{ pre: CodeBlock }}>{s.body}</Markdown>
          </section>
        ))}
      </article>
    </main>
  )
}

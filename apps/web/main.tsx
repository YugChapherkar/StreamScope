import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  AudioLines,
  ChevronDown,
  FileVideo,
  Radio,
  Layers,
  Clapperboard,
  Link2,
  Play,
  FolderOpen,
  FlaskConical,
  BookOpen,
  Download,
  Share2,
  Eye,
  EyeOff,
  X,
  Subtitles,
  ChartNoAxesCombined,
  ArrowRight,
} from 'lucide-react'
import { createPlayer } from '@streamscope/player'
import type { Player, Mode, Snapshot, Source } from '@streamscope/player'
import { yugValidate } from '../../packages/inspect/index'
import '@fontsource-variable/inter'
import './web.css'
import { embed } from './embed'
const tools = [
  ['auto', 'Universal Player', 'Auto-detect format', AudioLines, 'video', 'mp4'],
  ['hls', 'HLS Player', '.m3u8 live & VOD', Radio, 'M3U8', 'm3u8'],
  ['dash', 'DASH Player', '.mpd manifests', Layers, 'MPD', 'mpd'],
  ['mp4', 'MP4 Player', 'Video files & links', Clapperboard, 'MP4', 'mp4'],
  ['mkv', 'MKV Player', 'Files & subtitles', FileVideo, 'MKV', 'mkv'],
] as const
const path = location.pathname.replace(/\/$/, '') || '/'
const target: Record<string, string> = {
  '/hlsplayer': '/hls-player',
  '/m3u8-player': '/hls-player',
  '/mpd-player': '/dash-player',
  '/': '/video-player',
}
if (target[path]) history.replaceState(null, '', target[path] + location.hash)
const route = (m: string) => '/' + (m === 'auto' ? 'video' : m) + '-player'
const currentTool = () => tools.find((t) => route(t[0]) === location.pathname) || tools[0]
const selected = currentTool()
const [, title] = selected
const shared = new URLSearchParams(location.hash.slice(1))
const initial = shared.get('v') === '1' ? shared.get('src') || '' : ''

const rate = (n?: number | null) =>
  n == null ? '—' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' Mbps' : (n / 1e3).toFixed(1) + ' kbps'
const sec = (n?: number | null) => (n == null ? '—' : n.toFixed(1) + ' s')
const safe = (s?: Source) => {
  if (!s?.url || /[?#%]/.test(s.url)) return false
  let u = new URL(s.url)
  return (
    u.protocol === 'https:' &&
    !/(^localhost$|^\[|^\d+\.|\.local$|\.internal$)/i.test(u.hostname) &&
    u.hostname.includes('.') &&
    !/(token|auth|secret|signature|session|bearer|private|key|[\w-]{24})/i.test(u.pathname)
  )
}
function Header() {
  return (
    <header>
      <a className="brand" href="/">
        <img src="/mark.svg" />
        StreamScope
      </a>
      <details>
        <summary>
          Tools <ChevronDown />
        </summary>
        <nav>
          {tools.map(([m, t, , I]) => (
            <a key={m} href={route(m)}>
              <I />
              {t}
            </a>
          ))}
          <a href="/tools">
            All tools <ArrowRight />
          </a>
        </nav>
      </details>
      <a href="/docs">
        <BookOpen /> Docs
      </a>
    </header>
  )
}
function Chart({ rows }: { rows: Snapshot[] }) {
  const [hover, set] = useState<number | null>(null),
    last = rows.at(-1),
    end = last?.elapsedMs || 0
  const x = (s: Snapshot) => 600 - (end - s.elapsedMs) / 100
  const item =
    hover === null
      ? last
      : rows.reduce<Snapshot | undefined>(
          (a, b) => (!a || Math.abs(x(b) - hover) < Math.abs(x(a) - hover) ? b : a),
          undefined,
        )
  const max = Math.max(
      4,
      ...rows.map((s) => Math.ceil(Math.max(s.declaredBps || 0, s.received10sBps || 0) / 1e6)),
    ),
    buf = Math.max(40, ...rows.map((s) => Math.ceil(s.bufferSec || 0)))
  return (
    <section className="chart">
      <h2>
        <ChartNoAxesCombined />
        Bitrate over time <small>Last 60 s</small>
      </h2>
      <div className="legend">
        <span>
          Playing <b>{rate(item?.declaredBps)}</b>
        </span>
        <span>
          Received (10s) <b>{rate(item?.received10sBps)}</b>
        </span>
        <span>
          Buffer <b>{sec(item?.bufferSec)}</b>
        </span>
      </div>
      <svg
        viewBox="-44 -14 690 215"
        onPointerLeave={() => set(null)}
        onPointerMove={(e) => {
          let r = e.currentTarget.getBoundingClientRect()
          set(((e.clientX - r.left) * 690) / r.width - 44)
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path d={'M0 ' + i * 42 + 'h600'} stroke="#34363a" />
            <text x="-8" y={4 + i * 42} textAnchor="end">
              {(max * (4 - i)) / 4}M
            </text>
            <text x="610" y={4 + i * 42}>
              {(buf * (4 - i)) / 4}s
            </text>
            <text y="191" x={i * 150} textAnchor="middle">
              {i === 4 ? 'Now' : (i - 4) * 15 + 's'}
            </text>
          </g>
        ))}
        {(['received10sBps', 'declaredBps', 'bufferSec'] as const).map((k, i) =>
          rows.map((r, j) => {
            let prev = rows[j - 1],
              a = r[k],
              b = prev?.[k]
            if (a == null || b == null || r.elapsedMs - prev.elapsedMs > 1700) return null
            let y = (v: number) => 168 - (168 * v) / (i === 2 ? buf : max * 1e6),
              d = 'M' + x(prev) + ' ' + y(b) + 'L' + x(r) + ' ' + y(a)
            return (
              <g key={j}>
                {!i && <path d={d + 'V168H' + x(prev) + 'Z'} fill="#4393ff40" />}
                <path
                  d={d}
                  stroke={['#559eff', '#74dd32', '#fabf52'][i]}
                  strokeWidth="2"
                  strokeDasharray={i === 2 ? '4 3' : ''}
                />
              </g>
            )
          }),
        )}
        {hover !== null && item && (
          <g>
            <path d={'M' + x(item) + ' 0v168'} stroke="white" />
            <text x={Math.min(x(item), 540)} y={0}>
              {sec(item.elapsedMs / 1000)}
            </text>
          </g>
        )}
      </svg>
    </section>
  )
}
function Tester() {
  const [view, viewTool] = useState(currentTool)
  const [mode, title, desc, , action, ext] = view
  const fileMode = !['hls', 'dash'].includes(mode)
  function switchTool() {
    reset()
    const tool = currentTool()
    viewTool(tool)
    choose(tool[0])
    setReveal(false)
    document.title = tool[1] + ' · StreamScope'
    canonical.href = location.origin + location.pathname
    const params = new URLSearchParams(location.hash.slice(1))
    if (params.get('v') === '1') change(params.get('src') || '')
  }
  useEffect(() => {
    addEventListener('popstate', switchTool)
    return () => removeEventListener('popstate', switchTool)
  }, [])

  const mount = useRef<HTMLDivElement>(null),
    player = useRef<Player>(),
    draft = useRef(initial),
    input = useRef<HTMLInputElement>(null),
    events = useRef<unknown[]>([]),
    dialog = useRef<HTMLDialogElement>(null)
  const [value, setValue] = useState(initial),
    [reveal, setReveal] = useState(false),
    [focused, focus] = useState(false),
    [format, choose] = useState<Mode>(mode),
    [active, setActive] = useState<Source>(),
    [s, set] = useState<Snapshot | null>(null),
    [rows, sample] = useState<Snapshot[]>([]),
    [error, warn] = useState(''),
    [notice, note] = useState(''),
    [report, preview] = useState('')
  const change = (t: string) => {
    setReveal(false)
    draft.current = t
    setValue(t)
    warn('')
  }
  const levels = player.current?.getRenditions() || []
  function reset() {
    preview('')
    player.current?.destroy()
    set(null)
    setActive(undefined)
    sample([])
    events.current = []
    note('')
    warn('')
    const p = (player.current = createPlayer(mount.current!, { stats: true }))
    p.on('stats', (e) => {
      set(e.data)
      sample((r) => [...r.slice(-59), e.data])
    })
    for (const key of [
      'state',
      'ready',
      'quality',
      'tracks',
      'firstframe',
      'error',
      'warning',
      'ended',
    ] as const)
      p.on(key, (e) => {
        events.current = [
          ...events.current.slice(-199),
          {
            type: key,
            ms: e.elapsedMs,
            ...('code' in e.data ? { code: e.data.code } : key === 'tracks' ? {} : e.data),
          },
        ]
        set(p.getStats())
        if ('message' in e.data) note(e.data.message)
      })
  }
  useEffect(() => {
    reset()
    return () => player.current?.destroy()
  }, [])
  useEffect(() => {
    const el = mount.current!,
      start = () => (value ? load() : input.current?.focus()),
      retry = () => void yugRetry()
    el.addEventListener('yugstart', start)
    el.addEventListener('yugretry', retry)
    return () => {
      el.removeEventListener('yugstart', start)
      el.removeEventListener('yugretry', retry)
    }
  })
  function yugRetry() {
    if (!active) return
    return active.file ? load(active) : load()
  }
  async function load(src: Source = { url: draft.current.trim(), format }, sub?: File) {
    if (!yugValidate(src)) {
      warn('Paste a direct HTTPS media URL' + (fileMode ? ' or open an MP4 or MKV file.' : '.'))
      input.current?.focus()
      return
    }
    if (
      s?.state === 'loading' &&
      active?.url === src.url &&
      active?.format === src.format &&
      src.file === active?.file
    )
      return
    events.current = []
    sample([])
    setActive(src)
    warn('')
    note('')
    try {
      await player.current!.load(src, { play: true })
      if (sub) await player.current!.addSubtitles(sub)
    } catch (e: any) {
      if (e.code !== 'CANCELLED') note(e.message)
    }
  }
  function files(list: FileList | null) {
    let all = Array.from(list || []),
      subs = all.filter((f) => /\.(srt|vtt)$/i.test(f.name)),
      videos = all.filter((f) => !subs.includes(f))
    if (videos.length > 1 || subs.length > 1)
      return warn('Choose one video and up to one subtitle file.')
    if (videos.length) {
      if (!fileMode || (mode !== 'auto' && !videos[0].name.toLowerCase().endsWith('.' + mode)))
        return warn('Choose a matching file or use Universal Player.')
      change('')
      void load({ file: videos[0] }, subs[0])
    } else if (subs.length) player.current!.addSubtitles(subs[0]).catch((e) => warn(e.message))
  }
  function demo() {
    choose(mode)
    let url = location.origin + '/media/demo.' + ext
    change(url)
    void load({ url, format: mode })
  }
  function clear() {
    change('')
    preview('')
    choose(mode)
    reset()
    history.replaceState(null, '', location.pathname)
  }
  function exportReport() {
    const latest = player.current?.getStats()
    preview(
      JSON.stringify(
        {
          schemaVersion: 1,
          durationMs: latest?.elapsedMs,
          format: s?.format,
          engine: s?.engine,
          engineVersion: s?.engineVersion,
          capabilities: {
            mse: !!window.MediaSource,
            pip: !!document.pictureInPictureEnabled,
            frameCallback: 'requestVideoFrameCallback' in HTMLVideoElement.prototype,
          },
          latest,
          samples: rows,
          renditions: levels.map((r) => ({
            ...r,
            codec: /^(avc1|avc3|hvc1|hev1|vp09|av01)(\.[a-f0-9]+)*$/i.test(r.codec || '')
              ? r.codec
              : null,
          })),
          events: events.current,
        },
        null,
        2,
      ),
    )
    dialog.current?.showModal()
  }
  function share() {
    if (
      !safe(active) ||
      !confirm(
        'Anyone with this link can see the full media URL. Check the path for secrets. Continue?',
      )
    )
      return
    navigator.clipboard
      .writeText(
        location.origin +
          route(active?.format || mode) +
          '#v=1&src=' +
          encodeURIComponent(active!.url!),
      )
      .then(
        () => note('Test link copied.'),
        () => note('Clipboard unavailable.'),
      )
  }
  const metrics = [
    [
      'Playback engine',
      s?.engine === 'native'
        ? 'Browser native'
        : s?.engine
          ? s.engine + ' v' + s.engineVersion
          : '—',
      'Player handling this source',
    ],
    ['Resolution', s?.width ? s.width + ' × ' + s.height : '—', 'Current video dimensions'],
    [
      'Playing bitrate',
      rate(s?.declaredBps),
      s?.format === 'hls' ? 'Variant may include audio' : 'Declared bandwidth',
    ],
    ['Segment length', sec(s?.segmentSec), 'Last complete video segment'],
    ['Bandwidth estimate', rate(s?.estimatedBps), 'Measured throughput'],
    ['Buffer health', sec(s?.bufferSec), 'Seconds buffered ahead'],
    [
      'Dropped frames',
      s?.totalFrames != null ? s.droppedFrames + ' / ' + s.totalFrames : '—',
      'Dropped / total frames',
    ],
    [
      'First frame',
      s?.firstFrameMs != null ? Math.round(s.firstFrameMs) + ' ms' : '—',
      s?.firstFrameMethod || 'Time from play to display',
    ],
    [
      'Stalls',
      s?.firstFrameMs != null ? s.stalls + ' · ' + sec(s.stallMs / 1000) : '—',
      'Count and total time',
    ],
    ...(s?.kind === 'live'
      ? [['Live edge distance', sec(s.liveEdgeDistanceSec), 'Behind playable edge']]
      : []),
  ]
  return (
    <main
      className="console"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        files(e.dataTransfer.files)
      }}
    >
      <h1 className="sr">
        {title} · {desc}
      </h1>
      <div className="tabs">
        {tools.map(([m, name, d, I]) => (
          <a
            key={m}
            href={route(m)}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault()
                if (mode !== m) {
                  history.pushState(null, '', route(m))
                  switchTool()
                }
              }
            }}
            aria-current={mode === m ? 'page' : undefined}
            ref={(e) => {
              if (
                e &&
                mode === m &&
                e.offsetParent &&
                e.parentElement!.scrollWidth > e.parentElement!.clientWidth
              )
                e.parentElement!.scrollLeft = e.offsetLeft - 10
            }}
          >
            <I />
            <div>
              {name}
              <small>{d}</small>
            </div>
          </a>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void load()
        }}
      >
        <div className="source">
          <div className="field">
            <Link2 />
            <input
              ref={input}
              autoComplete="off"
              spellCheck="false"
              aria-label="Media URL"
              value={!focused && !reveal ? value.replace(/([?#]).*/, '$1••••••') : value}
              onFocus={() => focus(true)}
              onBlur={() => focus(false)}
              onChange={(e) => change(e.target.value)}
              placeholder={
                mode === 'auto'
                  ? 'Paste an M3U8, MPD or MP4 URL…'
                  : 'https://example.com/video.' + ext
              }
            />
            {/[?#]/.test(value) && (
              <button type="button" aria-label="Reveal URL" onClick={() => setReveal(!reveal)}>
                {reveal ? <EyeOff /> : <Eye />}
              </button>
            )}
            {(value || active) && (
              <button type="button" aria-label="Clear" onClick={clear}>
                <X />
              </button>
            )}
          </div>
          <button className="primary">
            <Play fill="currentColor" />
            Play {action}
          </button>
        </div>
        <div className="secondary">
          {mode === 'auto' && (
            <select
              aria-label="Format override"
              value={format}
              onChange={(e) => choose(e.target.value as Mode)}
            >
              {tools.map(([m]) => (
                <option key={m} value={m}>
                  {m === 'auto' ? 'Auto-detect' : m.toUpperCase()}
                </option>
              ))}
            </select>
          )}
          {fileMode && (
            <label>
              <FolderOpen />
              Open local file
              <input
                type="file"
                className="sr"
                accept={mode === 'auto' ? '.mp4,.mkv' : '.' + mode}
                onChange={(e) => {
                  files(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          )}
          <button type="button" onClick={demo}>
            <FlaskConical />
            Try {mode === 'auto' ? 'a' : mode.toUpperCase()} sample
          </button>
          {active && (
            <label>
              <Subtitles />
              Subtitles
              <input
                className="sr"
                type="file"
                accept=".srt,.vtt"
                onChange={(e) => {
                  files(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          )}
          {s?.state === 'loading' && (
            <button type="button" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
        {(error || notice) && (
          <div role="status" className="notice">
            {error || notice}{' '}
            {s?.state === 'error' && !error && (
              <>
                {mode === 'auto' && !s.format && format === 'auto' ? (
                  tools.slice(1).map(([m]) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => {
                        choose(m)
                        void load({ url: draft.current.trim(), format: m })
                      }}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))
                ) : (
                  <button type="button" onClick={yugRetry}>
                    Retry
                  </button>
                )}
                <a href="/docs#troubleshooting" target="_blank" rel="noreferrer">
                  Troubleshooting <BookOpen />
                </a>
              </>
            )}
          </div>
        )}
      </form>
      <div className="body">
        <div className="stage" ref={mount} />
        <div className="sharing">
          <span>
            <i className={s?.state} /> {s?.state || 'Idle'}
          </span>
          <button
            disabled={!safe(active)}
            title="Only public HTTPS links without secrets can be shared"
            onClick={share}
          >
            <Share2 />
            Copy test link
          </button>
          <button disabled={!s} onClick={exportReport}>
            <Download />
            Export JSON
          </button>
        </div>
        <Chart rows={rows} />
        <aside>
          <section>
            <h2>
              <Activity />
              Player info <small>{s?.kind || 'Unknown'}</small>
            </h2>
            {metrics.map(([k, v, d]) => (
              <div className="metric" key={k}>
                <div>
                  {k}
                  <small>{d}</small>
                </div>
                <code
                  title={v === '—' ? 'No measurement available' : d}
                  className={v === '—' ? 'empty' : ''}
                >
                  {v}
                </code>
              </div>
            ))}
          </section>
          <section className="qualities">
            <h2>
              <Layers />
              Available renditions <small>{levels.length}</small>
            </h2>
            {levels.length < 2 ? (
              <p>
                {!s
                  ? 'Load a source to see available qualities.'
                  : s.engine === 'native'
                    ? 'Managed by browser'
                    : 'Single source'}
              </p>
            ) : (
              [{ id: 'auto', width: 0, height: 0, declaredBps: null }, ...levels].map((r) => (
                <button
                  key={r.id}
                  aria-pressed={s?.requestedQuality === r.id}
                  onClick={() => player.current?.setQuality(r.id).catch((e) => note(e.message))}
                >
                  {r.id === 'auto'
                    ? 'Auto'
                    : r.width && r.height
                      ? r.width + ' × ' + r.height
                      : 'Variant ' + r.id}
                  <small>{r.id === 'auto' ? 'Adaptive' : rate(r.declaredBps)}</small>
                  {s?.activeId === r.id
                    ? 'Playing'
                    : s?.requestedQuality === r.id
                      ? r.id === 'auto'
                        ? 'Active'
                        : 'Requested'
                      : 'Select'}
                </button>
              ))
            )}
          </section>
        </aside>
      </div>
      <dialog ref={dialog}>
        <h2>
          Report preview
          <button onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </h2>
        <pre>{report}</pre>
        <button
          className="primary"
          onClick={() => {
            let a = document.createElement('a')
            a.href = URL.createObjectURL(new Blob([report], { type: 'application/json' }))
            a.download = 'streamscope.json'
            a.click()
            setTimeout(() => URL.revokeObjectURL(a.href), 1000)
          }}
        >
          Download JSON
        </button>
      </dialog>
    </main>
  )
}
const Docs = React.lazy(() => import('./docs'))
const page = path === '/docs' ? 'Docs' : path === '/tools' ? 'Tools' : title
document.title = page + ' · StreamScope'
const canonical = document.createElement('link')
canonical.rel = 'canonical'
canonical.href = location.origin + location.pathname
document.head.append(canonical)
const el = document.querySelector<HTMLElement>('#root')!
if (path === '/embed') void embed(el)
else
  createRoot(el).render(
    <>
      <Header />
      {path === '/docs' ? (
        <React.Suspense fallback={<p>Loading guide…</p>}>
          <Docs />
        </React.Suspense>
      ) : path === '/tools' ? (
        <main className="docs">
          <h1>Player tools</h1>
          {tools.map(([m, t, d, I]) => (
            <a className="card" key={m} href={route(m)}>
              <I />
              {t}
              <small>{d}</small>
              <ArrowRight />
            </a>
          ))}
        </main>
      ) : (
        <Tester />
      )}
      <footer>
        Local files stay on this device. Remote playback connects directly to the media server.
      </footer>
    </>,
  )

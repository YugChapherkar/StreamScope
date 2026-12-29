import type {
  Player,
  PlayerOptions,
  Problem,
  ProblemCode,
  Source,
  State,
  Snapshot,
  Track,
  Rendition,
  EventMap,
} from '../../../contracts/player'
import { yugDetect, yugValidate, phxCues } from '../../inspect/index'
import { PhxRate, YugStalls, yugBuffer } from '../../metrics/index'
import { yugControls } from './controls'

const problem = (
  code: ProblemCode,
  message = 'This action is unavailable.',
  fatal = false,
  httpStatus: number | null = null,
): Problem => ({
  code,
  message,
  fatal,
  httpStatus,
  retryable: fatal && ![401, 403].includes(httpStatus || 0),
})
const finite = (n: number) => (Number.isFinite(n) ? n : null)
const now = () => performance.now()
export function createPlayer(mount: HTMLElement, options: PlayerOptions = {}): Player {
  const handlers = new Map<string, Set<Function>>()
  let dead = false,
    session: ReturnType<typeof yugSession> | undefined,
    volume = 1,
    muted = !!options.muted,
    rate = 1
  function check() {
    if (dead) throw problem('DESTROYED')
  }
  function current() {
    check()
    if (!session || session.stats().state === 'error') throw problem('FEATURE_UNAVAILABLE')
    return session
  }
  function yugSession(source: Source, auto: boolean) {
    const start = now(),
      id = crypto.randomUUID(),
      elapsed = () => now() - start,
      ctrl = new AbortController(),
      signal = ctrl.signal
    const video = document.createElement('video'),
      traffic = new PhxRate(),
      stalls = new YugStalls()
    video.playsInline = true
    video.volume = volume
    video.muted = muted
    video.defaultPlaybackRate = rate
    video.playbackRate = rate
    let state: State = 'idle',
      fmt: Snapshot['format'] = null,
      engine: Snapshot['engine'] = null,
      version: string | null = null,
      kind: Snapshot['kind'] = 'unknown'
    let first: number | null = null,
      method: Snapshot['firstFrameMethod'] = null,
      intent: number | null = auto ? start : null,
      frame = 0,
      ready = false,
      settled = false,
      blob = '',
      timer = 0,
      tick = 0
    let active: string | null = null,
      requested: string | null = null,
      levels: Rendition[] = [],
      audio: Track[] = [],
      captions: Track[] = [],
      caption: string | null = null,
      selectedAudio = '',
      segment: number | null = null,
      estimate: number | null = null,
      offset = 0,
      worker: Worker | undefined
    let selectText: ((index: number) => void) | undefined
    let quality: ((n: number) => void) | undefined,
      sound: ((n: number) => void) | undefined,
      edge = () => NaN,
      dispose = () => {},
      frozen: Snapshot | null = null
    let resolve!: () => void, reject!: (p: Problem) => void
    const promise = new Promise<void>((ok, no) => {
      resolve = ok
      reject = no
    })
    function emit<K extends keyof EventMap>(type: K, data: EventMap[K]) {
      if (!signal.aborted)
        handlers.get(type)?.forEach((fn) => fn({ type, data, sessionId: id, elapsedMs: elapsed() }))
    }
    function change(next: State) {
      if (!signal.aborted && state !== next) {
        state = next
        emit('state', { state })
      }
    }
    function finish(p?: Problem) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (p) reject(p)
      else resolve()
    }
    function stop() {
      if (signal.aborted) return
      ctrl.abort()
      finish(problem('CANCELLED'))
      clearInterval(tick)
      worker?.terminate()
      if (frame) video.cancelVideoFrameCallback(frame)
      dispose()
      video.pause()
      video.removeAttribute('src')
      video.load()
      video.remove()
      if (blob) URL.revokeObjectURL(blob)
    }
    function fail(code: ProblemCode, message: string, status: number | null = null) {
      if (signal.aborted || frozen) return
      const p = problem(code, message, true, status)
      stalls.end(elapsed())
      change('error')
      frozen = stats()
      finish(p)
      emit('error', p)
      stop()
    }
    function network(status?: number) {
      if (status && status >= 400)
        fail(
          'HTTP_ERROR',
          [401, 403].includes(status)
            ? 'Access denied. Check permissions or refresh the signed URL.'
            : status === 404
              ? 'Playlist or media file not found.'
              : 'Media server returned HTTP ' + status,
          status,
        )
      else
        fail(
          'NETWORK_OR_CORS',
          'Cannot read the source. Check connectivity, HTTPS and CORS settings.',
        )
    }
    const unsupported = () =>
      fail(
        'SOURCE_UNSUPPORTED',
        'This format or codec is unsupported here. Try H.264 video and AAC audio in MP4.',
      )
    const malformed = () =>
      fail(
        'MANIFEST_INVALID',
        'Expected a valid ' + fmt?.toUpperCase() + ' manifest. Check the direct stream link.',
      )
    function stats(): Snapshot {
      if (frozen) return frozen
      const t = elapsed(),
        q = video.getVideoPlaybackQuality?.(),
        r = video.seekable,
        cur = video.currentTime
      return Object.freeze({
        sessionId: id,
        elapsedMs: t,
        state,
        format: fmt,
        engine,
        engineVersion: version,
        kind,
        positionSec: ready ? cur : null,
        durationSec: finite(video.duration),
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        requestedQuality: requested,
        activeId: active,
        declaredBps: levels.find((l) => l.id === active)?.declaredBps ?? null,
        received10sBps: traffic.read(t),
        estimatedBps: estimate,
        segmentSec: segment,
        bufferSec: ready ? yugBuffer(video.buffered, cur) : null,
        liveEdgeDistanceSec:
          kind === 'live' && r.length ? Math.max(0, r.end(r.length - 1) - cur) : null,
        droppedFrames: ready ? (q?.droppedVideoFrames ?? null) : null,
        totalFrames: ready ? (q?.totalVideoFrames ?? null) : null,
        firstFrameMs: first,
        firstFrameMethod: method,
        ...stalls.read(t),
      })
    }
    function presented(how: NonNullable<typeof method>) {
      if (signal.aborted || first !== null || intent === null) return
      first = now() - intent
      method = how
      emit('firstframe', { ms: first, method: how })
    }
    async function play() {
      if (signal.aborted) throw problem('CANCELLED')
      intent ??= now()
      if (first === null && 'requestVideoFrameCallback' in video && !frame)
        frame = video.requestVideoFrameCallback(() => {
          frame = 0
          presented('frame-callback')
        })
      try {
        await video.play()
      } catch (e) {
        if (signal.aborted) throw problem('CANCELLED')
        if ((e as Error).name === 'NotAllowedError') {
          intent = null
          if (frame) {
            video.cancelVideoFrameCallback(frame)
            frame = 0
          }
          emit('warning', problem('GESTURE_REQUIRED', 'Press Play to start.'))
          return
        }
        if ((e as Error).name === 'AbortError') throw problem('CANCELLED')
        unsupported()
        throw problem('SOURCE_UNSUPPORTED')
      }
    }
    const announce = () => emit('tracks', { renditions: levels, audio, captions })
    const changed = () => emit('quality', { requested, active })
    function textTracks(list: Track[]) {
      captions = [...list, ...captions.filter((t) => t.id.startsWith('c'))]
      announce()
    }
    function setLevels(rows: Rendition[]) {
      levels = rows
      if (active && !rows.some((l) => l.id === active)) active = null
      if (requested && requested !== 'auto' && !rows.some((l) => l.id === requested)) {
        quality?.(-1)
        requested = null
        emit('warning', problem('FEATURE_UNAVAILABLE', 'Quality changed. Returned to Auto.'))
      }
      requested = rows.length > 1 ? requested || 'auto' : null
      announce()
      changed()
    }
    function setQuality(key: string) {
      let i = levels.findIndex((l) => l.id === key)
      if (!quality || levels.length < 2 || (i < 0 && key !== 'auto'))
        throw problem('FEATURE_UNAVAILABLE')
      quality(i)
      requested = key
      changed()
    }
    const seen = new WeakSet<object>(),
      partial = new WeakSet<object>()
    function received(obj: object, n: number, d: number, visual: boolean, bps: number) {
      if (seen.has(obj)) return
      seen.add(obj)
      traffic.add(elapsed(), n)
      if (visual && d > 0) segment = finite(d)
      if (bps > 0) estimate = finite(bps)
    }
    function inspect() {
      if (worker || signal.aborted) return
      worker = new Worker(new URL('./metadata.js', import.meta.url), { type: 'module' })
      worker.postMessage(source.file || source.url)
      worker.onmessage = ({ data }) => {
        if (signal.aborted) return
        worker?.terminate()
        const track = data?.tracks[0]
        let msg = !data
          ? 'Metadata incomplete · Audio compatibility unknown'
          : (data.video || 'Video').toUpperCase() +
            ' · ' +
            (!track
              ? 'No audio track'
              : (track.codec || 'Unknown audio').toUpperCase() +
                (track.supported === false
                  ? ' may be unsupported. Try AAC audio.'
                  : track.supported
                    ? ' audio · likely supported'
                    : ' audio · unverified'))
        emit(
          'warning',
          problem(
            data && !track
              ? 'NO_AUDIO_TRACK'
              : track?.supported === false
                ? 'AUDIO_UNSUPPORTED'
                : 'FEATURE_UNAVAILABLE',
            msg,
          ),
        )
      }
    }
    function native(url: string) {
      engine = 'native'
      video.src = url
      if (source.file) inspect()
    }
    async function begin() {
      change('loading')
      timer = window.setTimeout(
        () => fail('TIMEOUT', 'Opening timed out. Check the source and retry.'),
        15000,
      )
      if (options.stats)
        tick = window.setInterval(() => {
          if (!document.hidden) emit('stats', stats())
        }, 1000)
      const on = (name: string, fn: () => void) => video.addEventListener(name, fn, { signal })
      on('loadedmetadata', () => {
        if (ready) return
        ready = true
        if (kind === 'unknown')
          kind =
            video.duration === Infinity
              ? 'live'
              : Number.isFinite(video.duration)
                ? 'vod'
                : 'unknown'
        change('ready')
        emit('ready', { format: fmt! })
        if (auto)
          play().then(
            () => finish(),
            (p) => finish(p),
          )
        else finish()
      })
      on('playing', () => {
        stalls.end(elapsed())
        change('playing')
        if (!('requestVideoFrameCallback' in video)) presented('playing-proxy')
      })
      on('waiting', () => {
        if (!video.paused && !video.seeking && first !== null && !document.hidden) {
          stalls.wait(elapsed())
          change('buffering')
        }
      })
      document.addEventListener('visibilitychange', () => stalls.end(elapsed()), { signal })
      on('pause', () => {
        stalls.end(elapsed())
        if (ready) change('paused')
      })
      on('seeking', () => {
        stalls.end(elapsed())
        if (ready) change('seeking')
      })
      on('seeked', () => {
        if (ready) change(video.paused ? 'paused' : 'playing')
      })
      on('ended', () => {
        change('ended')
        emit('ended', {})
      })
      on('error', () =>
        video.error?.code === 2
          ? network()
          : video.error?.code === 3
            ? fail('DECODE_FAILED', 'Decoding failed. Try another codec or browser.')
            : unsupported(),
      )
      on('encrypted', () =>
        fail('PROTECTED_CONTENT', 'This stream requires authorized DRM playback.'),
      )
      try {
        fmt = await yugDetect(source, signal)
        if (signal.aborted) return
        if (!fmt) return fail('FORMAT_REQUIRED', 'Choose HLS, DASH, MP4 or MKV to continue.')
        const url = source.file ? (blob = URL.createObjectURL(source.file)) : source.url.trim()
        if (fmt === 'hls') {
          const can = video.canPlayType('application/vnd.apple.mpegurl')
          if (can && /Apple/.test(navigator.vendor)) return native(url)
          const { default: H } = await import('hls.js')
          if (signal.aborted) return
          if (!H.isSupported()) return can ? native(url) : unsupported()
          const h = new H({
            enableWorker: false,
            debug: false,
            emeEnabled: false,
            manifestLoadPolicy: {
              default: {
                ...H.DefaultConfig.manifestLoadPolicy.default,
                errorRetry: null,
                timeoutRetry: null,
              },
            },
            playlistLoadPolicy: {
              default: {
                ...H.DefaultConfig.playlistLoadPolicy.default,
                errorRetry: null,
                timeoutRetry: null,
              },
            },
            fragLoadPolicy: {
              default: {
                ...H.DefaultConfig.fragLoadPolicy.default,
                errorRetry: null,
                timeoutRetry: null,
              },
            },
          })
          dispose = () => h.destroy()
          engine = 'hls.js'
          version = H.version
          quality = (i) => {
            h.nextLevel = i
          }
          edge = () => h.liveSyncPosition ?? NaN
          sound = (i) => {
            h.audioTrack = i
          }
          const E = H.Events
          function refresh() {
            setLevels(
              h.levels.map((l, i) => ({
                id: 'v' + i,
                width: l.width || null,
                height: l.height || null,
                declaredBps: l.bitrate || null,
                codec: l.videoCodec || null,
              })),
            )
          }
          h.on(E.MANIFEST_PARSED, refresh)
          h.on(E.LEVELS_UPDATED, refresh)
          h.on(E.AUDIO_TRACKS_UPDATED, (_, e) => {
            audio = e.audioTracks.map((t, i) => ({
              id: 'a' + i,
              label: t.name,
              language: t.lang || null,
            }))
            announce()
          })
          selectText = (i) => {
            h.subtitleTrack = i
          }
          h.on(E.SUBTITLE_TRACKS_UPDATED, (_, e) =>
            textTracks(
              e.subtitleTracks.map((t, i) => ({
                id: 't' + i,
                label: t.name,
                language: t.lang || null,
              })),
            ),
          )
          h.on(E.LEVEL_LOADED, (_, e) => {
            kind = e.details.live ? 'live' : 'vod'
          })
          h.on(E.FRAG_CHANGED, (_, e) => {
            active = levels[e.frag.level]?.id ?? null
            changed()
          })
          h.on(E.FRAG_LOADED, (_, e) => {
            const f = e.frag
            if (f.sn === 'initSegment' || !['audio', 'main'].includes(f.type)) return
            if (e.part) partial.add(f)
            else if (partial.has(f)) return
            received(
              e.part || f.stats,
              e.payload.byteLength,
              e.part ? 0 : f.duration,
              f.type === 'main',
              NaN,
            )
          })
          h.on(E.FRAG_BUFFERED, (_, e) => {
            if (
              e.frag.type === 'main' &&
              e.frag.sn !== 'initSegment' &&
              e.frag.stats.loaded > 0 &&
              h.bandwidthEstimate > 0
            )
              estimate = finite(h.bandwidthEstimate)
          })
          h.on(E.ERROR, (_, e) => {
            if (!e.fatal) return
            if (e.response?.code && e.response.code >= 400) return network(e.response.code)
            if (/parsing|empty/i.test(e.details)) malformed()
            else if (e.type === H.ErrorTypes.NETWORK_ERROR) network(e.response?.code)
            else unsupported()
          })
          h.attachMedia(video)
          h.loadSource(url)
        } else if (fmt === 'dash') {
          if (!window.MediaSource) return unsupported()
          const { MediaPlayer, Debug } = await import('dashjs')
          if (signal.aborted) return
          const d = MediaPlayer().create(),
            E = MediaPlayer.events
          engine = 'dash.js'
          version = d.getVersion()
          dispose = () => d.reset()
          d.updateSettings({
            debug: { logLevel: Debug.LOG_LEVEL_NONE },
            streaming: {
              delay: { liveDelayFragmentCount: 3, useSuggestedPresentationDelay: false },
              utcSynchronization: { enabled: false },
              retryAttempts: { MPD: 0, MediaSegment: 0, InitializationSegment: 0 },
            },
          })
          let period = 0,
            ids: string[] = [],
            periodId: string | undefined
          quality = (i) => {
            d.updateSettings({ streaming: { abr: { autoSwitchBitrate: { video: i < 0 } } } })
            if (i >= 0) d.setRepresentationForTypeById('video', ids[i])
          }
          sound = (i) => d.setCurrentTrack(d.getTracksFor('audio')[i])
          selectText = (i) => d.setTextTrack(i)
          d.on(E.TEXT_TRACKS_ADDED, () =>
            textTracks(
              d
                .getTracksFor('text')
                .map((t, i) => ({
                  id: 't' + i,
                  label: t.lang || 'Track ' + (i + 1),
                  language: t.lang || null,
                })),
            ),
          )
          edge = () => {
            let r = video.seekable
            return r.length ? r.end(r.length - 1) - d.getTargetLiveDelay() : NaN
          }
          function refreshDash() {
            const nextId = d.getActiveStream()?.getStreamInfo()?.id
            if (nextId && periodId === nextId) return
            periodId = nextId
            kind = d.isDynamic() ? 'live' : 'vod'
            const reps = d.getRepresentationsByType('video')
            ids = reps.map((r) => r.id)
            period++
            audio = d
              .getTracksFor('audio')
              .map((t, i) => ({
                id: 'a' + i,
                label: t.lang || 'Audio ' + (i + 1),
                language: t.lang || null,
              }))
            setLevels(
              reps.map((r, i) => ({
                id: 'p' + period + 'v' + i,
                width: r.width || null,
                height: r.height || null,
                declaredBps: r.bandwidth || null,
                codec: r.codecs || null,
              })),
            )
          }
          d.on(E.STREAM_INITIALIZED, refreshDash)
          d.on(E.PERIOD_SWITCH_COMPLETED, refreshDash)
          d.on(E.QUALITY_CHANGE_RENDERED, (e: any) => {
            if (e.mediaType === 'video') {
              active = levels[ids.indexOf(e.newRepresentation?.id)]?.id ?? null
              changed()
            }
          })
          d.on(E.FRAGMENT_LOADING_COMPLETED, (e: any) => {
            let r = e.request
            if (r?.type === 'MediaSegment' && ['audio', 'video'].includes(r.mediaType))
              received(
                r,
                e.response?.byteLength || r.bytesLoaded,
                r.duration,
                r.mediaType === 'video',
                d.getAverageThroughput('video') * 1000,
              )
          })
          d.on(E.ERROR, (e: any) => {
            const status = e.error?.data?.response?.status
            if (status) network(status)
            else if (/manifest|parse/i.test(e.error?.message)) malformed()
            else network()
          })
          d.initialize(video, url, false)
        } else native(url)
      } catch {
        if (!signal.aborted)
          fail('INTERNAL', 'Could not initialize playback. Check browser support and retry.')
      }
    }
    function seek(t: number) {
      const r = video.seekable
      if (!r.length || !Number.isFinite(t)) throw problem('FEATURE_UNAVAILABLE')
      let target = r.start(0)
      for (let i = 0; i < r.length; i++) {
        let x = Math.max(r.start(i), Math.min(t, r.end(i)))
        if (Math.abs(x - t) < Math.abs(target - t)) target = x
      }
      video.currentTime = target
    }
    const sidecars = new Map<
      string,
      { track: TextTrack; cues: ReturnType<typeof phxCues>['cues'] }
    >()
    function sync(n: number) {
      offset = n
      for (const { track, cues } of sidecars.values()) {
        const mode = track.mode
        track.mode = 'hidden'
        while (track.cues?.length) track.removeCue(track.cues[0])
        for (const c of cues)
          if (c.b + n > 0) track.addCue(new VTTCue(Math.max(0, c.a + n), c.b + n, c.text))
        track.mode = mode
      }
    }
    function setCaptions(key: string | null) {
      if (key && !captions.some((t) => t.id === key)) throw problem('FEATURE_UNAVAILABLE')
      if (captions.some((t) => t.id.startsWith('t')))
        selectText?.(key?.startsWith('t') ? Number(key.slice(1)) : -1)
      caption = key
      for (const [k, { track }] of sidecars) track.mode = k === key ? 'showing' : 'disabled'
      announce()
    }
    async function add(file: File) {
      const bad = problem(
        'SUBTITLE_INVALID',
        'Choose UTF-8 SRT or VTT up to 2 MiB and 10,000 cues.',
      )
      if (file.size > 2097152 || !/[.](srt|vtt)$/i.test(file.name)) throw bad
      let raw: string
      try {
        raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      } catch {
        throw bad
      }
      const parsed = phxCues(raw)
      if (signal.aborted) throw problem('CANCELLED')
      if (!parsed.cues.length || parsed.cues.length > 10000) throw bad
      const key = 'c' + captions.length,
        label = 'Subtitles ' + (captions.length + 1)
      sidecars.set(key, { track: video.addTextTrack('subtitles', label), cues: parsed.cues })
      captions.push({ id: key, label, language: null })
      sync(0)
      setCaptions(key)
      if (parsed.bad)
        emit('warning', problem('SUBTITLE_INVALID', parsed.bad + ' invalid cues skipped.'))
      return key
    }
    return {
      video,
      source,
      begin,
      stop,
      end() {
        change('destroyed')
        stop()
      },
      promise,
      stats,
      play,
      seek,
      setQuality,
      add,
      setCaptions,
      sync,
      inspect,
      get target() {
        return edge()
      },
      get offset() {
        return offset
      },
      get selection() {
        return { caption, selectedAudio }
      },
      get levels() {
        return levels
      },
      get tracks() {
        return { audio, captions }
      },
      setAudio(key: string) {
        const i = audio.findIndex((t) => t.id === key)
        if (i < 0 || !sound) throw problem('FEATURE_UNAVAILABLE')
        sound(i)
        selectedAudio = key
        announce()
      },
      goLive() {
        const r = video.seekable
        if (kind !== 'live' || !r.length) throw problem('FEATURE_UNAVAILABLE')
        seek(finite(edge()) ?? r.end(r.length - 1) - 1)
      },
    }
  }
  const stage = document.createElement('div')
  stage.className = 'yug'
  mount.append(stage)
  const api: Player = {
    async load(s, o) {
      check()
      if (!yugValidate(s))
        throw problem('INVALID_SOURCE', 'Paste a direct HTTPS media URL or open a supported file.')
      session?.stop()
      session = yugSession(s, !!o?.play)
      stage.prepend(session.video)
      void session.begin()
      return session.promise
    },
    async play() {
      return current().play()
    },
    pause() {
      current().video.pause()
    },
    seek(t) {
      current().seek(t)
    },
    goLive() {
      current().goLive()
    },
    setVolume(n) {
      check()
      if (!(n >= 0 && n <= 1)) throw problem('FEATURE_UNAVAILABLE')
      volume = n
      if (session) session.video.volume = n
    },
    setMuted(m) {
      check()
      muted = m
      if (session) session.video.muted = m
    },
    setRate(n) {
      check()
      if (!(n >= 0.5 && n <= 2)) throw problem('FEATURE_UNAVAILABLE')
      rate = n
      if (session) session.video.playbackRate = n
    },
    async setQuality(k) {
      current().setQuality(k)
    },
    async setAudio(k) {
      current().setAudio(k)
    },
    async addSubtitles(f) {
      return current().add(f)
    },
    setCaptions(k) {
      current().setCaptions(k)
    },
    getStats: () => session?.stats() ?? null,
    getTracks: () => structuredClone(session?.tracks ?? { audio: [], captions: [] }),
    getRenditions: () => structuredClone(session?.levels ?? []),
    on(k, fn) {
      check()
      if (!handlers.has(k)) handlers.set(k, new Set())
      handlers.get(k)!.add(fn)
      return () => handlers.get(k)?.delete(fn)
    },
    destroy() {
      if (dead) return
      dead = true
      session?.end()
      session = undefined
      cleanup?.()
      stage.remove()
      handlers.clear()
    },
  }
  const cleanup = options.controls === false ? undefined : yugControls(stage, api, () => session)
  return api
}

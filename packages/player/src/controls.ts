import {
  createElement,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  PictureInPicture2,
  Settings,
  Captions,
  RotateCcw,
} from 'lucide'
import type { Player, Source } from '../../../contracts/player'
type Session = {
  target: number
  video: HTMLVideoElement
  selection: { caption: string | null; selectedAudio: string }
  source: Source
  offset: number
  sync(n: number): void
  inspect(): void
}
const clock = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export function yugControls(root: HTMLElement, p: Player, get: () => Session | undefined) {
  root.tabIndex = 0
  root.setAttribute('aria-label', 'Video player')
  root.innerHTML =
    '<div class="yug-art"></div><button class="yug-center" aria-label="Play video"></button><span class="yug-message" role="status"></span><div class="yug-menu" hidden></div><div class="yug-bar"><input type="range" step=".01" value="0" aria-label="Seek"><div></div></div>'
  const [art, center, msg, menu, bar] = Array.from(root.children) as HTMLElement[],
    row = bar.lastElementChild!,
    seek = bar.firstElementChild as HTMLInputElement
  art.innerHTML =
    '<svg viewBox="0 0 800 200" width="100%" aria-hidden="true">' +
    Array.from({ length: 161 }, (_, i) => {
      let x = i * 5,
        d = Math.abs(x - 400),
        h =
          1 +
          Math.exp((-d * d) / 41000) *
            (12 +
              Math.pow(Math.sin(i * 0.142), 4) * 49 +
              18 * Math.cos(i * 4.21) +
              11 * Math.sin(i * 1.3))
      h = Math.max(1, h)
      return `<path d="M${x} ${100 - h}v${2 * h}" stroke="#74dd32" stroke-width="2" stroke-linecap="round" opacity="${0.56 * (1 - d / 400)}"/>`
    }).join('') +
    '</svg>'
  let messageTimer = 0,
    fade = 0,
    lastTap = 0,
    mode = '',
    lastX = 0
  function run(fn: () => unknown) {
    try {
      Promise.resolve(fn()).catch(show)
    } catch (e) {
      show(e)
    }
  }
  function show(e: any) {
    if (e?.code !== 'CANCELLED') {
      msg.textContent = e.code ? e.message : 'Action unavailable in this browser.'
      clearTimeout(messageTimer)
      messageTimer = window.setTimeout(() => (msg.textContent = ''), 4500)
    }
  }
  function icon(b: HTMLElement, name: string, i: typeof Play) {
    if (b.title === name) return
    b.title = name
    b.setAttribute('aria-label', name)
    b.replaceChildren(createElement(i))
  }
  function button(name: string, fn: () => unknown, i?: typeof Play, where: Element = row) {
    const b = document.createElement('button')
    if (i) icon(b, name, i)
    else b.textContent = name
    b.onclick = () => run(fn)
    where.append(b)
    return b
  }
  function toggle() {
    const v = get()?.video
    if (!v) {
      root.dispatchEvent(new CustomEvent('yugstart', { bubbles: true }))
      return
    }
    if (p.getStats()?.state === 'error') {
      root.dispatchEvent(new CustomEvent('yugretry', { bubbles: true }))
      return
    }
    if (v.paused) return p.play()
    p.pause()
  }
  center.onclick = () => run(toggle)
  const play = button('Play', toggle, Play),
    sound = button(
      'Mute',
      () => {
        if (get()) p.setMuted(!get()!.video.muted)
        update()
      },
      Volume2,
    )
  const vol = document.createElement('input')
  vol.type = 'range'
  vol.min = '0'
  vol.max = '1'
  vol.step = '.01'
  vol.value = '1'
  vol.ariaLabel = 'Volume'
  vol.oninput = () => {
    p.setMuted(false)
    p.setVolume(+vol.value)
    update()
  }
  row.append(vol)
  const time = document.createElement('span')
  time.textContent = '0:00 / 0:00'
  row.append(time)
  const live = button('Go live', () => p.goLive())
  live.hidden = true
  const cc = button('Captions', () => open('Captions'), Captions)
  button('Settings', () => open('Settings'), Settings)
  function pip() {
    const v = get()?.video
    return document.pictureInPictureElement
      ? document.exitPictureInPicture()
      : v?.requestPictureInPicture()
  }
  const picture = button('Picture in picture', pip, PictureInPicture2)
  picture.hidden = !document.pictureInPictureEnabled
  const full = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : root.requestFullscreen
        ? root.requestFullscreen()
        : (get()?.video as any)?.webkitEnterFullscreen()
  button('Fullscreen', full, Maximize)
  function open(which: string) {
    mode = mode === which ? '' : which
    menu.hidden = !mode
    menu.replaceChildren()
    if (!mode) return
    const s = get(),
      t = p.getTracks(),
      a = p.getStats()
    function choice(name: string, list: string[][], val: string, fn: (v: string) => unknown) {
      const l = document.createElement('label'),
        select = document.createElement('select')
      l.textContent = name
      for (const [id, label] of list) select.add(new Option(label, id))
      select.value = val
      select.onchange = () => run(() => fn(select.value))
      l.append(select)
      menu.append(l)
    }
    if (mode === 'Settings') {
      choice(
        'Speed',
        [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => [String(n), n + '×']),
        String(s?.video.playbackRate || 1),
        (v) => p.setRate(+v),
      )
      if (a?.requestedQuality)
        choice(
          'Quality',
          [
            ['auto', 'Auto'],
            ...p
              .getRenditions()
              .map((r) => [
                r.id,
                r.height + 'p · ' + Math.round((r.declaredBps || 0) / 1000) + ' kbps',
              ]),
          ],
          a.requestedQuality,
          (v) => p.setQuality(v),
        )
      if (t.audio.length)
        choice(
          'Audio',
          t.audio.map((t) => [t.id, t.label]),
          s?.selection.selectedAudio || t.audio[0].id,
          (k) => p.setAudio(k),
        )
      if (s?.source.url && a?.engine === 'native' && a.format !== 'hls')
        button(
          'Inspect tracks',
          () => {
            s.inspect()
            open('')
          },
          undefined,
          menu,
        )
      if (document.pictureInPictureEnabled && s) button('Picture in picture', pip, undefined, menu)
      if (s) button('Captions', () => open('Captions'), undefined, menu)
    } else {
      if (t.captions.length && s) {
        choice(
          'Captions',
          [['', 'Off'], ...t.captions.map((t) => [t.id, t.label])],
          s.selection.caption || '',
          (v) => p.setCaptions(v || null),
        )
        for (const n of [-0.5, 0, 0.5])
          button(
            n === 0 ? 'Reset ' + s.offset + 's' : n > 0 ? '+0.5s' : '−0.5s',
            () => {
              s.sync(n ? s.offset + n : 0)
              mode = ''
              open('Captions')
            },
            undefined,
            menu,
          )
      }
      button(
        'Load SRT / VTT',
        () => {
          const f = document.createElement('input')
          f.type = 'file'
          f.accept = '.srt,.vtt'
          f.onchange = () => run(() => p.addSubtitles(f.files![0]))
          f.click()
          open('')
        },
        undefined,
        menu,
      )
    }
  }
  function wake() {
    root.classList.remove('yug-fade')
    clearTimeout(fade)
    fade = window.setTimeout(() => {
      if (p.getStats()?.state === 'playing' && !mode) root.classList.add('yug-fade')
    }, 2500)
  }
  function update() {
    const v = get()?.video,
      a = p.getStats(),
      paused = v?.paused ?? true,
      r = v?.seekable,
      n = r?.length || 0,
      failed = a?.state === 'error'
    art.hidden = !!v && !failed
    center.hidden = (!!v && !failed && !paused) || a?.state === 'loading'
    icon(
      center,
      failed ? 'Retry' : v?.ended ? 'Replay' : 'Play video',
      failed || v?.ended ? RotateCcw : Play,
    )
    icon(play, paused ? 'Play' : 'Pause', paused ? Play : Pause)
    icon(sound, v?.muted ? 'Unmute' : 'Mute', v?.muted ? VolumeX : Volume2)
    if (v) vol.value = String(v.muted ? 0 : v.volume)
    vol.style.setProperty('--played', +vol.value * 100 + '%')
    time.textContent =
      clock(v?.currentTime || 0) +
      ' / ' +
      (a?.kind === 'live' ? 'LIVE' : clock(a?.durationSec || 0))
    const target = a?.kind === 'live' ? get()?.target : undefined
    live.hidden =
      a?.kind !== 'live' ||
      !n ||
      (Number.isFinite(target) ? target! - v!.currentTime : (a?.liveEdgeDistanceSec ?? 0) - 1) <= 3
    seek.disabled = !n
    seek.min = String(n ? r!.start(0) : 0)
    seek.max = String(n ? r!.end(n - 1) : 1)
    seek.value = String(v?.currentTime || 0)
    const pct = (x: number) =>
      Math.min(100, (100 * (x - Number(seek.min))) / (Number(seek.max) - Number(seek.min))) + '%'
    seek.style.setProperty('--played', pct(+seek.value))
    seek.style.setProperty('--loaded', pct(+seek.value + (a?.bufferSec || 0)))
    cc.disabled = !v
    picture.disabled = !v
    sound.disabled = !v
    cc.classList.toggle('on', !!get()?.selection.caption)
  }
  seek.oninput = () => run(() => p.seek(+seek.value))
  p.on('state', ({ data: { state } }) => {
    if (state === 'loading') {
      open('')
      const v = get()!.video
      for (const e of ['timeupdate', 'progress', 'volumechange']) v.addEventListener(e, update)
      v.onclick = (e) => {
        if (e.pointerType !== 'touch') run(toggle)
      }
      v.onpointerup = (e) => {
        if (e.pointerType !== 'touch') return
        const x = e.offsetX / v.clientWidth
        if (performance.now() - lastTap < 350 && Math.abs(lastX - x) < 0.25)
          run(() => p.seek(v.currentTime + (x < 0.5 ? -10 : 10)))
        lastTap = performance.now()
        lastX = x
      }
    }
    msg.textContent =
      state === 'loading' ? 'Opening source…' : state === 'buffering' ? 'Buffering…' : ''
    wake()
    update()
  })
  p.on('tracks', update)
  p.on('quality', () => {
    if (mode === 'Settings') {
      mode = ''
      open('Settings')
    }
  })
  p.on('error', ({ data }) => show(data))
  p.on('warning', ({ data }) => show(data))
  root.onpointermove = wake
  root.onpointerdown = (e) => {
    wake()
    if (!menu.contains(e.target as Node) && e.target === get()?.video) {
      open('')
      root.focus({ preventScroll: true })
    }
  }
  root.onkeydown = (e) => {
    if (e.key === 'Escape' && mode) {
      e.preventDefault()
      open('')
      return
    }
    if (
      (e.target as Element).matches('input,select,textarea') ||
      menu.contains(e.target as Node) ||
      (e.target instanceof HTMLButtonElement && e.key === ' ')
    )
      return
    const v = get()?.video
    if (!v) return
    const actions: Record<string, () => unknown> = {
      ' ': toggle,
      k: toggle,
      f: full,
      m: () => sound.click(),
      c: () =>
        p.setCaptions(get()?.selection.caption ? null : p.getTracks().captions[0]?.id || null),
      arrowright: () => p.seek(v.currentTime + 5),
      arrowleft: () => p.seek(v.currentTime - 5),
      arrowup: () => p.setVolume(Math.min(1, v.volume + 0.1)),
      arrowdown: () => p.setVolume(Math.max(0, v.volume - 0.1)),
    }
    const fn = actions[e.key.toLowerCase()]
    if (fn) {
      e.preventDefault()
      wake()
      run(fn)
    }
  }
  update()
  return () => {
    clearTimeout(fade)
    clearTimeout(messageTimer)
  }
}

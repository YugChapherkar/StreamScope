import type { Source, Format } from '../../contracts/player'
export function yugValidate(s: Source) {
  if (!s || !['auto', 'hls', 'dash', 'mp4', 'mkv'].includes(s.format ?? 'auto')) return false
  if (s.file)
    return (
      !s.url &&
      s.file instanceof File &&
      /\.(mp4|mkv)$/i.test(s.file.name) &&
      !['dash', 'hls'].includes(s.format || '')
    )
  try {
    let u = new URL(s.url!)
    return (
      !u.username &&
      !u.password &&
      !/\s/.test(s.url!.trim()) &&
      (u.protocol === 'https:' ||
        (u.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) &&
          u.hostname === location.hostname))
    )
  } catch {
    return false
  }
}
export async function yugDetect(s: Source, signal: AbortSignal): Promise<Format | null> {
  if (s.format && s.format != 'auto') return s.format
  let path = s.file ? s.file.name : new URL(s.url).pathname
  let f = path.toLowerCase().match(/\.(m3u8|mpd|mp4|mkv)$/)?.[1]
  if (f) return f === 'm3u8' ? 'hls' : f === 'mpd' ? 'dash' : (f as Format)
  if (!s.url) return null
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 2000)
  signal.addEventListener('abort', () => ctrl.abort(), { once: true })
  try {
    let r = await fetch(s.url, {
      headers: { Range: 'bytes=0-16383' },
      signal: ctrl.signal,
      referrerPolicy: 'no-referrer',
    })
    if (!r.ok) return null
    let mime = r.headers.get('content-type')?.split(';')[0].toLowerCase() || ''
    if (/mpegurl/.test(mime)) return 'hls'
    if (mime === 'application/dash+xml') return 'dash'
    if (mime === 'video/mp4') return 'mp4'
    if (mime === 'video/x-matroska') return 'mkv'
    if (r.status !== 206) return null
    let reader = r.body!.getReader(),
      bytes = new Uint8Array(16384),
      i = 0
    while (i < bytes.length) {
      let { value, done } = await reader.read()
      if (done || !value) break
      bytes.set(value.subarray(0, bytes.length - i), i)
      i += value.length
    }
    let h = new TextDecoder().decode(bytes)
    if (/^\s*#EXTM3U/.test(h)) return 'hls'
    if (/^\s*(<\?xml[^>]+>\s*)?<MPD\b/.test(h)) return 'dash'
    if (h.slice(4, 8) === 'ftyp' && /^(isom|mp4[12]|avc1|iso[2-9])/.test(h.slice(8))) return 'mp4'
    if (
      bytes[0] === 26 &&
      bytes[1] === 69 &&
      bytes[2] === 223 &&
      bytes[3] === 163 &&
      h.slice(0, 128).includes('matroska')
    )
      return 'mkv'
  } catch {
  } finally {
    clearTimeout(timer)
    ctrl.abort()
  }
  return null
}
export function phxCues(raw: string) {
  const time = (t: string) => {
    let a = t.replace(',', '.').split(':').map(Number)
    return /^(?:\d+:)?[0-5]\d:[0-5]\d[.,]\d{3}$/.test(t) ? a.reduce((s, n) => 60 * s + n, 0) : NaN
  }
  let bad = 0,
    cues: { a: number; b: number; text: string }[] = []
  for (let block of raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .split(/\n\s*\n/)) {
    if (/^WEBVTT|^NOTE/.test(block)) continue
    let lines = block.split('\n'),
      i = lines.findIndex((l) => l.includes('-->')),
      [x, y] = (lines[i] || '').split(/\s*-->\s*/),
      a = time(x),
      b = time(y?.split(' ')[0] || ''),
      text = lines.slice(i + 1).join('\n')
    if (i < 0 || !(a >= 0 && b > a && Number.isFinite(b)) || !text) bad++
    else cues.push({ a, b, text: text.replaceAll('&', '&amp;').replaceAll('<', '&lt;') })
  }
  return { bad, cues }
}

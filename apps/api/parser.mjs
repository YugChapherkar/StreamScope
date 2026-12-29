import { SaxesParser } from 'saxes'
function invalid() {
  throw Error('MANIFEST_INVALID')
}
function limit(n, max) {
  if (n > max) throw Error('LIMIT_EXCEEDED')
}
const int = (n) => (Number.isSafeInteger(+n) && +n > 0 && +n <= 1e12 ? +n : null)
const codec = (s) =>
  typeof s === 'string' &&
  s.length <= 128 &&
  /^(?:(?:avc[13]|hvc1|hev1|vp0?9|av01|mp4a|opus|ac-3|ec-3|dvh1|dvhe)(?:\.[a-f0-9]+)*)(?:,\s*(?:mp4a|opus|ac-3|ec-3)(?:\.[a-f0-9]+)*)?$/i.test(
    s,
  )
    ? s
    : null
function attributes(line) {
  const fields = Object.create(null)
  for (const m of line
    .slice(line.indexOf(':') + 1)
    .matchAll(/(?:^|,)([A-Z0-9-]+)=(?:"([^"]*)"|([^,]*))/g))
    fields[m[1]] = m[2] ?? m[3]
  return fields
}
export function inspect({ manifest, format = 'auto' }) {
  const text = manifest.trim()
  if (format === 'auto') format = text.startsWith('#EXTM3U') ? 'hls' : 'dash'
  const result = {
    format,
    structure: 'mpd',
    kind: 'unknown',
    targetDurationSec: null,
    encryptionSignaled: false,
    renditions: [],
    warnings: [],
  }
  const { renditions, warnings } = result
  function row(id, a) {
    limit(renditions.length + 1, 512)
    renditions.push({
      id,
      width: int(a.width),
      height: int(a.height),
      declaredBps: int(a.bandwidth),
      codec: codec(a.codecs),
    })
  }
  if (format === 'hls') {
    const lines = text.split(/\r?\n/)
    limit(lines.length, 50000)
    if (lines.shift() !== '#EXTM3U') invalid()
    let pending = null,
      key = false,
      media = false,
      ended = false,
      protectedMedia = false
    for (let l of lines) {
      l = l.trim()
      if (!l) continue
      if (l.startsWith('#EXT-X-STREAM-INF:')) {
        if (pending) invalid()
        pending = attributes(l)
      } else if (l.startsWith('#EXT-X-TARGETDURATION:')) {
        media = true
        result.targetDurationSec = int(l.split(':')[1])
        if (!result.targetDurationSec) invalid()
      } else if (l.startsWith('#EXT-X-KEY:')) key = attributes(l).METHOD !== 'NONE'
      else if (l.startsWith('#EXT-X-SESSION-KEY:')) protectedMedia = true
      else if (l === '#EXT-X-ENDLIST') ended = true
      else if (l.startsWith('#EXTINF:')) media = true
      else if (!l.startsWith('#')) {
        if (pending) {
          const [width, height] = (pending.RESOLUTION || '').split('x')
          row('v' + renditions.length, {
            width,
            height,
            bandwidth: pending.BANDWIDTH,
            codecs: pending.CODECS,
          })
          pending = null
        } else if (media && key) protectedMedia = true
      }
    }
    if (pending || media === !!renditions.length) invalid()
    if (media) {
      result.structure = 'media'
      result.kind = ended ? 'vod' : 'live'
    } else {
      result.structure = 'multivariant'
      warnings.push('CHILD_PLAYLISTS_NOT_READ')
    }
    result.encryptionSignaled = protectedMedia || (!media ? null : false)
  } else {
    const xml = new SaxesParser({ xmlns: true })
    let nodes = 0,
      p = -1,
      a = -1,
      r = -1,
      stack = [],
      adapt = {}
    xml.on('doctype', invalid)
    xml.on('error', invalid)
    xml.on('opentag', (t) => {
      limit(++nodes, 50000)
      limit(stack.length + 1, 64)
      const tag = t.local,
        parent = stack.at(-1)
      if (t.uri === 'http://www.w3.org/2001/XInclude') invalid()
      const x = Object.fromEntries(Object.values(t.attributes).map((k) => [k.name, k.value]))
      if (!parent) {
        if (tag !== 'MPD' || !['dynamic', 'static', undefined].includes(x.type)) invalid()
        result.kind = x.type === 'dynamic' ? 'live' : 'vod'
      }
      if (tag === 'ContentProtection') result.encryptionSignaled = true
      if (tag === 'Period' && parent === 'MPD') {
        p++
        a = -1
      }
      if (tag === 'AdaptationSet' && parent === 'Period') {
        a++
        r = -1
        adapt = x
      }
      if (tag === 'Representation' && parent === 'AdaptationSet') {
        r++
        const data = { ...adapt, ...x }
        if (
          data.contentType === 'video' ||
          data.mimeType?.startsWith('video/') ||
          (!data.mimeType &&
            !data.contentType &&
            (data.width || data.height || /^(avc|hvc|vp|av0)/i.test(data.codecs)))
        )
          row('p' + p + '-a' + a + '-r' + r, data)
      }
      stack.push(tag)
    })
    xml.on('closetag', () => stack.pop())
    xml.write(text).close()
    if (p < 0) invalid()
  }
  if (result.encryptionSignaled) warnings.push('PROTECTION_SIGNALED')
  if (!renditions.length) warnings.push('NO_VIDEO_LADDER')
  if (renditions.some((r) => !r.width || !r.height || !r.declaredBps))
    warnings.push('PARTIAL_METADATA')
  return result
}

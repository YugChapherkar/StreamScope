import { yugValidate } from '../../packages/inspect/index'
import { createPlayer } from '@streamscope/player'
export async function embed(el: HTMLElement) {
  el.className = 'embed'
  const q = new URLSearchParams(location.search),
    origin = q.get('parent')
  let allowed = location.origin
  try {
    const cfg = await (await fetch('/parent.json')).json()
    if (cfg.parent !== "'self'") allowed = cfg.parent
  } catch {}
  if (origin !== allowed || parent === window) {
    el.textContent = 'Parent origin unavailable.'
    return
  }
  const p = createPlayer(el, { controls: q.get('controls') !== '0', stats: true })
  function send(data: object) {
    parent.postMessage({ v: 1, ...data }, allowed)
  }
  for (const k of [
    'state',
    'ready',
    'firstframe',
    'quality',
    'stats',
    'warning',
    'error',
    'ended',
  ] as const)
    p.on(k, (event) => send({ event }))
  addEventListener('pagehide', () => p.destroy())
  addEventListener('message', async (e) => {
    if (e.source !== parent || e.origin !== allowed || e.data?.v !== 1) return
    const { command, id, payload: a = {} } = e.data
    if (typeof id !== 'string' || id.length > 128) return
    try {
      let data = null
      if (!a || typeof a !== 'object' || Array.isArray(a)) throw Error()
      const keys: Record<string, string[]> = {
        load: ['url', 'format', 'play'],
        seek: ['seconds'],
        setQuality: ['id'],
      }
      if (Object.keys(a).some((k) => !(keys[command] || []).includes(k))) throw Error()
      switch (command) {
        case 'load':
          if (
            typeof a.url !== 'string' ||
            (a.play !== undefined && typeof a.play !== 'boolean') ||
            !yugValidate({ url: a.url, format: a.format })
          )
            throw Error()
          await p.load({ url: a.url, format: a.format }, { play: a.play === true })
          break
        case 'play':
          await p.play()
          break
        case 'pause':
          p.pause()
          break
        case 'seek':
          if (!Number.isFinite(a.seconds)) throw Error()
          p.seek(a.seconds)
          break
        case 'setQuality':
          if (typeof a.id !== 'string') throw Error()
          await p.setQuality(a.id)
          break
        case 'getStats':
          data = p.getStats()
          break
        case 'destroy':
          p.destroy()
          break
        default:
          throw Error()
      }
      send({ id, ok: true, data })
    } catch (err: any) {
      send({
        id,
        ok: false,
        error: {
          code: typeof err.code === 'string' ? err.code : 'INVALID_SOURCE',
          message: 'Player command failed.',
        },
      })
    }
  })
  send({ event: 'embed-ready' })
}

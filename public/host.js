import { createPlayer } from '/sdk/player.js'
const players = Array.from(document.querySelectorAll('main div'), (el) =>
  createPlayer(el, { stats: true, muted: true }),
)
document.querySelector('body > button').onclick = () =>
  players.forEach((p) => p.load({ url: location.origin + '/media/demo.mp4' }, { play: true }))
const frame = document.querySelector('iframe')
addEventListener('message', (e) => {
  if (
    e.origin !== location.origin ||
    e.source !== frame.contentWindow ||
    e.data?.v !== 1 ||
    e.data.event !== 'embed-ready'
  )
    return
  frame.contentWindow.postMessage(
    {
      v: 1,
      id: 'sample',
      command: 'load',
      payload: { url: location.origin + '/media/demo.mp4', play: false },
    },
    location.origin,
  )
})
frame.src = '/embed?parent=' + encodeURIComponent(location.origin)
addEventListener('pagehide', () => players.forEach((p) => p.destroy()))

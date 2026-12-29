import { createPlayer } from '@streamscope/player'
import '@streamscope/player/style.css'

export function mountTester(root: HTMLElement, start: HTMLButtonElement, url: HTMLInputElement) {
  const player = createPlayer(root, { controls: true, stats: true })
  const off = player.on('stats', ({ data }) => {
    console.log({ bufferSec: data.bufferSec, firstFrameMs: data.firstFrameMs })
  })
  const warn = player.on('warning', ({ data }) => console.warn(data.code))
  const startTest = async () => {
    try {
      await player.load({ url: url.value.trim(), format: 'auto' }, { play: true })
    } catch (problem) {
      console.error((problem as { code: string }).code)
    }
  }
  start.addEventListener('click', startTest)
  return () => {
    start.removeEventListener('click', startTest)
    off()
    warn()
    player.destroy()
  }
}

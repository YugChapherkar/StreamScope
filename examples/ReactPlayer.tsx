import { useEffect, useRef } from 'react'
import { createPlayer } from '@streamscope/player'
import '@streamscope/player/style.css'
export function ReactPlayer({ url }: { url: string }) {
  const mount = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const player = createPlayer(mount.current!, { stats: true })
    const off = player.on('error', ({ data }) => console.warn(data.code))
    player.load({ url }).catch((e) => {
      if (e.code === 'INVALID_SOURCE') console.warn(e.code)
    })
    return () => {
      off()
      player.destroy()
    }
  }, [url])
  return <div style={{ aspectRatio: '16/9' }} ref={mount} />
}

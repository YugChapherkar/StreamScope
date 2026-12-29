import { Input, MP4, MATROSKA, CustomSource } from 'mediabunny'
self.onmessage = async ({ data: file }: { data: File | string }) => {
  let left = 4194304
  async function range(start: number, end: number) {
    const r = await fetch(String(file), {
      headers: { Range: 'bytes=' + start + '-' + (end - 1) },
      referrerPolicy: 'no-referrer',
    })
    if (
      r.status !== 206 ||
      Number(r.headers.get('content-length')) !== end - start ||
      !r.headers.has('content-length')
    ) {
      await r.body?.cancel()
      throw Error()
    }
    return r
  }
  try {
    const source = new CustomSource({
      getSize: async () => {
        if (typeof file !== 'string') return file.size
        let r = await range(0, 1)
        left--
        await r.body?.cancel()
        return Number(r.headers.get('content-range')?.split('/')[1])
      },
      async read(a, b) {
        left -= b - a
        if (left < 0) throw Error()
        return new Uint8Array(
          await (typeof file === 'string' ? await range(a, b) : file.slice(a, b)).arrayBuffer(),
        )
      },
    })
    const input = new Input({ source, formats: [MP4, MATROSKA] })
    const audio = await input.getAudioTracks(),
      video = await input.getPrimaryVideoTrack()
    const tracks = await Promise.all(
      audio.map(async (t) => ({
        codec: await t.getCodec(),
        supported:
          typeof AudioDecoder === 'undefined' ? null : await t.canDecode().catch(() => null),
      })),
    )
    postMessage({ tracks, video: await video?.getCodec() })
    input.dispose()
  } catch {
    postMessage(null)
  }
}

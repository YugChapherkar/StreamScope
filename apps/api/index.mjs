import express from 'express'
import { Worker } from 'node:worker_threads'
import { randomUUID } from 'node:crypto'
const key = process.env.STREAMSCOPE_KEY
if (!key) throw Error('Set STREAMSCOPE_KEY on the API server.')
const app = express(),
  counts = new Map()
setInterval(() => counts.clear(), 60000).unref()
function allowed(id, max) {
  let n = (counts.get(id) || 0) + 1
  counts.set(id, n)
  return n <= max
}
const codes = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  413: 'TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  422: 'MANIFEST_INVALID',
  429: 'RATE_LIMITED',
  500: 'INTERNAL',
}
app.disable('x-powered-by')
app.post(
  '/v1/inspect',
  (req, res, next) => {
    const requestId = randomUUID(),
      start = performance.now()
    res.set('Cache-Control', 'no-store')
    res.on('finish', () =>
      console.log(
        JSON.stringify({
          requestId,
          status: res.statusCode,
          durationMs: Math.round(performance.now() - start),
          size: Number(req.headers['content-length']) || 0,
        }),
      ),
    )
    res.locals = {
      requestId,
      fail: (n, code = codes[n]) => {
        if (n === 429) res.set('Retry-After', '60')
        res
          .status(n)
          .json({
            requestId,
            code,
            message:
              n === 422
                ? 'Expected a valid HLS playlist or DASH MPD within service limits.'
                : 'Request rejected. ' + code,
          })
      },
    }
    if (!allowed('ip:' + req.ip, 120)) return res.locals.fail(429)
    if (req.headers.authorization !== 'Bearer ' + key) return res.locals.fail(401)
    if (!allowed('key', 60)) return res.locals.fail(429)
    if (!req.is('application/json')) return res.locals.fail(415)
    next()
  },
  express.json({ limit: 1048576, inflate: false }),
  (req, res) => {
    const b = req.body,
      { fail, requestId } = res.locals
    if (
      typeof b?.manifest !== 'string' ||
      !b.manifest.length ||
      Object.keys(b).some((k) => !['format', 'manifest'].includes(k)) ||
      ('format' in b && !['auto', 'dash', 'hls'].includes(b.format))
    )
      return fail(400)
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
      workerData: b,
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: 64 },
    })
    let done = false
    function finish(data) {
      if (done) return
      done = true
      clearTimeout(timer)
      void worker.terminate()
      if (!data) fail(500)
      else if (data.code) fail(422, data.code)
      else res.json({ requestId, ...data })
    }
    const timer = setTimeout(() => finish({ code: 'LIMIT_EXCEEDED' }), 1000)
    worker.once('message', finish).once('error', () => finish())
  },
  (err, req, res, next) => res.locals.fail([400, 413, 415].includes(err.status) ? err.status : 500),
)
app.listen(process.env.API_PORT || 8787, '127.0.0.1')

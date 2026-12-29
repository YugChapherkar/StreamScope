import express from 'express'
import path from 'node:path'
const app = express(),
  parent = process.env.PARENT_ORIGIN ? new URL(process.env.PARENT_ORIGIN).origin : "'self'"
app.disable('x-powered-by')
app.use((req, res, next) => {
  res.set('Referrer-Policy', 'no-referrer')
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob: https: http://localhost:* http://127.0.0.1:*; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; worker-src 'self' blob:; frame-ancestors " +
      (req.path === '/embed' ? parent : "'self'"),
  )
  if (req.path.startsWith('/media/')) res.set('Access-Control-Allow-Origin', '*')
  if (req.path === '/embed') res.set('X-Robots-Tag', 'noindex')
  next()
})
app.get('/parent.json', (_, res) => res.json({ parent }))
app.use(express.static('dist'))
app.get('/{*path}', (req, res) => {
  if (
    !/^\/(?:tools|docs|embed|hlsplayer|(?:hls|dash|mp4|mkv|video|m3u8|mpd)-player)?\/?$/.test(
      req.path,
    )
  )
    return res.sendStatus(404)
  res.sendFile(path.resolve('dist/index.html'))
})
app.listen(process.env.PORT || 4173, '0.0.0.0')

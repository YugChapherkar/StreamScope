import express from 'express'
const app = express()
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*')
  next()
})
app.use('/media', express.static('public/media', { maxAge: 0 }))
app.listen(4175, '127.0.0.1')

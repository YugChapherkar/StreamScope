import { cpSync } from 'node:fs'
cpSync('public', 'dist', { recursive: true, filter: (path) => path !== 'public/media/live' })
import { build } from 'esbuild'
await build({
  entryPoints: ['server.mjs'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: 'launch.cjs',
  legalComments: 'eof',
})

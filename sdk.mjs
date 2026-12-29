import { build } from 'esbuild'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs'
const outdir = 'packages/player/dist'
await build({
  entryPoints: {
    player: 'packages/player/src/player.ts',
    metadata: 'packages/inspect/metadata.ts',
  },
  outdir,
  format: 'esm',
  target: 'es2022',
  bundle: true,
  minify: true,
  splitting: true,
  legalComments: 'eof',
})
copyFileSync('packages/player/src/style.css', outdir + '/style.css')
writeFileSync(
  outdir + '/player.d.ts',
  readFileSync('contracts/player.ts', 'utf8').replace(
    'Public contract only. Implement it in the SDK package.',
    '',
  ),
)
cpSync(outdir, 'public/sdk', { recursive: true })
const notices = [
  'hls.js',
  'dashjs',
  'lucide',
  'mediabunny',
  'react',
  'react-dom',
  'lucide-react',
  '@fontsource-variable/inter',
].map(
  (name) =>
    name +
    '\n' +
    readFileSync('node_modules/' + name + '/LICENSE' + (name === 'dashjs' ? '.md' : ''), 'utf8'),
)
notices.push('react-markdown\n' + readFileSync('node_modules/react-markdown/license', 'utf8'))
writeFileSync(
  outdir + '/NOTICES.txt',
  notices.join('\n\n') +
    '\n' +
    readFileSync('node_modules/dashjs/dist/modern/esm/dash.all.min.js.LICENSE.txt', 'utf8'),
)
copyFileSync(outdir + '/NOTICES.txt', 'public/sdk/NOTICES.txt')
for (const path of [
  'GUIDE.md',
  'examples/ReactPlayer.tsx',
  'examples/inspect.json',
  'contracts/openapi.yaml',
]) {
  cpSync(path, 'public/reference/' + path.split('/').pop())
}

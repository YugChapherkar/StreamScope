import assert from 'node:assert/strict'
import { inspect } from '../apps/api/parser.mjs'
import { PhxRate, YugStalls, yugBuffer } from '../packages/metrics/index.ts'
import { phxCues } from '../packages/inspect/index.ts'
let rate = new PhxRate()
assert.equal(rate.read(10000), null)
rate.add(1000, 2500000)
assert.equal(rate.read(10000), 2e6)
assert.equal(rate.read(11000), 0)
assert.equal(yugBuffer({ length: 2, start: (i) => [0, 12][i], end: (i) => [5, 20][i] }, 4), 1)
let s = new YugStalls()
s.wait(0)
s.end(249)
s.wait(500)
s.wait(600)
s.end(750)
assert.deepEqual(s.read(900), { stalls: 1, stallMs: 250 })
assert.equal(phxCues('\uFEFF1\n00:00:00,000 --> 00:00:01,000\nनमस्ते\n\nbad').bad, 1)
const parse = (manifest) => inspect({ manifest })
assert.equal(
  parse('#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-KEY:METHOD=AES-128\n#EXTINF:2,\nx')
    .encryptionSignaled,
  true,
)
assert.equal(
  parse(
    '<MPD type="dynamic"><Period><AdaptationSet mimeType="video/mp4" width="800"><Representation id="secret" /></AdaptationSet></Period></MPD>',
  ).renditions[0].width,
  800,
)
for (let text of [
  '<!DOCTYPE MPD><MPD/>',
  '<MPD>' + '<a>'.repeat(70),
  '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1',
  '#EXTM3U\n' + '#EXT-X-STREAM-INF:BANDWIDTH=1\na\n'.repeat(513),
])
  assert.throws(() => parse(text))
console.log('Metrics, captions and manifest checks passed')

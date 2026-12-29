# StreamScope guide

## Quick start

Unzip the project, open a terminal in the folder containing `launch.cjs`, and run the command below with Node.js 24. The bundled player includes the browser libraries and sample media. It works without the inspection service.

```sh
node launch.cjs
```

1. Open **http://localhost:4173** in a modern browser. Use the local server so the browser can load modules, workers and media.
2. Choose **Universal Player**. Paste the complete direct HTTPS link into **Media URL**. Leave **Auto-detect** selected for a link ending in .m3u8, .mpd, .mp4 or .mkv.
3. Press **Enter** or **Play video**. If the browser blocks playback, press the play button on the video.
4. Check **Player info** for the engine, resolution and first frame. Use **Clear** to stop the session and release local files.

To check your setup first, open a format tab and select **Try sample**. The test pattern includes a quiet tone. If the sample plays and your link fails, check the source and server settings below.

## HLS, DASH and files

### HLS · M3U8

Open **HLS Player**, paste the master playlist or a media playlist and choose **Play M3U8**. Both live and on-demand playlists work when their resources are accessible. A master playlist can offer several quality levels. A media playlist may have one. Apple browsers with native HLS may manage quality themselves. Other supported browsers use hls.js.

### MPEG-DASH · MPD

Open **DASH Player**, paste the MPD link and select **Play MPD**. Static presentations play on demand. Dynamic presentations use a moving live window. The browser needs Media Source Extensions and compatible codecs. StreamScope uses dash.js with a target delay of three fragments for live playback. Keep the device clock accurate because external clock synchronization is disabled.

### MP4 and MKV

Paste a direct file link or select **Open local file**. You can also drop one video and one optional subtitle file onto the player. Local files stay in the browser. Native playback depends on the codecs inside the container. H.264 video with AAC audio in MP4 is a practical compatibility choice. MKV support varies, especially for audio.

**Inspect tracks** in Settings requests optional metadata for remote files. This needs readable byte ranges. Local files are inspected automatically. The reader has a 4 MiB budget, so **Metadata incomplete** can appear even during successful playback. Codec checks indicate likely support.

### Signed or extensionless links

Keep the entire URL, including its query string. The player masks parameters when the field loses focus. The eye button reveals them. Pasting alone sends no request. Known extensions are matched case-insensitively in the path.

For a link with no recognizable extension, Auto-detect tries a single byte-range request of up to 16 KiB with a two-second timeout. If the server blocks detection, use the format selector and press Play again. Choose a format **before** starting a one-use link to skip the probe. A web page, login screen, RTMP feed or isolated media segment cannot serve as a playlist.

## Controls and captions

- Use the timeline to seek within the available window. **Go live** moves toward the playback engine's target. Double-tap the left or right side of the video to skip ten seconds.
- Open **Settings** for playback speed, quality and audio where available. **Auto** allows adaptation. The requested level can differ from the playing level until buffered video finishes.
- Select **Subtitles** or the captions menu to load UTF-8 SRT or WebVTT up to 2 MiB and 10,000 cues. Choose a track, adjust timing in half-second steps, reset the offset or turn captions off. A new video clears external captions.
- Focus the video before using shortcuts. **K** or **Space** toggles playback. **Left** and **Right** seek five seconds. **Up** and **Down** adjust volume. **M** mutes, **C** toggles captions, **F** toggles fullscreen and **Escape** closes a menu. Sliders and form inputs retain their own keyboard behavior.

## Diagnostics and privacy

**Resolution** comes from the decoded video. **Playing bitrate** is the declared bandwidth of the active representation and may include audio for HLS. **Bandwidth estimate** is the engine's estimate of delivery capacity. **Segment length** refers to a completed video segment. Browser-managed playback can leave these fields blank.

The chart covers the last 60 seconds. Green shows declared bitrate. Blue shows completed media transfers averaged over up to ten seconds. The dashed line shows seconds buffered ahead in the current continuous time range. Point at the chart for values. A dash means unavailable. A measured zero is valid even when buffered playback continues.

**Dropped frames** compares dropped and total video frames. **First frame** measures time since the play request using a frame callback or a playing-event approximation. **Stalls** counts waits of at least 250 ms after startup during active playback. **Live edge distance** measures the gap to the end of the seekable window. It cannot measure delay from the camera.

**Export JSON** previews the session summary, rolling samples, renditions and recent sanitized events before download. **Copy test link** shares the source itself after confirmation. Check the path for secrets. Query strings, fragments, local files and suspected credentials block sharing. Opening a shared link fills the form and waits for Play.

Remote playback contacts the media server and the resources referenced by its playlists. Use sources you trust and have permission to access. The tester does not forward the source to the inspection API.

## Troubleshooting

### The player cannot open a URL

Check whether the response is a real playlist, MPD or video. An HLS playlist begins with `#EXTM3U`. A DASH manifest has an `MPD` root. Pick the matching format manually for a generic endpoint. Use HTTPS. HTTP is accepted for development on matching loopback hostnames only.

### Access denied, missing files or timeouts

- **401 or 403** usually means the link has expired or access is restricted. Obtain a fresh authorized link. Verify permission for every referenced file. The parent URL's query parameters do not automatically carry over to relative child URLs.
- **404** means a resource was missing. Check the playlist path, relative segment paths and the current live window.
- **Network or CORS** means the browser could not read a resource. Use the browser's Network panel to find the failed request. Check TLS, redirects, connectivity and the server configuration below.
- **Timeout** means startup did not finish within 15 seconds. Check the origin and retry. A login-only page, custom authorization header or DRM license requirement needs its own authorized integration. This player provides no licensing service.

### No sound, black video or buffering

Check mute, device volume and audio track selection. A missing track differs from a codec the device cannot decode. Try another supported track or a compatible encode. If the buffer keeps shrinking, choose a lower quality or return to Auto. If a live stream falls behind, use Go live. Try the included sample on the same browser to isolate the problem.

### Media server checklist

- Serve HLS as `application/vnd.apple.mpegurl`, DASH as `application/dash+xml` and MP4 as `video/mp4`. Return media bytes instead of an HTML error page with status 200.
- For cross-origin JavaScript streaming, authorize the tester origin on manifests, child playlists, segments, initialization data, keys and captions. Include CORS headers on redirects and range responses. Handle OPTIONS when a browser preflights a request.
- Support byte ranges with **206 Partial Content**, Content-Range and accurate Content-Length for seeking and remote inspection. Expose Content-Range to the browser. A progressive file may still play when optional inspection fails.
- The sample headers below assume the tester runs at localhost on port 4173. Set them on the media server and use your actual trusted origin in production.

```http
Access-Control-Allow-Origin: http://localhost:4173
Access-Control-Allow-Methods: GET, HEAD, OPTIONS
Access-Control-Allow-Headers: Range
Access-Control-Expose-Headers: Content-Range, Accept-Ranges
Accept-Ranges: bytes
```

## Player SDK

Open **/host.html** for a working plain HTML integration. The bundled ESM module, stylesheet, engines and worker live together in `dist/sdk`. Keep them together. For a bundler, install the local `packages/player` directory after building and import `@streamscope/player` and `@streamscope/player/style.css`. See `examples/ReactPlayer.tsx` for React cleanup.

The following example runs on the same origin as the bundled SDK. Put the markup in an HTML page and the module in a separate file called `watch.js`. Substitute a direct HTTPS URL or change the sample suffix to mpd or mp4.

```html
<link rel="stylesheet" href="/sdk/style.css">
<div id="video" style="aspect-ratio:16/9"></div>
<button id="start">Play stream</button>
<p id="status" role="status"></p>
<script type="module" src="./watch.js"></script>
```

```js
import { createPlayer } from '/sdk/player.js'
const player = createPlayer(document.querySelector('#video'), { stats: true })
const status = document.querySelector('#status')
const off = player.on('state', ({ data }) => {
  status.textContent = data.state
})
document.querySelector('#start').onclick = async () => {
  try {
    const url = new URL('/media/demo.m3u8', location.origin).href
    await player.load({ url, format: 'auto' }, { play: true })
  } catch (error) {
    if (error.code !== 'CANCELLED') status.textContent = error.message
  }
}
window.addEventListener('pagehide', () => {
  off()
  player.destroy()
}, { once: true })
```

### Methods and lifecycle

- `createPlayer(mount, options)` defaults to controls on, muted off and stats events off. Give the mount a width and height or aspect ratio.
- `load({url, format}, {play})` accepts auto, hls, dash, mp4 or mkv. Use `load({file})` for a browser File. Play defaults to false. A superseded load rejects with CANCELLED. GESTURE_REQUIRED means the user can press Play.
- `play()`, `pause()`, `seek(seconds)` and `goLive()` control playback. Use `setVolume(0.8)`, `setMuted(false)` and `setRate(1.25)` for volume, mute and speed. Rates range from 0.5 to 2.
- `getRenditions()` and `getTracks()` expose available choices. Pass current IDs to `setQuality(id)`, `setAudio(id)` or `setCaptions(id)`. Use `setQuality('auto')` to restore adaptation. `addSubtitles(file)` returns a promise for the caption ID. Pass null to setCaptions to turn captions off. Refresh IDs after source or period changes.
- `getStats()` returns a snapshot or null before a session. `on(type, handler)` returns an unsubscribe function. `destroy()` releases the instance. Create a new instance to start again after destruction.

### Events and types

Events carry type, sessionId, elapsedMs and data. Listen for **state**, **ready**, **firstframe**, **quality**, **tracks**, **stats**, **warning**, **error** and **ended**. Ready means metadata is available. Firstframe records presentation separately. Enable stats for one-second events while visible. Problem objects include code, message, fatal, retryable and httpStatus. See `contracts/player.ts` for every field, unit and nullable value.

## Iframe integration

Set the web server's `PARENT_ORIGIN` to the exact trusted embedding origin before launch. The default allows the same origin. The frame checks both the parent window and its origin. The server enforces frame-ancestors. Use a dedicated parent page with this markup and a separate module called `embed-host.js`.

```html
<iframe title="StreamScope" allow="autoplay; fullscreen; picture-in-picture"
  referrerpolicy="no-referrer" allowfullscreen
  style="width:100%;aspect-ratio:16/9;border:0"></iframe>
<script type="module" src="./embed-host.js"></script>
```

```js
const frame = document.querySelector('iframe')
const origin = location.origin
window.addEventListener('message', event => {
  if (event.origin !== origin || event.source !== frame.contentWindow) return
  if (event.data?.v !== 1 || event.data.event !== 'embed-ready') return
  frame.contentWindow.postMessage({
    v: 1, id: 'demo', command: 'load',
    payload: { url: origin + '/media/demo.mpd', format: 'dash', play: false }
  }, origin)
})
frame.src = origin + '/embed?parent=' + encodeURIComponent(location.origin)
```

For a separate player domain, replace the origin constant with the HTTPS origin serving StreamScope. Keep the parent query set to the host page's origin. Media URLs travel in messages. Add `&controls=0` only when your host supplies accessible controls.

Use a unique string id of up to 128 characters. **load** takes url and optional format and play. **seek** takes seconds. **setQuality** takes id. **play**, **pause**, **getStats** and **destroy** need no payload. Successful replies contain v, id, ok and data. Failed replies set ok to false and return error with code and message. Pushed playback events use v and event. Ignore messages from any other origin or window.

## Manifest API

The optional server parses supplied HLS or DASH text. It cannot fetch a URL, follow child playlists, test decoding or verify playback. Keep the bearer secret in server-side code. Install dependencies with pnpm first. Run this local smoke test from the project directory in Bash.

```sh
export STREAMSCOPE_KEY="$(openssl rand -hex 32)"
node apps/api/index.mjs &
api_pid=$!
sleep 1
curl -sS http://127.0.0.1:8787/v1/inspect \
  -H "Authorization: Bearer $STREAMSCOPE_KEY" \
  -H "Content-Type: application/json" \
  --data-binary @examples/inspect.json
kill "$api_pid"
```

Send JSON containing **manifest** and optional **format** set to auto, hls or dash. The example below declares a DASH representation.

```json
{
  "format": "dash",
  "manifest": "<MPD type='static'><Period><AdaptationSet mimeType='video/mp4'><Representation width='1280' height='720' bandwidth='1800000'/></AdaptationSet></Period></MPD>"
}
```

A 200 response contains requestId, format, structure, kind, targetDurationSec, encryptionSignaled, renditions and warnings. Unknown values can be null. A master playlist may leave live status and encryption unknown because children are not fetched. Refer to `contracts/openapi.yaml` for request and response examples.

The service accepts up to 1 MiB of UTF-8 JSON. It limits parsing to one second, 50,000 lines or XML elements, depth 64 and 512 video representations. Each process permits 60 requests per minute per key and 120 per IP. On 429 respect Retry-After. Other responses include 400 for invalid fields, 401 for missing or invalid credentials, 413 for size, 415 for media type, 422 for invalid or excessive manifests and 500 for internal errors.

## Deployment and verification

Use Node 24 and pnpm 11. The source build needs Python 3 and FFmpeg with libx264, AAC and drawtext to generate fixtures. The downloaded release already contains them. See README.md for browser tests and live fixture commands.

```sh
pnpm install --frozen-lockfile
pnpm fixtures
pnpm test
pnpm build
pnpm start
```

The web server listens on **PORT** (default 4173) on all interfaces. Use HTTPS and restrict network access as appropriate. The optional inspection API listens on loopback at **API_PORT** (default 8787). Configure **STREAMSCOPE_KEY** through a secret manager. Deny API egress at deployment, keep request bodies and authorization headers out of logs and preserve the security headers in server.mjs.

The release includes browser evidence and benchmark data in the evidence directory. Linux Chromium has been tested. Codec support, mobile behavior, fullscreen and native streaming metrics vary. Validate important streams on the devices you plan to support.

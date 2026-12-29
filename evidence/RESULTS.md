# Verification

Production bundles were exercised with Linux Chromium 156.0.8078.79 on a shared AMD EPYC 9V45 Cloud host. All five routes played their samples. Automated desktop widths were 360, 390, 768, 1024, 1440 and 1920 px. See 360.png, 1440.png and stream.png. Physical Android, iOS, Safari, Firefox and assistive technology were unavailable for this run.

## Startup

The SDK host used muted playback with stats enabled, loopback media on a second origin and CDP network emulation at 20 Mbps down, 5 Mbps up and 40 ms latency with no added loss. FFmpeg generated 720p H.264/AAC and aligned 360p, 540p and 720p representations with two-second segments. Live playlists advanced continuously. Cold trials reloaded the shell and cleared browser cache before loading the media. Warm trials reused a page and engine module with caching enabled. The warm harness navigates once after priming. The host also loads an independent paused example. Other checks ran concurrently during some measurements.

Each cell gives nearest-rank p50 / p75 / p95 in milliseconds for 30 trials. All 300 selected rows used frame callbacks. The timing interval runs from SDK session creation to the callback, excluding UI validation, user interaction and shell startup.

| Fixture | Cold | Warm | Raw evidence |
|---|---|---|---|
| MP4 | 102 / 106 / 142 | 28 / 31 / 79 | trials.jsonl |
| HLS VOD | 579 / 586 / 610 | 161 / 162 / 212 | trials.jsonl |
| DASH VOD | 626 / 638 / 701 | 170 / 176 / 190 | trials.jsonl |
| HLS live | 692 / 700 / 837 | 213 / 238 / 371 | live-trials.jsonl |
| DASH live, tuned | 836 / 871 / 1079 | 182 / 206 / 361 | dash-delay.jsonl |

Measurements were taken at implementation milestones. Initial live DASH cold p75 of 3767 ms missed the proposed 2500 ms goal. Removing external clock requests alone still yielded 3409 ms in the intermediate run. A three-fragment live delay with suggested presentation delay disabled reduced cold p75 to 871 ms. This can increase distance from the live edge. An accurate client clock matters because DASH UTC synchronization is disabled. Original and intermediate trials are retained in live-trials.jsonl and dash-retest.jsonl. Browser tests were rerun after final packaging. The performance suite was not repeated for every subsequent control or packaging change.

The app shell uses about 55.6 kB gzip and the shared SDK about 10.9 kB gzip. The adaptive engines and inspection worker are lazy. See build.txt. Visible loading feedback p95, long-duration stall percentage and a separate network recovery benchmark remain unmeasured.

## Coverage

| ID | Result and bounds |
|---|---|
| T01 | Signed uppercase HLS URL unchanged without probing. Sharing disabled. See scenarios.txt. |
| T02 | Readable extensionless MPD detected. Blocked probe recovered through explicit DASH selection. |
| T03 | Both selectors accepted a manual choice and returned to Auto. Rendered IDs observed. Adaptation under a bandwidth change needs more testing. |
| T04 | Duplicate-height HLS IDs and different DASH period IDs observed after seeking across the boundary. See extra.txt. |
| T05 | Both live seek ranges advanced during pause. Resume and Go live reduced distance. No-DVR device behavior unverified. |
| T06 | Remote MP4 seek and local playback verified. Cross-origin metadata denial needs additional testing. |
| T07 | Local AAC, AC-3 and silent fixtures returned distinct metadata. Codec support is an estimate. |
| T08 | Hindi SRT added to real video. Invalid block detection unit tested. Overlaps and offset controls need additional device checks. |
| T09 | Buffer gaps, trailing bytes and 250 ms threshold tested in tests/unit.mjs. Background suspension and real network stalls unverified. |
| T10 | Missing HLS, blocked probe, invalid draft and simulated gesture rejection with recovery verified. Full failure matrix remains open. |
| T11 | 30 immediate loads yielded 29 cancellations and no mount children after double destroy. No heap or network leak audit. |
| T12 | Shared source waited for Play. Report omitted the test secret and filename. |
| T13 | No page overflow at six widths. Keyboard pause passed. Physical touch, zoom and screen reader checks remain open. |
| T14 | Two SDK instances played simultaneously. Correct parent received responses. Sibling window, invalid command and mismatched parent rejected. See defense.txt. |
| T15 | API examples matched both contracts. Body, auth, type, malformed XML, DTD, depth and rendition cases tested. No OS-level network isolation test. |
| T16 | Browser smoke tests ran independently of the inspection service. See browser.txt. |
| T17 | Startup samples and bundle size recorded above. Full release performance certification remains open. |

## Known limitations

MKV depends on browser demuxing and codecs. Native controls and metrics vary by browser. Metadata outside the bounded read budget may be unavailable. Remote inspection is opt-in and requires range support. The custom captions path uses browser text tracks, whose position depends on the device. Deployment-specific DRM, credential forwarding and media proxying are outside the player scope.

## Documentation and playback update

The bundled /docs page and offline GUIDE.md cover the player, cross-origin media setup, troubleshooting, SDK, embedding and inspection. See guide.txt for the production Chromium checks and docs-1440.png and docs-360.png for the tested layouts. The guide's three sample links loaded only on Play. The Universal Player rendered cross-origin HLS and DASH in both live and on-demand modes, plus progressive MP4. The code samples for direct SDK usage and iframe playback were exercised from the rendered guide. The media origin was a controlled local server. Results do not establish compatibility with arbitrary external services, rights-protected streams or untested devices.

<p align="center">
  <img src="public/mark.svg" width="68" alt="StreamScope logo">
</p>

# StreamScope

**Play a video, watch a live stream, or find out why it keeps stopping.**

Paste a video link or open a file from your device. StreamScope shows the picture, the sound options, and what the player is doing as it plays. You can try it with the sample videos included in the download.

[Quick start](#quick-start) · [Features](#features) · [Screenshots](#screenshots) · [User guide](GUIDE.md) · [How the code works](info.md) · [Test results](evidence/RESULTS.md)

![StreamScope on a desktop with the video link box, five player tabs and the Player info panel](evidence/1440.png)

## Quick start

1. Unzip the project and install **Node.js 24** if you need it.
2. Open a terminal in the folder that contains `launch.cjs`. Keep the `dist` folder beside it.
3. Run this command.

```sh
node launch.cjs
```

4. Open **[localhost:4173](http://localhost:4173)** and click **Try a sample**. You should see color bars and a moving clock. The sample also makes a quiet tone.
5. Paste your own direct HTTPS video link and press **Enter**, or choose **Open local file**.

The downloaded app includes its player libraries and samples. You can try them offline without an account, password or API key. Press **Ctrl+C** in the terminal to stop the server.

> **Using a source checkout?** Follow [Build from source](#build-from-source) first. The ready-to-run files come with the ZIP.

## Pick a player

| What you have | Open this tool | What happens |
| --- | --- | --- |
| A link and no idea which format it uses | [Universal Player](http://localhost:4173/video-player) | It checks the link and picks a player. You can also choose the format yourself. |
| An HLS playlist ending in `.m3u8` | [HLS Player](http://localhost:4173/hls-player) | Watch a live channel or a saved show. |
| A DASH stream ending in `.mpd` | [DASH Player](http://localhost:4173/dash-player) | Watch live or saved video and see the available quality levels. |
| An MP4 link or file | [MP4 Player](http://localhost:4173/mp4-player) | Play a video from a website or your device. |
| An MKV link or file | [MKV Player](http://localhost:4173/mkv-player) | Check the picture, sound and subtitles your browser can play. |

These links work while the server is running. If a link can only be used once, pick its format **before** pressing Play. This skips the extra request that checks an unknown link.

## Features

### Watch and control the video

- **Play files from your device.** Drop one MP4 or MKV onto the player. You can drop a subtitle file with it. Local files stay on your device.
- **Change quality.** Use Auto to let the player choose, or pick a listed size. You can see what you asked for and what is on screen now.
- **Catch up with a live stream.** If the stream allows it, rewind to see what you missed and press **Go live** to return near the latest picture.
- **Choose sound and speed.** Switch audio tracks when available. Slow down to 0.5× or speed up to 2×.
- **Add captions.** Load SRT or WebVTT subtitles, including English and Hindi. Move the words earlier or later in half-second steps.
- **Choose a view.** Use fullscreen or picture-in-picture when your browser supports it.

### Find a playback problem

- **Player info** shows the picture size, time to the first frame, dropped frames and pauses caused by waiting for data.
- **The 60-second chart** shows the stream's listed bit rate, how quickly media arrived and how many seconds are ready to play.
- **Inspect tracks** checks a file's video and sound formats. It can help explain why a picture plays without sound.
- **Export JSON** lets you check a report before saving it. It leaves out the source link, local file names and subtitle text.
- **Copy test link** lets someone open a public source and press Play themselves. Check the path for secrets before you share it.

> **Try this while watching.** Look at **Buffer health**. A reading of 8 s means the player already has about eight seconds of video ahead of you. If it keeps falling toward zero, try a lower quality. A dash means the player has no reading for that item.

## Screenshots

### HLS playback and the live chart

The sample clock shows that the video is moving. The right panel lists the available sizes. The chart below the video updates as the player receives data.

![An HLS sample playing alongside its measurements, quality choices and 60-second chart](evidence/stream.png)

| DASH settings | MP4 with subtitles |
| --- | --- |
| [![DASH settings for playback speed, quality and sound](evidence/dash-settings.png)](evidence/dash-settings.png) | [![Local MP4 with English and Hindi captions and timing buttons](evidence/mp4-captions.png)](evidence/mp4-captions.png) |
| Open the gear menu to pick a speed or quality. | Open the captions menu to line up words with the sound. |

### On a phone

<p align="center">
  <a href="evidence/360.png"><img src="evidence/360.png" width="38%" alt="Phone layout with the player above the readings"></a>
  &nbsp;&nbsp;
  <a href="evidence/docs-360.png"><img src="evidence/docs-360.png" width="38%" alt="Phone layout with the sample links and quick start guide"></a>
</p>

These are narrow browser views. Tap either picture to see the full image. On a small screen, swipe across the format tabs to reach more tools.

### Help inside the app

Open **[Docs](http://localhost:4173/docs)** to try a sample, copy an example or download the guide. You can also [read the same guide offline](GUIDE.md).

![Desktop help page with chapter links and separate HLS, DASH and MP4 samples](evidence/docs-1440.png)

<details>
<summary><strong>Original design references from the project kit</strong></summary>

These three pictures show the starting design ideas. The screenshots above show the working StreamScope app.

![Original layout idea for the source bar and player](references/01-player.webp)

![Original layout idea for the chart and quality choices](references/02-telemetry.webp)

![Original layout idea for the player menu](references/03-navigation.webp)

</details>

## Keyboard shortcuts

Click the video area first. When a text box or slider has focus, it keeps its usual keys.

| Key | Action |
| --- | --- |
| **Space** or **K** | Play or pause |
| **←** or **→** | Move five seconds back or forward |
| **↑** or **↓** | Raise or lower the volume |
| **M** | Mute or turn sound back on |
| **C** | Turn captions on or off |
| **F** | Enter or leave fullscreen |
| **Esc** | Close the open menu |

## If a link will not play

1. **Try the built-in sample.** If it works, check that your link opens the media itself. A page with a video on it usually has a different address from the video.
2. **Choose a format.** For a link without a file ending, select HLS, DASH or MP4 and try again. Keep the full link, including everything after the question mark.
3. **Check access.** An expired link needs a fresh one. The media server must let the browser read the playlist and its parts. This permission is often called CORS.
4. **Check the file type.** Some devices cannot read the way a video or audio track was saved. H.264 video and AAC sound in an MP4 file are widely supported.

StreamScope cannot unlock protected video or grant access to a private server. See [Troubleshooting](GUIDE.md#troubleshooting) for error messages, server settings and examples.

## For developers

| Goal | Where to start |
| --- | --- |
| Understand a click from start to finish | [Code walkthrough and every file](info.md) |
| Put the player on a website | [Player SDK](GUIDE.md#player-sdk) · [TypeScript types](contracts/player.ts) · [React example](examples/ReactPlayer.tsx) |
| Control a player inside another page | [Iframe guide](GUIDE.md#iframe-integration) · [Working examples](http://localhost:4173/host.html) |
| Read an HLS or DASH playlist on a server | [Manifest API](GUIDE.md#manifest-api) · [OpenAPI file](contracts/openapi.yaml) · [Example request](examples/inspect.json) |
| Check what has been tested | [Results and limits](evidence/RESULTS.md) |

### Build from source

Use Node.js 24, pnpm 11, Python 3 and FFmpeg with libx264, AAC and drawtext. Run these commands in the project folder.

```sh
pnpm install --frozen-lockfile
pnpm fixtures
pnpm test
pnpm build
pnpm start
```

For local changes, run `pnpm dev`. Run `node sdk.mjs` after editing the shared player. The [file guide](info.md) shows which files to edit and which ones the build creates.

### Run the checks

The browser tests use Python Playwright and Chromium at `/usr/bin/chromium`. With the app running on port 4173, open a second terminal.

```sh
python -m pip install playwright requests pyyaml
python tests/browser.py
python tests/views.py
python tests/extra.py
python tests/defense.py
```

For live tests, run `node tests/origin.mjs` and `bash tests/live.sh` in separate terminals. Wait at least 22 seconds for the live video to build up. Then run `python tests/scenarios.py`, `python tests/guide.py` or `python tests/livebench.py`. For saved-video timing tests, run `PORT=4174 node launch.cjs` in a separate terminal and then `python tests/bench.py`. The timing tests replace their earlier logs.

For API checks, start the [optional inspection service](GUIDE.md#manifest-api) and run `python tests/api.py` with the same `STREAMSCOPE_KEY`. Keep that key on the server.

### Hosting and credits

The web server listens on all network interfaces. Use HTTPS and limit access when hosting it. Set `PORT` to change the port and `PARENT_ORIGIN` to allow one trusted embedding site. The optional API listens on loopback. See [Deployment](GUIDE.md#deployment-and-verification) for setup and safety checks.

The app uses React, TypeScript, Vite, Express, hls.js, dash.js, Mediabunny, Lucide and Inter. FFmpeg creates the samples. Library license notes ship in `dist/sdk/NOTICES.txt`. Browser tests used Linux Chromium. Test your important streams on the devices you plan to support.

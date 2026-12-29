# Inside StreamScope

[Home](README.md) · [How to use the player](GUIDE.md) · [Follow a video](#follow-a-video) · [Find a file](#file-directory) · [Change the app](#where-to-make-a-change)

**One video, five ways to open it.** The tabs help you choose a format. All five use the same code for playback, buttons, subtitles and measurements. The browser does the work of turning the video data into pictures and sound.

Use this guide in two ways. Read the first half to see how the pieces work together. If you already know a file name, use **Ctrl+F** or **Command+F** to find it in the directory. The last part includes the files made by the build, right down to each short piece of sample video.

## The project at a glance

```text
StreamScope/
├── apps/
│   ├── web/                 Pages, forms, chart, help and embedded view
│   └── api/                 Optional service that reads playlist text
├── packages/
│   ├── player/
│   │   ├── src/             Shared player logic, buttons and styles
│   │   └── dist/            Ready-to-use copy of the player
│   ├── inspect/             Link checks, subtitle reader and file checks
│   └── metrics/             Math for waiting time, buffer and download rate
├── contracts/               Exact names and data types that other apps use
├── examples/                Small examples you can learn from
├── public/
│   ├── media/               Sample files, playlists and short video pieces
│   ├── reference/           Documents offered for download
│   └── sdk/                 Player files used by the web page
├── tests/                   Scripts that make samples and check the app
├── evidence/                Screenshots and saved test results
├── references/              Design pictures that came with the project kit
└── dist/
    ├── assets/              Built pages, styles and fonts
    ├── media/               Samples served by the downloaded app
    ├── reference/           Downloads served by the Docs page
    └── sdk/                 Player code served by the downloaded app
```

### Six words that make the code easier to read

| Word | What it means here |
| --- | --- |
| Session | One attempt to open a source. A new source starts a new session. |
| Manifest | A small text file that tells the player where to find the video, sound and quality choices. An HLS playlist and a DASH MPD are both manifests. |
| Segment | One short piece of a stream. The sample video uses two-second video pieces. |
| Codec | The way a picture or sound was packed into a file. Your device needs a way to unpack it. |
| SDK | The reusable player code. A website can use it without bringing along the whole StreamScope page. |
| Event | A short message from the player. For example, `playing` is a state and a `state` event tells the page when that state changes. |

## Follow a video

Here is a real path through the included HLS sample. Start the app, open **HLS Player** and click **Try HLS sample**. Keep [the web page code](apps/web/main.tsx) and [the player code](packages/player/src/player.ts) open beside this guide. Search for the names in bold.

```text
Click Play
    ↓
Tester.load → yugValidate → player.load
    ↓
yugSession → begin → yugDetect
    ├── HLS       → native HLS or hls.js
    ├── DASH      → dash.js
    └── MP4 / MKV → browser file playback
    ↓
One HTML video element → picture and sound
    ├── media events → buttons, time and state
    └── stats → Player info → chart → optional JSON report
```

### 1. The web page opens

When you run `node launch.cjs`, Node starts the built version of [server.mjs](server.mjs). The server reads files from `dist`. The same starting page serves routes such as `/hls-player` and `/video-player`. This is why you can refresh an open player page.

The source [index.html](index.html) gives React a place called `root`. [main.tsx](apps/web/main.tsx) looks at the address and chooses the view. The root address opens the universal tool. The `tools` list supplies the names, icons, format choices and sample endings. The guide loads separately when you visit `/docs`. The compact `/embed` view takes a different path and leaves out the normal page header.

**Tester** is the part of the page that owns the test. **reset** creates a shared player inside an empty box and subscribes to its events. React updates the readings around that box. The player controls its own video element, so a chart update does not reload the video.

### 2. The player checks your input

**demo** builds a sample address from the current site and the selected file ending. For HLS, that gives `/media/demo.m3u8` on this site. Pasting your own address updates a draft. The currently playing source stays separate, so you can type the next link without stopping the current video.

**load** runs **yugValidate** in [packages/inspect/index.ts](packages/inspect/index.ts). A remote address must use HTTPS, with a local development exception for matching loopback hosts. Links with a built-in user name or password fail. For files, the player accepts an MP4 or MKV. An invalid draft leaves a working video alone. The form also skips a repeat click on the same pending load.

The SDK checks the input again because other websites can call it directly. After a valid request, it stops the previous session and creates a new one. The web form asks for playback right away. An SDK call without `{ play: true }` prepares the source and waits for Play.

### 3. The session chooses a format

**createPlayer** holds options and event listeners for one player box. **yugSession** holds details for one source, including a fresh ID, start time, video element, counters and a way to cancel work. Its second argument, called `auto` in this function, means “start playing when ready.” The separate format value `'auto'` means “work out the file type.”

**begin** connects the video events, starts the 15-second opening timer and calls **yugDetect**. The order matters.

1. A chosen format wins. An HLS tab can play a playlist served at an address with no file ending.
2. Otherwise the code checks the file name or URL path. `MOVIE.M3U8?ticket=abc` matches HLS. The query still travels with the request. Only the path is used to decide the type.
3. For an unknown path the browser asks for bytes 0 through 16,383. It gives that check two seconds. A useful media type in the response can settle the question. For a partial response the code can also check for `#EXTM3U`, an MPD opening tag, an MP4 file marker or a Matroska marker.
4. If the check cannot tell, the app asks you to choose a format. **yugRetry** uses the current URL and chosen format for a link, or the original file for a local retry.

A one-use URL might expire after the first request. Set its format before you start to skip that extra check.

### 4. The browser gets the pictures

#### HLS example

On an Apple browser that says it can play HLS, the player can give the address directly to the browser. Otherwise it loads hls.js when supported, with native HLS as a fallback. The JavaScript library loads on demand.

In the sample, `demo.m3u8` lists three video sizes and one audio playlist. Suppose the player picks 360p. It reads `media_0.m3u8`, then `init-stream0.m4s` for setup information and `chunk-stream0-00001.m4s` for the first two seconds of video. The audio comes through `media_3.m3u8`. The browser lines up the picture and sound using their times.

**refresh** turns quality choices into short IDs such as `v0`. The library's `LEVEL_LOADED` event tells the player if this is live video. `FRAG_LOADED` helps count completed downloads. `FRAG_CHANGED` tells it which piece is on screen. This difference explains why a quality change can take time to show.

#### DASH example

The DASH path checks for Media Source Extensions, a browser feature that lets a player feed short pieces into one video element. It loads dash.js and reads `demo.mpd`. This sample points to the same audio and video pieces as the HLS sample. The directions for finding them are written differently.

A DASH video can have sections called **periods**. **refreshDash** builds a fresh list for the current period. The first choice might be `p1v0`, then `p2v0` after the next period starts. The code keeps a separate list of the IDs dash.js expects. Selecting a row turns off automatic video switching and asks dash.js for that choice. Returning to Auto turns it on again. `QUALITY_CHANGE_RENDERED` confirms the change on screen.

For live DASH the app aims three pieces behind the latest video. This gives the browser some room to load data. The app disables outside clock checks, so a wrong device clock can affect live playback.

#### MP4 and MKV example

**native** assigns the source to the browser's video element. A local file gets a temporary address made with `URL.createObjectURL`. The browser can read the file from the device. No video upload is needed.

**inspect** starts a separate browser task, called a worker, for a local file or when you request remote track inspection. [metadata.ts](packages/inspect/metadata.ts) uses Mediabunny to read selected parts of the file. It spends at most 4 MiB on these checks. For remote reads, the server must return the requested byte range and a matching length. If this fails, the worker reports incomplete details and playback can continue.

A known file type does not guarantee sound. The worker can find an audio track and ask the browser whether it can decode it. A missing audio track, a track that may be unsupported and an unknown result are three different answers.

### 5. Playback starts and the controls follow

When the browser has the basic video details, `loadedmetadata` changes the state to `ready`. The player sends a ready event. If playback was requested, **play** asks the browser to start. The `playing` event updates the controls. **presented** records the first picture separately. If a browser blocks automatic playback, the player reports `GESTURE_REQUIRED` and waits for a click.

| State | What it means |
| --- | --- |
| Idle | The box is ready for input. There is no active source yet. |
| Loading | The player is opening the source. |
| Ready | The video details are available. |
| Playing | Playback has started or resumed. |
| Buffering | The browser is waiting for enough data to keep going. |
| Seeking | The player is moving to a different time. |
| Paused or ended | The user stopped playback temporarily, or the video reached its end. |
| Error | The current attempt failed. The app can keep the last measurements for a report. |
| Destroyed | That player instance has been released. Create a new one to use the box again. |

**yugControls** in [controls.ts](packages/player/src/controls.ts) creates the buttons and sliders. **toggle** decides whether to play, pause, request a source or retry. **open** builds the menu for settings or captions. **update** reads the real video time, volume, available range and live position. **wake** makes controls visible again. The green shape in the empty player is decoration.

**seek** compares the requested time with the ranges the browser can reach. If a time falls in a gap, it picks the nearest safe point. **goLive** uses the streaming engine's suggested position when possible. Otherwise it aims one second inside the last available range.

### 6. Subtitles get their own clock

**files** separates one video from an optional subtitle. **addSubtitles** checks the size and file ending. It reads UTF-8 text, then **phxCues** splits it into timed lines called cues. It handles comma and dot time marks, keeps line breaks, and escapes text that could look like markup. A file with no usable cues fails before the old selection is replaced.

The player stores the original times. **sync** makes browser cues from those times plus the chosen offset. If a subtitle originally starts at 12 seconds, a +0.5 s adjustment shows it at 12.5 seconds. Reset brings it back to 12. The limits are 2 MiB per file and 10,000 valid cues.

### 7. Measurements become a chart

The tester opts into statistics. Once a second while the page is visible, **stats** makes a read-only snapshot. The page keeps the most recent 60 samples. **Chart** uses the time of each one to place points on the graph. A missing reading leaves a gap. The player also sends events when state, quality or available tracks change.

| Reading | How the code gets it | Example |
| --- | --- | --- |
| Buffer health | **yugBuffer** finds the loaded range that includes the current time. | If seconds 0–5 and 12–20 are ready and you are at 4, only 1 second is ready ahead. The gap matters. |
| Received rate | **PhxRate** totals completed media bytes over the last 10 seconds, multiplies by eight and divides by the observed seconds. | 2,500,000 bytes in 10 seconds gives 2,000,000 bits per second, or 2 Mbps. |
| Waiting time | **YugStalls** counts one continuous wait once it lasts at least 250 ms. The player closes a wait on resume, pause, seek or a change in page visibility. | 180 ms does not count. A later 600 ms wait adds one stall and 600 ms. |
| Playing bit rate | The active quality ID points to the rate listed in the playlist. | You can request 720p while the browser is still showing loaded 360p video. |
| First frame | The player measures from the play request to the first frame callback. It uses the playing event as an estimate when necessary. | A value of 450 ms means just under half a second. |
| Live edge distance | The last time you can seek to minus your current time, with a minimum of zero. | An end time of 90 s and playback at 84 s gives a gap of 6 s. This cannot tell you when the camera recorded it. |

The SDK uses seconds for video time, milliseconds for startup and waits, and bits per second for rates. `null` means the player has no measurement. The screen shows a dash in that case.

### 8. Saving, sharing and stopping

**exportReport** builds a local JSON preview from the latest snapshot, rolling samples, browser features, quality rows and up to 200 recent events. The code selects fields to include and limits codec text. It leaves out source addresses, file names and subtitle words. The Download button creates a temporary file address and releases it after use.

**share** works differently. It puts a public video URL in the link after `#v=1&src=`. The app blocks many risky inputs, asks for confirmation and writes the link to the clipboard. Anyone with the link can read the address. A secret hidden in an ordinary-looking path can still be missed. The receiver sees a filled form and must press Play.

**stop** cancels pending work, clears timers, stops the metadata worker and streaming engine, removes the video and releases its temporary address. A replaced load can finish with `CANCELLED`. The cancellation signal keeps old events from changing the new video. **fail** saves the last snapshot before stopping. **destroy** also removes the controls and clears the player's event listeners. Switching tabs resets the player but keeps the typed draft in memory.

## How the other parts connect

### Reusing the player

[public/host.html](public/host.html) and [public/host.js](public/host.js) show two independent players and a third one in an iframe. A website creates a player by giving **createPlayer** an empty element. Each instance owns its own session. Other code can subscribe with **on**, read **getStats** or request a change such as **setQuality**. The function returned by **on** removes that listener.

The [React example](examples/ReactPlayer.tsx) creates the player after the page element exists. Its cleanup function unsubscribes and destroys the player when the component goes away or the URL changes. The public types in [contracts/player.ts](contracts/player.ts) describe accepted inputs and returned data. The working code lives in [player.ts](packages/player/src/player.ts).

### Embedding a player in another page

An iframe is a page inside another page. The host loads `/embed` with its own origin, meaning protocol, host and port. The server supplies its allowed origin through `/parent.json`. This address is a generated response. There is no physical JSON file to edit.

1. The frame checks the configured origin against the parent named in its address. The server also sends a browser rule for who may frame the page.
2. The frame announces `embed-ready`. The host checks which window sent the message and where it came from.
3. The host sends a version 1 command with an ID, such as `load`. The frame checks the sender, command and fields before calling the SDK.
4. The reply repeats the ID so the host can match it to the request. Playback events can arrive separately.

For a working message example, see [Iframe integration](GUIDE.md#iframe-integration). Never put the server's inspection key in a frame or browser script.

### Reading a playlist on a server

The optional API answers a smaller question. **What does this text say about the stream?** You can turn it off and still play videos in the browser.

- [index.mjs](apps/api/index.mjs) accepts `POST /v1/inspect`. It creates a request ID, limits requests, checks the bearer key and accepts a JSON body up to 1 MiB. The body contains manifest text and an optional format.
- [worker.mjs](apps/api/worker.mjs) runs the text check in a separate Node worker. The server stops a check that runs past one second. The browser metadata worker is separate and reads file tracks.
- [parser.mjs](apps/api/parser.mjs) reads HLS a line at a time. A variant line describes a quality choice and the following address completes that row. A media playlist can say how long segments should be and whether the program has ended. A master playlist alone cannot confirm what its child playlists contain.
- For DASH the parser reads XML tags in order. It carries video details from a group to each quality unless the quality supplies its own value. It generates short IDs and checks for protection tags. It rejects document types and external inclusion tags. It never follows a segment address.
- The response contains the format, type, known qualities and warnings. A good response means the text was readable. It does not prove that the media can be downloaded or played.

The parser limits the number of lines or elements to 50,000, XML depth to 64 and video rows to 512. Each server process has its own request counters. Keep the service behind HTTPS, protect the key and block outgoing network access at deployment. The [OpenAPI file](contracts/openapi.yaml) gives exact response fields and error codes.

## Where to make a change

| I want to change… | Start here | How to check it |
| --- | --- | --- |
| Tool names, URL field, retry or sharing | `apps/web/main.tsx` | Open the universal tool, paste a link and switch tabs. |
| Layout and phone spacing | `apps/web/web.css` | Run `python tests/views.py` and compare the two layouts. |
| Buttons, shortcuts or captions menu | `packages/player/src/controls.ts` and `style.css` | Rebuild the SDK, then test the embedded and normal player. |
| How video opens or quality changes | `packages/player/src/player.ts` | Test an MP4, an HLS master and a DASH stream. |
| File endings or subtitle time marks | `packages/inspect/index.ts` | Add a case to `tests/unit.mjs` and run `pnpm test`. |
| Buffer, rate or stall math | `packages/metrics/index.ts` | Check a known example from the table above. |
| The help text | `GUIDE.md` | Rebuild, open `/docs` and compare the download. |
| Allowed parent site | `PARENT_ORIGIN` in the process environment | Restart the server. Verify the host and frame use the same approved origin. |
| Playlist rules | `apps/api/parser.mjs` | Run unit tests and the API example tests. |

### How the build makes a download

1. `pnpm fixtures` runs [tests/media.sh](tests/media.sh) to make local sample media. A fresh source checkout needs this step. The ready-to-run ZIP includes the results.
2. `pnpm build` first runs [sdk.mjs](sdk.mjs). It bundles the shared player and file worker, splits the streaming engines into separate files, and copies the stylesheet, type declarations, license notes and downloadable references.
3. TypeScript checks the source. Vite builds the web page and gives its files short tags in their names. The browser can then tell a new build from an older cached one.
4. [copy.mjs](copy.mjs) copies public files into `dist` and bundles the Node server into `launch.cjs`. The constantly changing live test folder is skipped.
5. Run `node launch.cjs` from the extracted folder. Open [the tester](http://localhost:4173) and [the examples](http://localhost:4173/host.html). If the app still shows an old edit, check whether you rebuilt the right files and started the server in the right folder.

**Edit the source.** A change made only to `dist`, `public/sdk` or `public/reference` can disappear on the next build. During development, `pnpm dev` builds the SDK once before starting Vite. Run `node sdk.mjs` again after changing SDK code, then reload the page.

## File directory

This list covers all **318 files** in this ZIP, including this guide. Each path starts at the main StreamScope folder. Linked names open source files, documents or pictures. Built files are shown as plain paths so this page also works in a source checkout before a build.

[Root](#root-files) · [Pages](#web-pages) · [Playback](#player-and-measurements) · [API](#inspection-service) · [Examples](#interfaces-and-examples) · [Tests](#test-scripts) · [Results](#saved-results) · [Build output](#built-pages) · [Samples](#sample-media)

The list describes this release. A later build can change the tags in file names. Your local `node_modules` folder contains libraries installed by pnpm. Git keeps its own history in `.git`. Both stay outside the ZIP, as do temporary files from the live test server.

### Root files

| File | What it does |
| --- | --- |
| [`README.md`](README.md) | Front page with the quick start, features, screenshots and test commands. |
| [`info.md`](info.md) | This walkthrough and full list of files. Start here when you want to change the project. |
| [`GUIDE.md`](GUIDE.md) | User and developer help. Also supplies the text for the Docs page and the downloadable guide. |
| [`START_HERE.md`](START_HERE.md) | Original project kit instructions. They explain the starting brief and what the kit included. |
| [`StreamScope_PRD.md`](StreamScope_PRD.md) | Original product plan, design goals and test cases. See the results file for what has been checked. |
| [`index.html`](index.html) | Starting HTML for the web app. Sets the page size rules, icon, privacy setting and the element where React starts. |
| [`package.json`](package.json) | Lists the tools and libraries and gives short commands such as pnpm build and pnpm test. |
| [`pnpm-lock.yaml`](pnpm-lock.yaml) | Records the chosen library versions so another install can use the same ones. |
| [`pnpm-workspace.yaml`](pnpm-workspace.yaml) | Tells pnpm where to find packages and allows the esbuild setup step. |
| [`tsconfig.json`](tsconfig.json) | Sets TypeScript checks, browser types and the link from the SDK name to its public types. |
| [`vite.config.js`](vite.config.js) | Keeps the built SDK separate from the page and lets copy.mjs handle public files. |
| [`sdk.mjs`](sdk.mjs) | Uses esbuild to package the player, worker and engines. Copies types, CSS, license notes and help downloads. |
| [`copy.mjs`](copy.mjs) | Copies public assets to dist, skips temporary live samples and builds the launcher from server.mjs. |
| [`server.mjs`](server.mjs) | Serves the app and files. Sets browser safety rules, allowed frame parent, sample access and page routes. |
| `launch.cjs` | Ready-to-run server with its required Node libraries packed inside. Run it from the folder containing dist. |
| [`.gitignore`](.gitignore) | Tells Git to skip installed libraries, secrets and files the build can make again. |
| [`.prettierrc`](.prettierrc) | Sets the code formatter to use single quotes, no trailing statement separators and a line width of 100. |
| [`.prettierignore`](.prettierignore) | Lists output, media and supplied material the formatter should leave alone. |

### Web pages

| File | What it does |
| --- | --- |
| [`apps/web/main.tsx`](apps/web/main.tsx) | Chooses the page and tool. Handles the source field, sample buttons, files, player events, readings, chart, sharing and report downloads. |
| [`apps/web/web.css`](apps/web/web.css) | Gives the site its dark theme, tab bar, form, chart, two-column layout and small-screen rules. |
| [`apps/web/docs.tsx`](apps/web/docs.tsx) | Reads GUIDE.md, makes chapter links and sample buttons, and adds copy buttons to code examples. |
| [`apps/web/docs.css`](apps/web/docs.css) | Sets the guide layout, side menu, sample cards, code blocks and phone view. |
| [`apps/web/embed.ts`](apps/web/embed.ts) | Builds the compact player inside an iframe. Checks the sender and passes approved commands to the SDK. |
| [`apps/web/vite-env.d.ts`](apps/web/vite-env.d.ts) | Gives TypeScript the Vite definitions needed to import a Markdown file as text. |

### Player and measurements

| File | What it does |
| --- | --- |
| [`packages/player/package.json`](packages/player/package.json) | Defines the local @streamscope/player package and its import paths for code, types and CSS. |
| [`packages/player/src/player.ts`](packages/player/src/player.ts) | Owns each player and session. Connects the browser and streaming libraries to the shared commands and events. |
| [`packages/player/src/controls.ts`](packages/player/src/controls.ts) | Builds and updates the control bar, menus, keyboard shortcuts, touch actions and messages. |
| [`packages/player/src/style.css`](packages/player/src/style.css) | Positions the video, play button, timeline, menus and captions. Also styles the empty screen. |
| [`packages/inspect/index.ts`](packages/inspect/index.ts) | Checks links and files, decides their format and reads subtitle text into timed lines. |
| [`packages/inspect/metadata.ts`](packages/inspect/metadata.ts) | Runs off the main page thread. Reads limited file ranges and asks which tracks and codecs are available. |
| [`packages/metrics/index.ts`](packages/metrics/index.ts) | Calculates continuous buffer time, recent media rate and time spent waiting. These calculations can be tested without opening a video. |

### Inspection service

| File | What it does |
| --- | --- |
| [`apps/api/index.mjs`](apps/api/index.mjs) | Starts the optional HTTP service. Checks access and size, enforces request limits and sends back a safe result or error. |
| [`apps/api/worker.mjs`](apps/api/worker.mjs) | Receives a single request body, runs the parser and returns the result or a short error code to the server. |
| [`apps/api/parser.mjs`](apps/api/parser.mjs) | Reads playlist lines or XML tags. Extracts video sizes, rates and protection hints, then makes safe row IDs. |

### Interfaces and examples

| File | What it does |
| --- | --- |
| [`contracts/player.ts`](contracts/player.ts) | The TypeScript agreement for player options, inputs, states, methods, problems, readings and events. |
| [`contracts/openapi.yaml`](contracts/openapi.yaml) | The HTTP agreement for the manifest service, including example bodies, responses and status codes. |
| [`examples/ReactPlayer.tsx`](examples/ReactPlayer.tsx) | Shows how a React screen creates a player, handles errors and releases it when the screen or source changes. |
| [`examples/use-player.ts`](examples/use-player.ts) | Connects a URL input and Start button to the SDK. Returns a cleanup function for the host page. |
| [`examples/inspect.json`](examples/inspect.json) | Short HLS text wrapped in JSON for the API example in the guide. |
| [`public/host.html`](public/host.html) | The example website's layout. Holds two separate players, a button and one embedded page. |
| [`public/host.js`](public/host.js) | Creates the two players, starts samples, checks frame messages, sends a load command and cleans up on exit. |
| [`public/mark.svg`](public/mark.svg) | The green StreamScope logo used in the header and browser tab. |

### Test scripts

| File | What it does |
| --- | --- |
| [`tests/media.sh`](tests/media.sh) | Makes the test pattern, tone, files, captions and playlists. It also makes broken examples for error checks. |
| [`tests/live.sh`](tests/live.sh) | Repeats the MP4 through FFmpeg in real time to make moving HLS and DASH playlists under public/media/live. |
| [`tests/origin.mjs`](tests/origin.mjs) | Serves the samples on a second local port, 4175, with cross-origin access so tests can mimic a separate video site. |
| [`tests/unit.mjs`](tests/unit.mjs) | Checks the math, subtitle reader and manifest parser with known inputs and expected answers. |
| [`tests/api.py`](tests/api.py) | Sends the OpenAPI examples and bad requests to the service and checks response fields and limits. |
| [`tests/browser.py`](tests/browser.py) | Opens each tool, plays samples, changes quality, checks local files and captions, tests reports and replaces sources quickly. |
| [`tests/guide.py`](tests/guide.py) | Checks the guide, downloads and example snippets. Plays saved and live video from the second local server. |
| [`tests/scenarios.py`](tests/scenarios.py) | Checks signed URLs, unknown formats, manual recovery, missing files and moving live windows. |
| [`tests/extra.py`](tests/extra.py) | Tries two choices with the same height, switches DASH periods, seeks MP4 and simulates a browser blocking playback. |
| [`tests/defense.py`](tests/defense.py) | Checks which parent and frame can send commands. Includes a wrong origin, a sibling window and an unknown command. |
| [`tests/views.py`](tests/views.py) | Checks page widths at six sizes and saves the large and small player screenshots. |
| [`tests/probe.py`](tests/probe.py) | Opens one SDK player and prints the readings after trying MP4, HLS, DASH and MKV in turn. |
| [`tests/timing.py`](tests/timing.py) | Prints the requests made while opening the local live DASH sample. Useful for finding extra time checks or slow requests. |
| [`tests/bench.py`](tests/bench.py) | Times saved MP4, HLS and DASH starts over a simulated connection. Writes one row per attempt to trials.jsonl. |
| [`tests/livebench.py`](tests/livebench.py) | Repeats the startup checks with moving HLS and DASH playlists. Writes to live-trials.jsonl. |

### Saved results

| File | What it does |
| --- | --- |
| [`evidence/RESULTS.md`](evidence/RESULTS.md) | Explains the test setup, what passed, timing numbers and remaining gaps. |
| [`evidence/1440.png`](evidence/1440.png) | Desktop view before a video starts. Shows the link field, player, readings and empty chart. |
| [`evidence/360.png`](evidence/360.png) | The same starting screen at a phone-sized width. |
| [`evidence/stream.png`](evidence/stream.png) | An HLS sample in progress with the chart and available quality levels. |
| [`evidence/dash-settings.png`](evidence/dash-settings.png) | A DASH sample with the settings menu open for speed, quality and sound. |
| [`evidence/mp4-captions.png`](evidence/mp4-captions.png) | A local MP4 with the sample SRT captions and time controls visible. |
| [`evidence/docs-1440.png`](evidence/docs-1440.png) | The guide at desktop width with its side menu. |
| [`evidence/docs-360.png`](evidence/docs-360.png) | The guide at phone width with sample links stacked vertically. |
| [`evidence/api.txt`](evidence/api.txt) | Results of sending HLS, DASH and invalid requests to the inspection service. |
| [`evidence/browser.txt`](evidence/browser.txt) | Recorded playback readings and results for files, subtitles, report privacy and cleanup. |
| [`evidence/build.txt`](evidence/build.txt) | Build log with the generated asset names and sizes. |
| [`evidence/defense.txt`](evidence/defense.txt) | Result of checking trusted and untrusted frame commands. |
| [`evidence/extra.txt`](evidence/extra.txt) | Quality IDs and player results from the extra playback cases. |
| [`evidence/guide.txt`](evidence/guide.txt) | Results for guide downloads, sample links, cross-origin playback and copied integration code. |
| [`evidence/layout.txt`](evidence/layout.txt) | Each tested screen width next to the actual width the page took up. |
| [`evidence/scenarios.txt`](evidence/scenarios.txt) | Results for signed links, blocked detection, missing files and live playback. |
| [`evidence/unit.txt`](evidence/unit.txt) | Short result from the math and parser tests. |
| [`evidence/bench.txt`](evidence/bench.txt) | Summary of saved-video startup times for first and repeat visits. |
| [`evidence/trials.jsonl`](evidence/trials.jsonl) | Individual saved-video startup measurements. Each line is a separate JSON record. |
| [`evidence/live.txt`](evidence/live.txt) | Initial live startup summary for HLS and DASH. |
| [`evidence/live-trials.jsonl`](evidence/live-trials.jsonl) | Individual measurements behind the initial live summary. |
| [`evidence/dash-retest.txt`](evidence/dash-retest.txt) | Summary after the outside clock check was switched off. |
| [`evidence/dash-retest.jsonl`](evidence/dash-retest.jsonl) | One timing record per attempt in that intermediate DASH check. |
| [`evidence/dash-delay.txt`](evidence/dash-delay.txt) | Summary after changing the live DASH target to three pieces behind the edge. |
| [`evidence/dash-delay.jsonl`](evidence/dash-delay.jsonl) | Individual attempts behind the final live DASH timing summary. |

### Original design pictures

| File | What it does |
| --- | --- |
| [`references/01-player.webp`](references/01-player.webp) | The starting idea for the link field, player and information panel. |
| [`references/02-telemetry.webp`](references/02-telemetry.webp) | The starting idea for the chart and quality list. |
| [`references/03-navigation.webp`](references/03-navigation.webp) | The starting idea for a short menu of players. |

### Built pages

The launcher serves these files. A name such as `index-B0fTyYTl.js` includes a short tag that changes when the built content changes.

| File | What it does |
| --- | --- |
| `dist/assets/docs-DJ03nLjh.js` | Docs page code for the browser. Loads when someone opens the guide. |
| `dist/assets/docs-us1Lw2r3.css` | Docs page styles for the browser. |
| `dist/assets/index-B0fTyYTl.js` | Main app code for the browser. Starts React and chooses the right page. |
| `dist/assets/index-DCDByaBQ.css` | Main app styles for the browser. |
| `dist/assets/inter-cyrillic-ext-wght-normal-BG0jYTdU.woff2` | Local Inter font for the Cyrillic extended character set. The browser can load this part when needed. |
| `dist/assets/inter-cyrillic-wght-normal-D0yUc97B.woff2` | Local Inter font for the Cyrillic character set. The browser can load this part when needed. |
| `dist/assets/inter-extra-wght-normal-DV7v7bcN.woff2` | Local Inter font for the Extra character set. The browser can load this part when needed. |
| `dist/assets/inter-greek-ext-wght-normal-C3crNfvN.woff2` | Local Inter font for the Greek extended character set. The browser can load this part when needed. |
| `dist/assets/inter-greek-wght-normal-BtSaepdR.woff2` | Local Inter font for the Greek character set. The browser can load this part when needed. |
| `dist/assets/inter-latin-ext-wght-normal-DZcvxkTI.woff2` | Local Inter font for the Latin extended character set. The browser can load this part when needed. |
| `dist/assets/inter-latin-wght-normal-CYcOjjCb.woff2` | Local Inter font for the Latin character set. The browser can load this part when needed. |
| `dist/assets/inter-vietnamese-wght-normal-BnELliOh.woff2` | Local Inter font for the Vietnamese character set. The browser can load this part when needed. |
| `dist/host.html` | Page served at /host.html for the integration demo. |
| `dist/host.js` | Browser code that runs the integration demo. |
| `dist/index.html` | Built starting page with links to the current JavaScript and styles. |
| `dist/mark.svg` | Logo and tab icon served by the launcher. |

### Player builds and help downloads

The player package lives in `packages/player/dist`. The development site uses `public/sdk`. The launcher serves `dist/sdk`. All three need the engine files alongside the main player. The reference folders are copies of the download links on the Docs page.

| File | What it does |
| --- | --- |
| `dist/reference/GUIDE.md` | Downloadable copy of the full user and developer guide. |
| `dist/reference/ReactPlayer.tsx` | React example offered on the Docs page. |
| `dist/reference/inspect.json` | Example HLS request ready to send to the API. |
| `dist/reference/openapi.yaml` | Downloadable HTTP API specification. |
| `dist/sdk/NOTICES.txt` | Library credits and license terms. |
| `dist/sdk/dash.all.min-3OWAVMA7.js` | DASH engine loaded when a DASH link is opened. |
| `dist/sdk/hls-WI2K45XM.js` | HLS engine loaded for JavaScript HLS playback. |
| `dist/sdk/metadata.js` | Built browser worker for checking file tracks. |
| `dist/sdk/player.d.ts` | Player type declarations for TypeScript editors and builds. |
| `dist/sdk/player.js` | Main SDK module with createPlayer, playback logic and controls. |
| `dist/sdk/style.css` | Styles for the shared player and its controls. |
| `packages/player/dist/NOTICES.txt` | Library credits and license terms. |
| `packages/player/dist/dash.all.min-3OWAVMA7.js` | DASH engine loaded when a DASH link is opened. |
| `packages/player/dist/hls-WI2K45XM.js` | HLS engine loaded for JavaScript HLS playback. |
| `packages/player/dist/metadata.js` | Built browser worker for checking file tracks. |
| `packages/player/dist/player.d.ts` | Player type declarations for TypeScript editors and builds. |
| `packages/player/dist/player.js` | Main SDK module with createPlayer, playback logic and controls. |
| `packages/player/dist/style.css` | Styles for the shared player and its controls. |
| `public/reference/GUIDE.md` | Downloadable copy of the full user and developer guide. |
| `public/reference/ReactPlayer.tsx` | React example offered on the Docs page. |
| `public/reference/inspect.json` | Example HLS request ready to send to the API. |
| `public/reference/openapi.yaml` | Downloadable HTTP API specification. |
| `public/sdk/NOTICES.txt` | Library credits and license terms. |
| `public/sdk/dash.all.min-3OWAVMA7.js` | DASH engine loaded when a DASH link is opened. |
| `public/sdk/hls-WI2K45XM.js` | HLS engine loaded for JavaScript HLS playback. |
| `public/sdk/metadata.js` | Built browser worker for checking file tracks. |
| `public/sdk/player.d.ts` | Player type declarations for TypeScript editors and builds. |
| `public/sdk/player.js` | Main SDK module with createPlayer, playback logic and controls. |
| `public/sdk/style.css` | Styles for the shared player and its controls. |

### Sample media

For each sample, the `public` path is the development copy and the `dist` path is the copy the launcher serves. The two lists also include files that are meant to fail so error messages can be checked.

| File | What it does |
| --- | --- |
| `public/media/demo.mp4` | 36-second video with color bars, a clock and a tone. Also the input for the other sample formats. |
| `dist/media/demo.mp4` | 36-second video with color bars, a clock and a tone. Also the input for the other sample formats. |
| `public/media/demo.mkv` | The sample picture and sound inside an MKV file. |
| `dist/media/demo.mkv` | The sample picture and sound inside an MKV file. |
| `public/media/ac3.mkv` | MKV with AC-3 audio to check a codec that some devices cannot play. |
| `dist/media/ac3.mkv` | MKV with AC-3 audio to check a codec that some devices cannot play. |
| `public/media/silent.mp4` | MP4 without a sound track to check the no-audio message. |
| `dist/media/silent.mp4` | MP4 without a sound track to check the no-audio message. |
| `public/media/demo.srt` | Timed English and Hindi text in SRT format. |
| `dist/media/demo.srt` | Timed English and Hindi text in SRT format. |
| `public/media/demo.vtt` | The same sample words in WebVTT format. |
| `dist/media/demo.vtt` | The same sample words in WebVTT format. |
| `public/media/demo.m3u8` | Top HLS playlist that points to three video choices and one audio playlist. |
| `dist/media/demo.m3u8` | Top HLS playlist that points to three video choices and one audio playlist. |
| `public/media/demo.mpd` | DASH description for the same saved video and audio pieces. |
| `dist/media/demo.mpd` | DASH description for the same saved video and audio pieces. |
| `public/media/duplicate.m3u8` | HLS test with two 720p choices that have different listed bit rates. |
| `dist/media/duplicate.m3u8` | HLS test with two 720p choices that have different listed bit rates. |
| `public/media/second.m3u8` | A copy of the 720p list used as the second choice in the duplicate-height test. |
| `dist/media/second.m3u8` | A copy of the 720p list used as the second choice in the duplicate-height test. |
| `public/media/periods.mpd` | DASH test that repeats the video in a second period, so the player has to refresh its quality IDs. |
| `dist/media/periods.mpd` | DASH test that repeats the video in a second period, so the player has to refresh its quality IDs. |
| `public/media/malformed.mpd` | Unfinished XML for testing a broken DASH manifest. |
| `dist/media/malformed.mpd` | Unfinished XML for testing a broken DASH manifest. |
| `public/media/truncated.mp4` | Only the first 1,200 bytes of an MP4, used to try an incomplete video. |
| `dist/media/truncated.mp4` | Only the first 1,200 bytes of an MP4, used to try an incomplete video. |
| `public/media/media_0.m3u8` | HLS list of the short pieces for 360p video. |
| `dist/media/media_0.m3u8` | HLS list of the short pieces for 360p video. |
| `public/media/init-stream0.m4s` | Setup data the browser reads before decoding 360p video. |
| `dist/media/init-stream0.m4s` | Setup data the browser reads before decoding 360p video. |
| `public/media/media_1.m3u8` | HLS list of the short pieces for 540p video. |
| `dist/media/media_1.m3u8` | HLS list of the short pieces for 540p video. |
| `public/media/init-stream1.m4s` | Setup data the browser reads before decoding 540p video. |
| `dist/media/init-stream1.m4s` | Setup data the browser reads before decoding 540p video. |
| `public/media/media_2.m3u8` | HLS list of the short pieces for 720p video. |
| `dist/media/media_2.m3u8` | HLS list of the short pieces for 720p video. |
| `public/media/init-stream2.m4s` | Setup data the browser reads before decoding 720p video. |
| `dist/media/init-stream2.m4s` | Setup data the browser reads before decoding 720p video. |
| `public/media/media_3.m3u8` | HLS list of the short pieces for AAC audio. |
| `dist/media/media_3.m3u8` | HLS list of the short pieces for AAC audio. |
| `public/media/init-stream3.m4s` | Setup data the browser reads before decoding AAC audio. |
| `dist/media/init-stream3.m4s` | Setup data the browser reads before decoding AAC audio. |

### Every audio and video piece

The number after `stream` identifies the track. The five-digit number at the end is its place in playback order. Each row names both physical copies. Times are rounded from the sample playlists. Sound has a short final piece because audio and video use different time steps.

#### Track 0 · 360p video

| Development file | File served by the launcher | Playback time |
| --- | --- | --- |
| `public/media/chunk-stream0-00001.m4s` | `dist/media/chunk-stream0-00001.m4s` | 0.00–2.00 s |
| `public/media/chunk-stream0-00002.m4s` | `dist/media/chunk-stream0-00002.m4s` | 2.00–4.00 s |
| `public/media/chunk-stream0-00003.m4s` | `dist/media/chunk-stream0-00003.m4s` | 4.00–6.00 s |
| `public/media/chunk-stream0-00004.m4s` | `dist/media/chunk-stream0-00004.m4s` | 6.00–8.00 s |
| `public/media/chunk-stream0-00005.m4s` | `dist/media/chunk-stream0-00005.m4s` | 8.00–10.00 s |
| `public/media/chunk-stream0-00006.m4s` | `dist/media/chunk-stream0-00006.m4s` | 10.00–12.00 s |
| `public/media/chunk-stream0-00007.m4s` | `dist/media/chunk-stream0-00007.m4s` | 12.00–14.00 s |
| `public/media/chunk-stream0-00008.m4s` | `dist/media/chunk-stream0-00008.m4s` | 14.00–16.00 s |
| `public/media/chunk-stream0-00009.m4s` | `dist/media/chunk-stream0-00009.m4s` | 16.00–18.00 s |
| `public/media/chunk-stream0-00010.m4s` | `dist/media/chunk-stream0-00010.m4s` | 18.00–20.00 s |
| `public/media/chunk-stream0-00011.m4s` | `dist/media/chunk-stream0-00011.m4s` | 20.00–22.00 s |
| `public/media/chunk-stream0-00012.m4s` | `dist/media/chunk-stream0-00012.m4s` | 22.00–24.00 s |
| `public/media/chunk-stream0-00013.m4s` | `dist/media/chunk-stream0-00013.m4s` | 24.00–26.00 s |
| `public/media/chunk-stream0-00014.m4s` | `dist/media/chunk-stream0-00014.m4s` | 26.00–28.00 s |
| `public/media/chunk-stream0-00015.m4s` | `dist/media/chunk-stream0-00015.m4s` | 28.00–30.00 s |
| `public/media/chunk-stream0-00016.m4s` | `dist/media/chunk-stream0-00016.m4s` | 30.00–32.00 s |
| `public/media/chunk-stream0-00017.m4s` | `dist/media/chunk-stream0-00017.m4s` | 32.00–34.00 s |
| `public/media/chunk-stream0-00018.m4s` | `dist/media/chunk-stream0-00018.m4s` | 34.00–36.00 s |

#### Track 1 · 540p video

| Development file | File served by the launcher | Playback time |
| --- | --- | --- |
| `public/media/chunk-stream1-00001.m4s` | `dist/media/chunk-stream1-00001.m4s` | 0.00–2.00 s |
| `public/media/chunk-stream1-00002.m4s` | `dist/media/chunk-stream1-00002.m4s` | 2.00–4.00 s |
| `public/media/chunk-stream1-00003.m4s` | `dist/media/chunk-stream1-00003.m4s` | 4.00–6.00 s |
| `public/media/chunk-stream1-00004.m4s` | `dist/media/chunk-stream1-00004.m4s` | 6.00–8.00 s |
| `public/media/chunk-stream1-00005.m4s` | `dist/media/chunk-stream1-00005.m4s` | 8.00–10.00 s |
| `public/media/chunk-stream1-00006.m4s` | `dist/media/chunk-stream1-00006.m4s` | 10.00–12.00 s |
| `public/media/chunk-stream1-00007.m4s` | `dist/media/chunk-stream1-00007.m4s` | 12.00–14.00 s |
| `public/media/chunk-stream1-00008.m4s` | `dist/media/chunk-stream1-00008.m4s` | 14.00–16.00 s |
| `public/media/chunk-stream1-00009.m4s` | `dist/media/chunk-stream1-00009.m4s` | 16.00–18.00 s |
| `public/media/chunk-stream1-00010.m4s` | `dist/media/chunk-stream1-00010.m4s` | 18.00–20.00 s |
| `public/media/chunk-stream1-00011.m4s` | `dist/media/chunk-stream1-00011.m4s` | 20.00–22.00 s |
| `public/media/chunk-stream1-00012.m4s` | `dist/media/chunk-stream1-00012.m4s` | 22.00–24.00 s |
| `public/media/chunk-stream1-00013.m4s` | `dist/media/chunk-stream1-00013.m4s` | 24.00–26.00 s |
| `public/media/chunk-stream1-00014.m4s` | `dist/media/chunk-stream1-00014.m4s` | 26.00–28.00 s |
| `public/media/chunk-stream1-00015.m4s` | `dist/media/chunk-stream1-00015.m4s` | 28.00–30.00 s |
| `public/media/chunk-stream1-00016.m4s` | `dist/media/chunk-stream1-00016.m4s` | 30.00–32.00 s |
| `public/media/chunk-stream1-00017.m4s` | `dist/media/chunk-stream1-00017.m4s` | 32.00–34.00 s |
| `public/media/chunk-stream1-00018.m4s` | `dist/media/chunk-stream1-00018.m4s` | 34.00–36.00 s |

#### Track 2 · 720p video

| Development file | File served by the launcher | Playback time |
| --- | --- | --- |
| `public/media/chunk-stream2-00001.m4s` | `dist/media/chunk-stream2-00001.m4s` | 0.00–2.00 s |
| `public/media/chunk-stream2-00002.m4s` | `dist/media/chunk-stream2-00002.m4s` | 2.00–4.00 s |
| `public/media/chunk-stream2-00003.m4s` | `dist/media/chunk-stream2-00003.m4s` | 4.00–6.00 s |
| `public/media/chunk-stream2-00004.m4s` | `dist/media/chunk-stream2-00004.m4s` | 6.00–8.00 s |
| `public/media/chunk-stream2-00005.m4s` | `dist/media/chunk-stream2-00005.m4s` | 8.00–10.00 s |
| `public/media/chunk-stream2-00006.m4s` | `dist/media/chunk-stream2-00006.m4s` | 10.00–12.00 s |
| `public/media/chunk-stream2-00007.m4s` | `dist/media/chunk-stream2-00007.m4s` | 12.00–14.00 s |
| `public/media/chunk-stream2-00008.m4s` | `dist/media/chunk-stream2-00008.m4s` | 14.00–16.00 s |
| `public/media/chunk-stream2-00009.m4s` | `dist/media/chunk-stream2-00009.m4s` | 16.00–18.00 s |
| `public/media/chunk-stream2-00010.m4s` | `dist/media/chunk-stream2-00010.m4s` | 18.00–20.00 s |
| `public/media/chunk-stream2-00011.m4s` | `dist/media/chunk-stream2-00011.m4s` | 20.00–22.00 s |
| `public/media/chunk-stream2-00012.m4s` | `dist/media/chunk-stream2-00012.m4s` | 22.00–24.00 s |
| `public/media/chunk-stream2-00013.m4s` | `dist/media/chunk-stream2-00013.m4s` | 24.00–26.00 s |
| `public/media/chunk-stream2-00014.m4s` | `dist/media/chunk-stream2-00014.m4s` | 26.00–28.00 s |
| `public/media/chunk-stream2-00015.m4s` | `dist/media/chunk-stream2-00015.m4s` | 28.00–30.00 s |
| `public/media/chunk-stream2-00016.m4s` | `dist/media/chunk-stream2-00016.m4s` | 30.00–32.00 s |
| `public/media/chunk-stream2-00017.m4s` | `dist/media/chunk-stream2-00017.m4s` | 32.00–34.00 s |
| `public/media/chunk-stream2-00018.m4s` | `dist/media/chunk-stream2-00018.m4s` | 34.00–36.00 s |

#### Track 3 · AAC audio

| Development file | File served by the launcher | Playback time |
| --- | --- | --- |
| `public/media/chunk-stream3-00001.m4s` | `dist/media/chunk-stream3-00001.m4s` | 0.00–1.93 s |
| `public/media/chunk-stream3-00002.m4s` | `dist/media/chunk-stream3-00002.m4s` | 1.93–3.92 s |
| `public/media/chunk-stream3-00003.m4s` | `dist/media/chunk-stream3-00003.m4s` | 3.92–5.92 s |
| `public/media/chunk-stream3-00004.m4s` | `dist/media/chunk-stream3-00004.m4s` | 5.92–7.92 s |
| `public/media/chunk-stream3-00005.m4s` | `dist/media/chunk-stream3-00005.m4s` | 7.92–9.94 s |
| `public/media/chunk-stream3-00006.m4s` | `dist/media/chunk-stream3-00006.m4s` | 9.94–11.94 s |
| `public/media/chunk-stream3-00007.m4s` | `dist/media/chunk-stream3-00007.m4s` | 11.94–13.93 s |
| `public/media/chunk-stream3-00008.m4s` | `dist/media/chunk-stream3-00008.m4s` | 13.93–15.93 s |
| `public/media/chunk-stream3-00009.m4s` | `dist/media/chunk-stream3-00009.m4s` | 15.93–17.93 s |
| `public/media/chunk-stream3-00010.m4s` | `dist/media/chunk-stream3-00010.m4s` | 17.93–19.92 s |
| `public/media/chunk-stream3-00011.m4s` | `dist/media/chunk-stream3-00011.m4s` | 19.92–21.92 s |
| `public/media/chunk-stream3-00012.m4s` | `dist/media/chunk-stream3-00012.m4s` | 21.92–23.94 s |
| `public/media/chunk-stream3-00013.m4s` | `dist/media/chunk-stream3-00013.m4s` | 23.94–25.94 s |
| `public/media/chunk-stream3-00014.m4s` | `dist/media/chunk-stream3-00014.m4s` | 25.94–27.93 s |
| `public/media/chunk-stream3-00015.m4s` | `dist/media/chunk-stream3-00015.m4s` | 27.93–29.93 s |
| `public/media/chunk-stream3-00016.m4s` | `dist/media/chunk-stream3-00016.m4s` | 29.93–31.93 s |
| `public/media/chunk-stream3-00017.m4s` | `dist/media/chunk-stream3-00017.m4s` | 31.93–33.92 s |
| `public/media/chunk-stream3-00018.m4s` | `dist/media/chunk-stream3-00018.m4s` | 33.92–35.94 s |
| `public/media/chunk-stream3-00019.m4s` | `dist/media/chunk-stream3-00019.m4s` | 35.94–36.00 s |

[Back to the walkthrough](#follow-a-video) · [Back to the directory](#file-directory) · [Return to the README](README.md)

# Round 2, revised: UV first, common Korean with audio, a flat you earn, and control from your phone

> Recovered from cloud session `session_0151xaMuFhRAAFLxsSZPj7Ru`, which stopped at its usage limit during step 7.

## Status (as of 2026-12-09)

- **Done and pushed:**
  - 1 UV
  - 2 Korean
  - 3 Hub
  - 4 Game (2f85847): points, catalogue, minimal flat, clutter, all-clear lights, badge and blossoms
  - 5 Voice (d1ffa09): rule parser, Moonshine worker, VoicePanel, `npm run models`
  - 6 Android (3ff2c3e, 54674b9): Capacitor 8 app with the custom `LocalSpeech` on-device plugin, fixed debug keystore, `.github/workflows/android.yml` (JDK 21), web manifest and icons, `ConnectScreen` ("Where's your hub?"), README "On your phone". The CI APK build went green after fixing the Groovy `versionCode` line.
- **Step 7 (final pass) was in progress. Already checked:**
  - Every e2e script passes. The one 403 in `sync` is the deliberate wrong pairing code.
  - perf2: an idle kiosk uses no CPU; rain at night costs about 0.08 s of CPU per 10 s.
- **Step 7, still to do** (the session's fixes for these were lost with its container):
  1. Picky fixes found in the screenshot sweep:
     - At 1280×800 the card footer reads "3 morein the study": a missing space before `.glance-more-where` in `src/Glance.tsx` (around line 192).
     - At 1280×800 the shopping pill truncates to "milk,…" (`.glance-shop-names` in `src/styles.css`).
     - On phones (under ~700 px) there is no card, and the room nav names don't say what each room holds. Show what each room is for instead (To do, Calendar, Weather, Settings, Korean, from `SHEET_TITLE` in `src/App.tsx`) in `.room-nav` (`src/App.tsx` around line 303; phone rules in `src/styles.css` `@media (max-width: 759px)`).
     - On the paired phone view the flat sits low with a lot of empty sky above it.
  2. Finish the screenshot sweep at every size, by day and at night, and fix anything else found.
  3. Before/after images: the minimal flat versus `?flat=full`.
  4. Run tsc, vitest and build; commit and push.
  5. Write the final summary for the user (see step 7 below), which must also say:
     - `npm run models` (the Moonshine download) and the Korean MMS audio clips were not run in the cloud session, because downloading the model was blocked there. The user runs them on the hub.
     - The APK allows plain http for LAN hubs.

## Context

Already pushed on `feat/cottage-51d8i7`:
- foundations
- picky pass
- Melbourne weather
- repeating tasks (e64dcb5)
- shopping list (f2e68be)

The user added, when reviewing the last plan:
- **UV index matters more than humidity.**
- **Korean:**
  - put the most commonly used words first
  - give examples with optional audio
- **Gamify the tasks.**
  - The flat starts minimal and is upgraded with points earned by doing tasks.
  - Their answers: **earn and spend** in a catalogue, the level rises with lifetime points and opens bigger items, and **start minimal from zero points**.
- **Control it from the phone, voice included.**
  - Their answers: a **home hub** on the display device that syncs every device; **away from home via Tailscale** (free, gives real HTTPS); a **real Android APK** built by GitHub Actions; mobile web too.

Still true from before:
- Everything runs locally and free:
  - no paid APIs
  - Open-Meteo for weather
  - on-device speech
  - rules, not an AI, to understand commands
- The Echo Show 5 can't be the target: Alexa holds the mic, and it can't stay pinned as a kiosk.
- Recommended display: a Raspberry Pi 5 with Touch Display 2 and a USB mic. The Pi also runs the hub.

## Order of work (one commit and push each)

### 1. UV first (small)
- **Hallway card:**
  - A UV badge sits right after the temperature, coloured by the Bureau of Meteorology bands (low green, moderate yellow, high orange, very high red, extreme purple). It shows the word and the number, e.g. "UV 9 · Very high".
  - Under it, the SunSmart sun protection window, e.g. "Sun protection 9:40–17:10".
  - Humidity moves after it as secondary text.
  - Compact screens keep UV and drop humidity.
  - After sunset, the badge shows tomorrow's peak ("UV 10 tomorrow").
- **Weather sheet:** UV becomes the first fact tile, with the protection window and the peak.
- **New pure helper** in `src/data/outlook.ts`: `sunProtection(w, dayKey)` finds the first and last hour with UV ≥ 3 from the hourly `uv` (already fetched). Add tests.
  - Reuse `uvWord`.
  - Add `uvBand()` for the colour.
  - Badge colours must pass contrast on both card themes.

### 2. Finish Korean, common words first, with audio
**Already in the working tree (at the time):**
- `src/data/korean.ts`: 418 words, `wordOfDay`, `recentWords`, `reviewDeck`
- `tests/korean.test.ts`
- `KoreanSheet`: today's word, review, last two weeks, the meaning setting
- the word beside the clock on the card
- brush lettering on the bedroom scroll
- the hallway display settings moved into Settings (`src/sheets/DisplaySettings.tsx`), with the bedroom becoming "Korean"
- the Noto Sans KR and Gowun Batang fonts

**Still to do (at the time):**
- **Common words first.**
  - Give each word a frequency tier (1–3) following the National Institute of Korean Language learner word grades (A/B/C), tier 1 being most used.
  - Swap the least useful words (e.g. 장학금, 태풍, 횡단보도, 환전) for frequent everyday ones, keeping at least 365.
  - `wordOfDay` walks tier 1 first, then tier 2, then 3, shuffled within each tier per year, still skipping words marked known.
  - Tests: the first 60 days are all tier 1, and known words are still skipped.
- **Examples with optional audio.**
  - 🔊 buttons for the word and the example on the sheet. A small 🔊 on the card appears only if "Audio buttons on the card" is on.
  - A setting "Say the word when I open it", off by default.
  - **Where the sound comes from, in order:**
    1. Clips made in advance, from `public/audio/ko/<n>.mp3`, by a new `npm run audio` script. It uses Meta's MMS Korean voice through `@huggingface/transformers` in Node, entirely on the device.
       - The output is gitignored.
       - The model is non-commercial licensed, which is fine for personal use; the README says so.
       - This is what makes audio work on the Pi, which usually has no Korean voice.
    2. The device's own Korean voice (`speechSynthesis`; Android has one offline).
    3. Neither available: the buttons are hidden.
- **Fix the 800×480 card regression.** On compact screens the word block goes to one line (no label, smaller word), so the card shows at least 2 tasks again.
- **Check dusk theme contrast** for `.ko-today`, `.ko-example` and `.chip-btn`, and **long words** (7–8 syllables) on the card and the scroll.
- **e2e** (`scratchpad/korean.cjs`):
  - the bedroom title is "Korean", and the scroll matches the card word
  - tap-to-reveal, then a tap opens the sheet
  - "I know this one" changes today's word
  - a review changes `korean.box`
  - the hallway display switch is now in Settings
- **Update the existing e2e scripts** for the move: `taps`, `e2e2`, `kiosk`.
- **README:**
  - the rooms table
  - a Korean section
  - the audio script

### 3. Home hub: one set of data for every device
- **`server/hub.ts`**, run with `npm run hub` (via `tsx`, plus `ws`). It:
  - serves `dist/`
  - `GET /api/state` returns `{rev, state}`
  - `WS /api/sync`:
    - Clients send `{op, action}`.
    - The hub applies the shared `reducer` (`src/data/reducer.ts` is pure) and bumps `rev`.
    - It drops duplicate `op` ids.
    - It broadcasts `{rev, action, op}`.
  - It stores everything in `~/.lifeboard/state.json`, written atomically, with 7 daily backups.
- **Client, `src/data/sync.ts`.**
  - When the page is served by a hub (or the app has a hub address), `dispatch` applies the action locally at once, queues it, sends it, and replays the queue on reconnect.
  - A gap in `rev` triggers a full re-fetch.
  - With no hub (vite dev, plain static hosting), it stays localStorage-only as today.
  - A small sync dot in Settings shows connected / offline / not using a hub.
- **Settings for this device only:** `kiosk`, `dimFrom`, `dimTo` (and later the mic choice) move to `lifeboard:device`, so the phone doesn't become a hallway display.
- **Pairing.**
  - Settings on the display shows a 6-digit code.
  - A phone enters it once and gets a token.
  - The hub refuses sync without a token except from localhost.
- **README "Set up the Pi":**
  - Node 22
  - `npm ci && npm run build`
  - a systemd unit for the hub
  - Chromium kiosk autostart on `http://localhost:8080` (localhost counts as secure, so the mic works)
  - `hostname lifeboard` for `lifeboard.local`
  - Tailscale: `tailscale serve --bg 8080` for `https://lifeboard.<tailnet>.ts.net` from anywhere
- **Tests:**
  - hub unit tests: applying actions, dropping duplicate ops, persisting and reloading
  - an e2e with two browser contexts on one hub: a tick on one shows on the other within 1 s; while offline the queue is held, then replayed

### 4. Points and upgrades (the game)
- **State v3** (migration v2 → v3: the flat starts minimal, points 0):
  ```
  game: { points, lifetime, owned: Record<id, tier>, ledger: {at, task?, pts, why}[] (cap 300), lastClearBonus? }
  ```
- **Earning**, in the reducer, so every device and the hub agree:
  - finishing a task: +10
  - +5 if it's done by its due date, or it has no date
  - repeating tasks: a streak bonus of +1 per on-time run in a row, up to +5
  - first all-clear of the day, with at least 3 tasks done that day: +20
  - **Guards:** a task ticked within 2 minutes of being added earns 1 point; at most 200 points a day.
  - Undo / `task/restore` reverses the ledger entry exactly.
- **Levels** from lifetime points, with titles:
  1. Empty flat (0)
  2. Moving in (100)
  3. Settling (300)
  4. Homely (650)
  5. Cosy (1100)
  6. Dream flat (1800)
- **Catalogue** (`src/data/catalogue.ts`): about 30 upgrades, each with a room, cost, minimum level and optional tiers.
  - **Rule:** the functional props stay in every version of the flat, because they *are* the interface: pinboard, fridge calendar and list, letter board, clocks, thermometer, scroll, tote, laundry.
  - **Lamps:** each room starts with a bare bulb (so lighting and lamp switches still work); lamp upgrades replace it.
  - **Representative items:**
    - Bedroom: mattress on the floor → platform bed → with knitted throw; wardrobe; nightstand and lamp; rug; fern
    - Living room: floor cushions → sofa → with pillows and throw; low table with tea set; paper floor lamp; slatted wall
    - Study: plain desk and stool → oak desk and chair; bookcase (two tiers); monstera (small/medium/large); lounge chair; rug
    - Kitchen: folding table → oak dining set → with bench; pendant; shelf with jars; snake plant; runner
    - Terrace: bench; stone lantern; gravel garden; bamboo planter; red maple bonsai
  - **Scene work:**
    - Room components read `has(id)` / `tier(id)` from a `home` prop added to `RoomProps`.
    - Today's drawings become the top tiers.
    - New simple base drawings: mattress, folding table and stools, floor cushions, plain desk, bare bulbs.
- **"Your flat" sheet** (`#home`), opened from a ★ points pill in the top bar and the card footer:
  - balance
  - level and progress to the next level
  - catalogue by room: owned / next tier / locked until level N
  - **Buying:** the camera frames the room, the item fades in with a small sparkle, and a toast offers "Undo" (full refund, 10 s).
- **Ticking a task:** "+15" floats up from the tick, and the pill counts up.
- **Clutter and the all-done state** (from the old step 7) stay and sit on top:
  - load levels 0–4 add papers, mugs, boxes and notes on whatever furniture you own
  - **all clear:**
    - fairy lights along the roofline and rail, and a pennant on the mast
    - owned plants bloom
    - the cat asleep with a heart
    - the gold "All clear" badge with "since" time, streak and "+20"
    - a sparkle on the last tick
    - reduced motion and low power: everything simply switches on, with no animation
- **Tests:**
  - the earning rules: on time, overdue, streak, farming guards, the daily cap, undo
  - level thresholds
  - buying: not enough points, level lock, tiers, undo
  - the v2→v3 migration
  - load level thresholds
- **e2e:**
  - tick → points rise
  - buy a rug → it's in the scene
  - tick the last task → lights and badge
  - check `perf2` stays within budget
- **Likely two commits:** the economy and the sheet; then the minimal and upgraded scene with clutter.

### 5. Voice, on-device
- **Parser.** `src/data/commands.ts` is a rule parser with many tests. It reuses:
  - `splitItems` / `parseItem` / `aisleFor` (`src/data/aisles.ts`) for shopping
  - `Repeat` / `nextDue` (`src/data/repeat.ts`) for "every Monday"
  - the date helpers in `src/data/dates.ts`
- **What it understands:**
  - tasks, with dates and times
  - repeating tasks
  - events
  - shopping ("add milk and eggs", "we're out of bread")
  - ticking off ("tick off the dentist", "got the milk")
  - questions: what's on today, the weather and UV, today's word, my points
- **Browser recognition** (the display and mobile web over Tailscale HTTPS):
  - Moonshine-tiny in a Web Worker via `@huggingface/transformers`, with models self-hosted via `npm run models` (gitignored)
  - tap to talk, energy-based end-of-speech detection
- **Android APK:** Android's own on-device recognition (step 6) through the same `recognize()` interface.
- **Applying commands:**
  - Every command is applied straight away, with an Undo toast, and goes through the hub, so it reaches every device.
  - Anything not understood shows what was heard, with example phrases.
- **Mic button placement:**
  - the card footer
  - the top bar
  - on phones, a large floating button

### 6. Android app and mobile web
- **The app:** a Capacitor wrapper in `android/` (app id `app.lifeboard`) around the same build.
  - First launch asks for the hub address (`lifeboard.local:8080` or the Tailscale URL) and the pairing code.
  - It allows plain http only for `.local` and private addresses (via `network_security_config`).
  - Speech: `@capacitor-community/speech-recognition`, preferring offline. (As built: a custom `LocalSpeech` plugin instead, because the community plugin lacks PREFER_OFFLINE.)
- **Phone layout:**
  - the flat stays the hero
  - a floating mic button
  - quick tabs for To do, Shopping and Korean
  - check at 390×844 and 412×915
- **Web app manifest and icons**, so mobile web can also be added to the home screen.
- **`.github/workflows/android.yml`:**
  - JDK 17, Node 22 (as built: JDK 21)
  - `npm ci && npm run build && npx cap sync android && ./gradlew assembleDebug`
  - uploads `lifeboard-debug.apk` as a build artifact
  - **Verify:** watch the run via `gh api` until it's green, then tell the user where to download and how to sideload.

### 7. Final pass
- All e2e scripts, `perf2`, and screenshots of every size, by day and at night.
- Before/after sheets: the minimal flat → an upgraded flat.
- **Summary for the user:**
  - Pi + hub + Tailscale setup steps
  - the APK download
  - the Echo Show caveat
  - the MMS audio licence note

## Critical files
- **Data:** `src/data/{types,reducer,outlook,korean,repeat,aisles}.ts`; new `sync.ts`, `catalogue.ts`, `game.ts`, `commands.ts`
- **Hub:** new `server/hub.ts` with tests in `tests/hub.test.ts`
- **UI:**
  - `src/App.tsx`, `src/Glance.tsx`
  - `src/sheets/{WeatherSheet,KoreanSheet,HearthSheet,DisplaySettings}.tsx`
  - new `HomeSheet.tsx`, `src/voice/*`
- **Scene:** `src/scene/rooms/*.tsx`, `src/scene/{types,glance,catSpot}.ts`, `src/scene/furniture.tsx`
- **Android and CI:** `android/`, `capacitor.config.ts`, `.github/workflows/android.yml`
- **Scripts:** `scripts/models.mjs`, `scripts/audio.mjs`; README

## Verification (every step)
- `npx tsc --noEmit -p .`, `npx vitest run`, `npm run build`.
- The e2e scripts (`e2e2`, `taps`, `kiosk`, `tick`, `toast`, `repeat`, `shop`, `korean`, `sync`, `game`, `voice`) lived in the old session's scratchpad and were not committed; they would need rewriting.
- Screenshots at 800×480, 960×480, 1024×600, 1180×820, 820×1180, 1280×800 and 390×844, by day and at night.

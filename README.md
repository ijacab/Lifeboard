# Lifeboard

A two-storey apartment at the top of a city tower that keeps your day. Each room is a part of your life you can step into:

| Room | Key | What it holds | What it shows from outside |
| --- | --- | --- | --- |
| Study | `1` | Tasks: overdue, today, coming up, whenever, done; tasks can repeat (daily, weekdays, weekly, fortnightly, monthly, or chosen days) | A note on the cork board for each thing to do, red-pinned when it's overdue |
| Kitchen | `2` | Calendar (month view, plans for each day) and the shopping list, grouped by aisle | Today on the fridge calendar, the next plan on the letter board, the list on the fridge and a tote bag that fills up |
| Terrace | `3` | Weather: UV and sun protection times, feels like, wind, rain, the day ahead, the next hours, the week | The thermometer, the washing out to dry, and the weather itself falling on it |
| Living room | `4` | Settings: the hallway display and its quiet hours, units, clock, lamps, backups | The clock on the wall |
| Bedroom | `5` | Korean: today's word with an example, a quick review, the last two weeks | Today's word brushed on the scroll |

The apartment follows the real world. The sky, sun and moon move with your local sunrise and sunset, and the weather outside (rain, snow, fog, storms) is the weather where you are. Lamps come on at dusk and on grey days. Switch one by hand and it stays that way until the light changes. The cat moves around the flat with the time and the weather. Pet it, or finish a task, and it's pleased. Things pile up as the list grows, and the flat lights up when it's clear (see below).

On a tablet or anything bigger, a card beside the flat shows the time, today's Korean word, the weather with the UV index first, the next plan, the things most worth doing (overdue first, then today, then by date) and what's on the shopping list. Tap the circle to tick one off; tap again straight away to undo.

Everything you write stays in your browser's local storage, or on your own home hub if you run one (see below). Nothing is sent anywhere else except the weather lookup, which uses [Open-Meteo](https://open-meteo.com/) and needs no account, and, only once you join a neighbourhood, your flat's name, what you've bought for it and your level (see Neighbourhoods). If you watch for Coles specials, the words you're watching for and the postcode go to the neighbourhood service, which looks them up on Coles through ReefAPI (see Coles specials). Save a backup from the living room if it matters to you.

### Points and the flat

The flat starts as one room: the study, with the cork board for your to-dos, a mattress on the floor and a bare bulb. The view is close in on it. Rooms you don't own yet are closed storeys of the tower, glazed like the floors below, and the terrace's wing isn't there at all. Every flat begins with 100 points to spend (a welcome gift, which doesn't count towards the level).

The other rooms are bought, and the view widens to take each one in:

| Room | Points | Opens at level | Needs |
| --- | --- | --- | --- |
| Bedroom | 80 | 1 | |
| Living room | 150 | 2 | |
| Kitchen | 200 | 2 | the living room |
| Terrace | 250 | 3 | |

(The kitchen comes after the living room because, unbought, the living room's closed storey would stand in front of it.)

Each arrives bare, with a simple light and what makes it work (the fridge calendar and list in the kitchen, the wall clock in the living room, the scroll in the bedroom, the thermometer and washing line on the terrace). The mattress moves into the bedroom once there is one. Everything the app does works from day one, whichever rooms are built: the kitchen's calendar and shopping open from the menu as before.

Getting things done earns points: 10 for a task, 5 more if it's done by its day (or has none), up to 5 more for a repeating task done on time several times in a row, and 20 for the first clear list of the day once at least three things are done. A task ticked within two minutes of adding it earns a single point, and a day earns at most 200. Untick something, or undo the tick, and its points go back.

Spend them in **Your flat** (the ★ on the card or the top bar, or `#home`): the rooms, and about 35 things across them, from a plain desk to a sofa, some in steps (the bed, then a knitted throw for it). A room's things wait until the room is built. The level rises with every point ever earned, never falls when you spend, and opens the bigger things: Empty flat, Moving in, Settling, Homely, Cosy, Dream flat. The camera follows the room you're shopping for (one you don't own yet is outlined where it will go), and a purchase can be undone from the toast.

The flat also shows how much is waiting. A couple of things is a mug left out; ten or more is boxes, papers and clothes in every room. When everything due is done, it tidies itself, fairy lights come on along the roof and the terrace rail, a pennant flies from the aerial, the plants flower, the cat settles with a heart, and the card shows a gold **All clear** with when it happened and how many days in a row. With reduced motion or on a low-power screen it all simply switches on.

Add `?flat=full` to the address to see the flat with everything in it.

### Coles specials

At the bottom of **Shopping**, type what you want to know about under **Watching for specials**, as you'd search for it: "rokeby protein smoothies", "gym bod choc dip stick ice creams". When any of them is on special at Coles that week, it shows at the top of Shopping with its price and saving (or "1/2 Price", "2 for $9"), a tag on the hallway card or the top bar says how many, and the Android app sends a notification. **Add to list** puts it on the shopping list; **×** says it isn't what you meant, and it won't come up for that again. Up to ten things at once.

A product counts if your words are in its name: all of them if there are one or two, two thirds if more. "dip" finds "Dipped" and "choc" finds "Chocolate". Words for what kind of thing it is ("ice cream", "protein", "drink", "tub") aren't needed, since names often leave them out. So "gym bod choc dip stick ice creams" finds Gym Bod's Choc Dipped Sticks but not its Choc Top tubs, and "Rokeby Farms Whole Milk" isn't "rokeby protein smoothies". A product only counts as on special with something to show for it: a was-price, half price, a multi-buy like "2 for $8", or Coles's own words for the deal. Prices are for the Coles nearest the postcode under the list (3000, Melbourne's CBD, to start with).

New specials start each Wednesday. Each thing is looked up then and again on Saturday morning, and the answer is shared by every device that asks, so a long watch list stays cheap. The Android app checks every few hours in the background, even when it's closed (Android decides exactly when; a phone that saves battery hard may check less), and tells you about each product once a week. It doesn't tell you about what you've already seen in the app.

Coles has no public API, so the service looks up specials through [ReefAPI](https://reefapi.com/docs/coles), a paid service that reads Coles's website. The service sends ReefAPI only the words and the postcode, never who's asking. Its free 1,000 credits last a long time (a search costs 2): two things, checked twice a week, use about 8 credits a week. See Setting up neighbourhoods for the key.

### Voice

Tap the microphone (on the card, in the top bar, or the big button on a phone), or press `M`, and say what you want:

- **Tasks**: "Remind me to call Mum tomorrow", "Pay the electricity bill on Friday", "Put the bins out every Tuesday", "Water the plants every Monday and Thursday".
- **Plans**: "Dentist on Friday at 3pm", "Dinner with Priya tonight at 7:30", "Team meeting on the 14th from 2 to 3".
- **Shopping**: "Add milk and eggs", "We're out of bread", "Put coffee on the list".
- **Done**: "Tick off the dentist", "I've done the washing", "Got the milk".
- **Questions**: "What's on today?", "What's the UV?", "What's the weather?", "What's the word of the day?", "How many points do I have?", "What do we need?"

Everything happens at once, reaches every device through the hub, and can be undone from the note that follows. Anything it doesn't follow shows what it heard and some things to try. You can always type instead.

It all stays on the device. The sentences are understood by plain rules, not an AI service. The listening is done by [Moonshine](https://huggingface.co/UsefulSensors/moonshine) tiny, a small speech model, running in the browser. Fetch it once on the hub with `npm run models` (about 30 MB, plus the WebAssembly runtime), then `npm run build`. The browser's own speech recognition isn't used, because Chrome sends the audio to Google. The Android app uses the phone's own recogniser: in Android's settings, download the English offline speech pack so it stays on the phone. A microphone needs a secure page, which `localhost` on the hallway screen and the Tailscale `https://` address both are. On a screen without the model, the voice panel takes typed commands.

### UV

UV comes first: in a Melbourne summer it's the number most worth acting on. The card shows the day's peak in the Bureau of Meteorology's colours (low, moderate, high, very high, extreme) and SunSmart's sun protection times: from when the UV index first reaches 3 until it falls below 3 again, worked out between the forecast's hourly figures. After dark it shows tomorrow's.

### Korean

A word a day for a lower-intermediate learner: 422 everyday words and set phrases, each with a short example sentence in polite style. The commonest words come first, roughly following the National Institute of Korean Language's learner grades, starting from the day you first open this version. Mark a word **I know this one** and it's skipped from then on. **Review** runs through past words as flashcards, shakiest first (a simple Leitner box per word).

Words and examples can be read aloud by the device's own Korean voice. Android and iPhone have good offline ones; most Linux browsers, including Chromium on a Raspberry Pi, have none, and there the speaker buttons don't appear. In the Korean sheet's settings you can add a speaker button to the hallway card and have the word said when you open the sheet. Both are off to start with.

### Neighbourhoods

Friends can see each other's flats. Start a neighbourhood in **Your flat** (give it a name, like "Our street"), then press **Invite** to send a link. A friend who opens it sees "Join Our street?", who's in it, and a box for their flat's name; one tap on **Join** and they're in. There are no accounts or passwords: each device gets its own flat, and a new phone or browser joins again with the same link. The link carries the invite code, eight letters and numbers like `K7QX-9MZP`, which can also be typed or pasted into **Your flat → Neighbours**. Anyone with the code can join. A flat can be in as many as ten neighbourhoods, and each holds up to fifty flats.

A flat that isn't in any neighbourhood gets a small card offering to find neighbours, once. **Not now** puts it away for good; Neighbours stays in Your flat.

Friends' flats stand on towers in the city to the left of yours, as many as there's room for: two on a laptop, one on the hallway screen, none on a phone, where your building fills the width. While your flat is only a room or two the view is close in and they're out of frame, but you can still visit them from Your flat. Tap one, or **Visit** in Your flat, to look round. Tapping a room brings it closer; nothing opens or can be changed. Esc, Back or **← Home** returns.

What friends see is only your flat's name (you choose it), what you've bought for it and your level. Never your tasks, plans, shopping, Korean, points, streak, where you are or your weather. To them it's always tidy, with no clutter or All clear lights, and their own time of day and weather outside. Nothing is sent until you start or join a neighbourhood. Leaving one takes you out of it; leaving the last deletes your flat from the service. The service sees the address you connect from, like any website.

The flat's name and neighbourhoods are part of the household's state, so every device on the hub shows the same flat.

## Running it

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

To see the apartment in any weather or at any hour, add `?weather=snow&time=21:00` to the address. The weather can be `clear`, `partly`, `cloudy`, `fog`, `drizzle`, `rain`, `snow` or `storm`.

### On a hallway screen

Turn on **Use as a hallway display** in Settings, in the living room (or add `?kiosk=1` to the address). The glance card stays up on any size of screen, so the time, the next plan, what's left to do and the weather are always there in large type, and it turns to a dusk card after dark. The room buttons fade after 20 seconds without a touch; the first tap only wakes the screen. Everything drifts a few pixels over a couple of hours so nothing burns into the panel, and the screen dims during quiet hours (23:00 to 06:30 unless you change them). It also runs in low-power mode, which suits a Raspberry Pi: fewer gradients and blends, no idle animation, and lighter rain. Add `?lowpower=0` to turn that off, or `?lowpower=1` to use it without the hallway display.

On a Raspberry Pi, see [Setting up a Raspberry Pi](#setting-up-a-raspberry-pi) below.

An Echo Show 5 can't be the hallway screen: Alexa keeps the microphone to itself, and its browser won't stay pinned full screen. A Raspberry Pi 5 with the Touch Display 2 and a USB microphone does the job, and runs the hub as well.

### Sharing with your phone: the home hub

On its own, each browser keeps its own copy. The home hub gives the household one copy that the hallway screen, your phone and anything else share, with changes showing everywhere within a second. It runs on the same machine as the hallway screen and needs no account or cloud service.

```sh
npm ci
npm run build
npm run hub        # http://localhost:8080, data in ~/.lifeboard
```

The hub keeps everything in `~/.lifeboard/state.json` (set `LIFEBOARD_DATA` to put it elsewhere), writing it safely so a power cut can't leave half a file, and keeps a backup for each of the last seven days in `~/.lifeboard/backups`. The first time the hallway screen opens the hub, anything it had saved on its own moves in.

**Pairing a phone.** The screen on the hub's own machine needs nothing. Any other device must pair once: on the hallway screen open Settings and choose **Pair a phone**, then open the hub's address on the phone and enter the six digits. A code works once, lasts ten minutes, and is dropped after five wrong guesses. Paired devices are listed in Settings, where you can forget one. Each screen keeps its own hallway display and quiet hours settings, so a phone never turns into a hallway display.

A phone that loses signal keeps working from its last copy; what you change is sent when it's back.

### Setting up a Raspberry Pi

A Raspberry Pi 5 with the official Touch Display 2 (7", 1280×720) makes a good hallway screen, and runs the hub too. On Raspberry Pi OS:

1. Install Node 22 (`curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs`), clone this repository into `/home/pi/Lifeboard`, then `npm ci && npm run build`.
2. Start the hub at boot: copy `deploy/lifeboard-hub.service` to `/etc/systemd/system/`, adjust the user and folder if yours differ, and run `sudo systemctl daemon-reload && sudo systemctl enable --now lifeboard-hub`.
3. Name the Pi `lifeboard` (`sudo raspi-config`, System options, Hostname) so phones at home can reach it at `http://lifeboard.local:8080`.
4. Open the screen full size at login. Add this to `~/.config/labwc/autostart`: `chromium --kiosk --noerrdialogs --disable-session-crashed-bubble http://localhost:8080/?kiosk=1 &` (on older releases the browser is called `chromium-browser`). Using `localhost` matters: browsers only allow the microphone on secure pages, and `localhost` counts as one.
5. Set the Pi's time zone to yours (`sudo raspi-config`, Localisation options). The hub works out "today" in its own time zone.

To update later: `git pull && npm ci && npm run build && sudo systemctl restart lifeboard-hub`.

### Reaching the hub away from home

[Tailscale](https://tailscale.com) (free for personal use) joins your phone and the Pi into a private network that works anywhere, with a proper HTTPS address. Install it on both, sign in with the same account, then on the Pi run:

```sh
sudo tailscale serve --bg 8080
```

The hub is then at `https://lifeboard.<your-tailnet>.ts.net` from your phone, at home or not. Nobody outside your tailnet can reach it, and the hub still asks each device to pair. The HTTPS address also lets the phone's browser use the microphone.

### On your phone

Two ways, both talking to the same hub:

- **In the browser.** Open the hub's address (the Tailscale `https://` one works everywhere), pair with the code from the hallway screen, and use **Add to Home screen**. It opens full screen with its own icon. Voice works here if the hub has the speech model.
- **The Android app.** Download it on the phone from the website's [download page](https://ijacab.github.io/Lifeboard/download/) (also linked from Settings) and open it. Android asks once to allow installs from your browser; Play Protect may say it doesn't know the developer, since it isn't on the Play Store (**Install anyway**). Each deploy of the site builds it afresh (see `.github/workflows/android.yml`, which `deploy.yml` runs); a branch's build is under that run's **Artifacts** on the **Actions** tab. On first launch it asks for the hub's address (`lifeboard.local:8080` at home, or the Tailscale address), then for the pairing code. Voice uses Android's own on-device recogniser. On Android 12 and later it never sends audio anywhere, but it needs English downloaded for offline speech: open Settings, search for "offline speech", and add English. A newer APK installs over the old one and keeps you paired.

To build it yourself you need Android Studio (or its SDK) and JDK 21: `npm run android`, then `cd android && ./gradlew assembleDebug`.

Pushing to `main` builds the site and publishes it with GitHub Pages (see `.github/workflows/deploy.yml`). Turn Pages on in the repository settings with "GitHub Actions" as the source.

### Setting up neighbourhoods

Neighbourhoods need a small service that keeps the shared flats: `neighbourhood/`, a [Cloudflare Worker](https://developers.cloudflare.com/workers/) with a D1 database. Cloudflare's free plan is plenty. Once:

1. Make a free Cloudflare account. Open **Workers & Pages** once so it gives you a `workers.dev` subdomain.
2. Note your **Account ID** (on the account's home page, or in the address bar after `dash.cloudflare.com/`).
3. Make an API token: **My Profile → API Tokens → Create Token**, start from the **Edit Cloudflare Workers** template, add the permission **Account → D1 → Edit**, and create it.
4. In this repository on GitHub, **Settings → Secrets and variables → Actions**, add two repository secrets: `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID`.
5. Run **Neighbourhood service** from the **Actions** tab (it also runs on any push that changes `neighbourhood/`). It creates the database, sets up its tables and deploys. Its summary shows the service's address, like `https://lifeboard-neighbourhood.<you>.workers.dev`.
6. On the same settings page, under **Variables**, add `NEIGHBOURHOOD_URL` with that address. Then run **Deploy to GitHub Pages** again (and **Android app**, for the phone app). Until it's set, Your flat says neighbourhoods aren't switched on.

Invite links point at this repository's GitHub Pages address. If the app lives somewhere else, add a `PUBLIC_URL` variable with its address (ending in `/`). Copies of the app on a private address, like a home hub on `.local`, use that variable too, and share the bare code when it's not set.

Coles specials need a ReefAPI key as well. Make a free account at [reefapi.com](https://reefapi.com/), copy the key from its dashboard, add it as a repository secret named `REEF_API_KEY`, and run **Neighbourhood service** again. Until then, Shopping says specials aren't switched on. The service never spends more than 60 searches a day, or 20 for one address.

To try it on your own machine with no account: `cd neighbourhood && npm install && npm run dev`, then open the app with `?hood=http://localhost:8787` (remembered after that; `?hood=` forgets it).

## How it's built

- `src/iso`: true isometric projection, plus primitives (faces, boxes and flat decals laid on walls and floors) that take each room's light.
- `src/scene`: the apartment. `geometry.ts` lays out the two floors, the upper one set back one room behind and above the lower, so the open dollhouse view hides nothing. `Tower.tsx` draws the building, the city and the mountains around it. Each room is its own component. `Scene.tsx` draws them back to front and glides the camera to the room you open.
- `src/data`: state and its reducer, dates, the calendar source, daylight, and weather. `commands.ts` understands a spoken or typed sentence. `game.ts` keeps the points inside the reducer, so every device and the hub agree on them; `catalogue.ts` lists what they buy.
- `src/data/sync.ts`, `src/data/hub.ts`, `src/data/store.tsx`: keeping in step with the home hub. A change shows at once and is held until the hub confirms it; the view is always the hub's state with the unconfirmed changes on top, so every device ends up the same.
- `android`: the Android app, a Capacitor shell around the same build, with a small plugin (`LocalSpeechPlugin.java`) for on-device speech.
- `server`: the home hub. `core.ts` applies changes with the app's own reducer and numbers them; `disk.ts` keeps the files; `hub.ts` serves the app, pairs devices and passes changes on over a WebSocket.
- `neighbourhood`: the neighbourhood service. `service.ts` handles requests against a small store, kept in D1 (`d1.ts`) when deployed and in memory (`memory.ts`) for the tests. Each flat's secret is kept only as a hash, and only names, bought things and levels are accepted. `src/data/neighbourhood.ts` is the app's side; `src/scene/Neighbours.tsx` places friends' flats in the city. `specials.ts` looks up Coles specials through ReefAPI and keeps each answer until the next check, under a hash of the words and postcode; `src/data/specials.ts` decides which products are what you meant, and `public/runners/specials.js` is the Android app's background check (`src/notify.ts` keeps it told what to look for).
- `src/sheets`: the panel each room opens.
- `src/voice`: the voice panel, what each command does (`outcome.ts`), and listening (`recognize.ts`, with Moonshine in `asr.worker.ts`).

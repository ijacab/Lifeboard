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

On a tablet or anything bigger, a card beside the flat shows the time, today's Korean word, the weather with the UV index first, the next plan, the things most worth doing (overdue first, then today, then by date) and what's on the shopping list. Tap the circle to tick one off; tap again straight away to undo. On a phone, a smaller card under the top bar gives the day in a few lines: the weather and what's coming, the next plan, how much is due today and how much is on the shopping list. Each line opens its room, and a room's sheet fills nearly the whole screen, with the room buttons kept at the bottom.

Everything you write stays in your browser's local storage, on your own home hub if you run one, or, if you sign in to an account, encrypted on Lifeboard's service so your phone and computer share it (see below). Nothing is sent anywhere else except the weather lookup, which uses [Open-Meteo](https://open-meteo.com/) and needs no account, and, only once you join a neighbourhood, your flat's name, what you've bought for it and your level (see Neighbourhoods). If you watch for Coles specials, the words you're watching for and the postcode go to the neighbourhood service, which looks them up on Coles through ReefAPI (see Coles specials). Save a backup from the living room if it matters to you.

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

Drag the flat with a finger or the mouse to look round it, and pinch or scroll to zoom in and out. Taps still open rooms. Opening or closing a room puts the camera back, and so does leaving it alone for a minute and a half.

**List view.** The button with three lines in the top bar (or on the card, beside the microphone) swaps the flat for a plain page with everything on it, like an ordinary web app. It's handy on a phone when you only want to check things. You get:

- today, with the leave-by nudge and the next plan;
- the weather, with the UV now;
- the whole to-do list and shopping list, ticked and added to right there;
- the week's plans;
- the Korean word.

Tap a section's title for its full screen: the 7-day forecast, the month calendar, or the Korean review. On a phone it's one column, with to-dos and shopping near the top; on a bigger screen it's two columns. The house button switches back, and so does `V` on a keyboard or **Settings → Look**. Each device remembers its own choice; everyone starts in the house, and the hallway display stays the house. `?view=list` or `?view=house` chooses for one visit.

**Dark mode.** **Settings → Look → Theme** chooses Light, Dark or Match this device (it follows the phone's or computer's own dark setting). It changes the pages, cards, lists and top bar; the flat itself keeps the real time of day. Each device keeps its own choice.

Where there's nothing to show, the card shows an icon rather than words: a tick when there's nothing to do, a calendar with a tick when nothing's planned, and a bag with a tick when nothing's on the shopping list.

Add `?flat=full` to the address to see the flat with everything in it.

### You, your friends, and pixel art

You live in the flat too: a small round figure (a "mochi"). When there's a lot on (three or more things due today or overdue, or five with dates coming up) you're at the desk typing; otherwise you're on the sofa with a mug, or in the reading nook, on the cushions or on the floor, depending on what you've bought. From 11pm to 7am you're asleep in bed (or on the futon or mattress). Choose your skin, hair, hairstyle and top in **Settings → Your avatar**.

In a neighbourhood, friends drop by: three times a day, between 9am and 9pm, one of them visits for 40 minutes, standing by the fire (or in the study) with their name above them. Who and when is worked out from the date, so every device shows the same visit. Nobody visits while you're asleep.

The flat is drawn as pixel art: the scene is still drawn as it always was, then turned into chunky pixels, with a 32-colour palette taken from the picture and dark outlines where colours meet. Words (the clock, the board, name tags) stay sharp on top. **Settings → Look** has a **Pixel size** slider, from 1 (most detail) to 4 (chunkiest; 2 unless you change it), and a switch back to the smooth drawing. Both are kept per screen, so the hallway display and a phone can differ. `?pixel=0` or `?pixel=1` and `?pixelsize=1` to `4` override them for one visit, and `?visit=Name` shows a visitor now.

Your mochi reacts. Tick a task and it gives a happy hop with a few sparkles. Clear the whole list and it celebrates: hops, a spin, arms up, confetti and hearts. Asleep, it just lets out a puff of z's. Only ticks made while the app is open count, not changes arriving from another device. With reduced motion or on a low-power screen you get the sparkles alone. The cat keeps you company too. About one hour in three, while you're relaxing, it curls up beside you, in the same hour on every device. On some nights it sleeps at the foot of your bed.

The flat dresses itself for the occasion, going by the scene's clock:

- **Christmas** (1 December to 6 January): a tree, a wreath, a garland and fairy lights.
- **New Year's Eve and Day:** bunting and, after dark, fireworks.
- **Seollal and Chuseok** (the day before to the day after; the dates are listed in `src/data/season.ts`): lucky pouches or a plate of songpyeon, and a full moon at Chuseok.
- **Halloween** (24 to 31 October): a candlelit pumpkin.

Switch it off under **Settings → Look → Seasonal decorations**; that applies to the whole household. Preview one with `?season=christmas`, `newyear`, `seollal`, `chuseok`, `halloween` or `none`, for example `?season=newyear&time=21:00`.

### Your week

From Sunday 5pm until Monday noon, a short **Your week** card sums up the week, Monday to Sunday in your local time:

- the things you did and the points you earned;
- your All clear days and your best day;
- the repeating chores you kept up;
- how it compares with last week, when the points record goes back far enough;
- what's coming next week.

It's encouraging, never a telling-off. Each device shows it once a week: as a card on a laptop, a row in the phone's Today strip, and a quiet panel on the hallway display that fades after a minute or when touched. Open **This week** from the Tasks sheet or Your flat at any time, or ask "how was my week?". Preview it with `?day=2026-12-13&time=18:30`.

### Coles specials

*The admin's alone (see The admin, below), since each search costs ReefAPI credits.*

At the bottom of **Shopping**, type what you want to know about under **Watching for specials**, as you'd search for it: "rokeby protein smoothies", "gym bod choc dip stick ice creams". When any of them is on special at Coles that week, it shows at the top of Shopping with its price and saving (or "1/2 Price", "2 for $9"), a tag on the hallway card or the top bar says how many, and the Android app sends a notification. On an iPhone (from the Home Screen) or a computer, switch on **Alert this device** under the watch list for the same, once you're signed in. **Add to list** puts it on the shopping list; **×** says it isn't what you meant, and it won't come up for that again. Up to ten things at once.

A product counts if your words are in its name: all of them if there are one or two, two thirds if more. "dip" finds "Dipped" and "choc" finds "Chocolate". Words for what kind of thing it is ("ice cream", "protein", "drink", "tub") aren't needed, since names often leave them out. So "gym bod choc dip stick ice creams" finds Gym Bod's Choc Dipped Sticks but not its Choc Top tubs, and "Rokeby Farms Whole Milk" isn't "rokeby protein smoothies". A product only counts as on special with something to show for it: a was-price, half price, a multi-buy like "2 for $8", or Coles's own words for the deal. Prices are for the Coles nearest the postcode under the list (3000, Melbourne's CBD, to start with).

New specials start each Wednesday. Each thing is looked up then and again on Saturday morning, and the answer is shared by every device that asks, so a long watch list stays cheap. The Android app checks every few hours in the background, even when it's closed (Android decides exactly when; a phone that saves battery hard may check less), and tells you about each product once a week. It doesn't tell you about what you've already seen in the app.

Other devices get alerts by standard web push. The account's home on the service checks its watch list at 6:15am Melbourne time each Wednesday and Saturday, and sends one alert per batch of new specials to each device that switched alerts on. The devices' push addresses are kept encrypted with the home's lists, belong to the device's sign-in, and go when it signs out. The alert itself is encrypted for the device, so the browser's push service (Apple's, Google's, Mozilla's or Microsoft's) can't read it.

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

### Adding from your phone

Add things without opening Lifeboard. Say "add milk and eggs", "remind me to call Mum tomorrow" or "dentist on Friday at 3", and it's on everyone's lists at once. It understands the same sentences as the microphone, and it answers what it did, for example "Added milk and eggs to the shopping list". "Undo that" takes back the last thing, for up to 15 minutes. Questions get answers: "what's on today?", "what do we need?". It needs an account (see below), and the household's devices see each addition straight away.

- **Android.** The app puts an **Add to Lifeboard** widget on the home screen (**Settings → Add from your phone → Add to home screen**, or long-press the home screen, then Widgets). Tap it and say what to add. The phone's own recogniser listens, the sentence goes to the service, and a short note says what was done. Long-pressing the Lifeboard icon gives **Add by voice** too. With no signal, it keeps the sentence and the app adds it when next opened. Signing in sets the widget up, and signing out switches it off.
- **iPhone (Siri).** In **Settings → Add from your phone**, tap **Set up Siri**. That makes a key for the Shortcut and shows the steps, each with a Copy button:
  1. In the Shortcuts app, make a shortcut named **Lifeboard**.
  2. Add **Dictate Text**.
  3. Add **Get Contents of URL**, with the address it gives, Method POST, an `Authorization` header holding the key, and a JSON body whose `text` is the Dictated Text.
  4. Add **Speak Text**.

  Then "Hey Siri, Lifeboard", "add milk". The key is shown only once.

Each phone gets its own key, listed under **Phones that can add**, where **Remove** switches it off. A key can only add, tick off and answer questions about today and the lists. It can't delete anything, change settings or sign in, and the service keeps only its hash. Dates like "tomorrow" and "at 3" are read in the time zone of the phone that made the key. A household can have up to ten keys. Leaving the account's household or deleting the account removes them all.

Anything else can add the same way. `POST https://lifeboard-neighbourhood.lifeboard-1.workers.dev/cloud/quick` with `Authorization: Bearer <key>`, and a body of JSON `{"text": "add milk"}`, a form field `text`, or plain text. It answers in plain text, or as `{"said": "...", "ok": true}` with `Accept: application/json`. A wrong or removed key gets 401. Each address may send 30 a minute, and each home 200 an hour.

### UV

UV comes first: in a Melbourne summer it's the number most worth acting on. By day the card shows the UV index now, read from the forecast's hourly figures, in the Bureau of Meteorology's colours (low, moderate, high, very high, extreme). Beside it is the day's peak while that's still to come, and SunSmart's sun protection times: from when the UV index first reaches 3 until it falls below 3 again, worked out between the forecast's hourly figures. After dark it shows tomorrow's peak.

### Leaving on time

For the next plan today that has a time, within the next four hours, the card and the phone's Today strip say when to leave, for example "Leave by 14:30 for Dentist · take an umbrella".

- **The leave time** is the plan's start minus your usual **Time to get there** (in Settings; 30 minutes to start with). A plan can have its own: write "Dentist (20 min)" in its title, or say "dentist at 3, 20 minutes away".
- **What to take** comes from the forecast for the time you're out: an umbrella at a 40% chance of rain or more, sunscreen and a hat while the UV is 3 or more, and a jacket below 14°C.

Ten minutes before, the nudge becomes a highlighted **Time to go**, then **Leave now** until the plan starts. Without a forecast it gives just the leave time.

### Korean

*The admin's alone (see The admin, below): for anyone else the bedroom is just a room.*

A word a day for a lower-intermediate learner: 422 everyday words and set phrases, each with a short example sentence in polite style. The commonest words come first, roughly following the National Institute of Korean Language's learner grades, starting from the day you first open this version. Mark a word **I know this one** and it's skipped from then on. **Review** runs through past words as flashcards, shakiest first (a simple Leitner box per word).

Words and examples can be read aloud by the device's own Korean voice. Android and iPhone have good offline ones; most Linux browsers, including Chromium on a Raspberry Pi, have none, and there the speaker buttons don't appear. In the Korean sheet's settings you can add a speaker button to the hallway card and have the word said when you open the sheet. Both are off to start with.

**Korean words in the flat.** In the Korean sheet, **Label the flat in Korean** puts a small tag over each thing you own and each room you've built, with the Hangul and the English under it. Tap a tag to hear the word.

- The setting belongs to the screen it's set on, so the hallway display and your phone can differ.
- Tags that would overlap are left out, so a zoomed-out phone shows fewer.

**Words in your flat** is a quick quiz on what you own: pick the English for the Hangul, or the other way round. A word you miss comes back a few questions later, and the score counts only what you got right first time. Your flat's item cards show each thing's Korean word, and buying something tells you its new word. Like the word of the day, this is the admin's alone, and none of it is shared with neighbours.

### Neighbourhoods

Friends can see each other's flats. Start a neighbourhood in **Your flat** (give it a name, like "Our street"), then press **Invite** to send a link. A friend who opens it sees "Join Our street?", who's in it, and a box for their flat's name; one tap on **Join** and they're in. There are no accounts or passwords: each device gets its own flat, and a new phone or browser joins again with the same link. The link carries the invite code, eight letters and numbers like `K7QX-9MZP`, which can also be typed or pasted into **Your flat → Neighbours**. Anyone with the code can join. A flat can be in as many as ten neighbourhoods, and each holds up to fifty flats.

A flat that isn't in any neighbourhood gets a small card offering to find neighbours, once. **Not now** puts it away for good; Neighbours stays in Your flat.

Friends' flats stand on towers in the city to the left of yours, as many as there's room for: two on a laptop, one on the hallway screen, none on a phone, where your building fills the width. While your flat is only a room or two the view is close in and they're out of frame, but you can still visit them from Your flat. Tap one, or **Visit** in Your flat, to look round. Tapping a room brings it closer; nothing opens or can be changed. Esc, Back or **← Home** returns.

What friends see is only your flat's name (you choose it), what you've bought for it, your level and your avatar's look. Never your tasks, plans, shopping, Korean, points, streak, where you are or your weather. To them it's always tidy, with no clutter or All clear lights, and their own time of day and weather outside. Nothing is sent until you start or join a neighbourhood. Leaving one takes you out of it; leaving the last deletes your flat from the service. The service sees the address you connect from, like any website.

**Small gestures.** Friends in a neighbourhood can:

- wave at each other;
- leave one of six stickers on a friend's door: a heart, star, flower, sun, cat or "nice";
- give them a plant, for 30 points.

Send them from the bar at the bottom while visiting a friend's flat, or from **Say hi** in **Your flat → Neighbours**. They're fixed choices with no text, so there's nothing to moderate. The service keeps only the kind and the two flat ids, for two weeks. It allows 30 a day from each person, 3 a day to the same friend, and one plant a day to the same friend. You're told about each one once, with a note. Stickers from the last three days show on your study door. A gifted plant becomes a real potted plant in your flat; tap it to see who it's from. Neither shows in the flat your friends see.

The flat's name and neighbourhoods are part of the household's state, so every device on the hub shows the same flat.

## Running it

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

To see the apartment in any weather or at any hour, add `?weather=snow&time=21:00` to the address. The weather can be `clear`, `partly`, `cloudy`, `fog`, `drizzle`, `rain`, `snow` or `storm`.

### On your phone and your computer: accounts

Sign in on each device (Settings, in the living room, under **Your account**; the Android app asks on first launch) to have the same tasks, plans, shopping and flat everywhere, with changes showing on the others within a second. The first time, what the device already had moves into the new account. Signing in on another device doesn't overwrite what that device had: it stays saved there, and is back if you sign out.

To share a home's lists with the people you live with, choose **Invite someone** and send them the link (or the code). They create an account from it, or sign in, and join. An invite lasts a week and works for anyone who has it, so **Cancel this invite** once they've joined (or if the link went somewhere it shouldn't). Settings lists who shares the home, and anyone in it can remove someone else: they get a home of their own, and every open invite stops working. Anyone can leave a shared home and take a copy of the lists with them.

How it's kept safe:

- **Your password never leaves the device.** It's stretched there first (PBKDF2-SHA-256, 600,000 rounds, salted with your email), and only the result is sent. The service keeps an HMAC of that, with a random salt per account and a key the database doesn't hold.
- **Your email address isn't kept in the clear.** It's encrypted, and accounts are found by an HMAC of it.
- **Your lists are encrypted where they're stored** (AES-256-GCM), each home's bound to that home, under a key that lives only as a Cloudflare secret. A copy of the storage alone can't be read. The service does read them while it's applying changes, so this is encryption at rest, not end to end.
- **Devices sign in with a random token**, of which the service keeps only a hash. Settings lists every device signed in, and can sign any of them out at once. Changing the password signs out every other device. Signing out leaves nothing of the account's on the device.
- Sign-in tries are limited, per account and per address, and say the same thing for a wrong password as for an unknown email.
- **Delete the account** in Settings removes it and its sign-ins straight away, and the home's lists too unless someone else shares the home.

There's no password reset by email yet (it would need an email service), so keep the password somewhere safe; while you're still signed in on any device, you can change it there.

### The admin

One account, the admin's, gets the Korean word and Coles specials (with their alerts); nobody else sees either, and the bedroom is just a room for them. Which account that is comes from its email address, set as `ADMIN_EMAIL` on the service: the service works it out from the signed-in account each time, so a device can't claim it, and it refuses specials and alerts to anyone else. A device that isn't signed in (one paired to a home hub, or keeping to itself) never counts as the admin.

To set it, once: in this repository on GitHub, **Settings → Secrets and variables → Actions → New repository secret** (or, once you've set up the `production` environment as under Security below, as a secret there), name `ADMIN_EMAIL`, value the email address you sign in with. Then run **Neighbourhood service** from the **Actions** tab. Sign in to Lifeboard with that address (or, if you already are, reopen the app) and the bedroom, the word on the card and the watch list appear. More than one admin: separate the addresses with commas. Until it's set nobody is the admin.

Accounts and the home hub are two ways to share; a device uses one or the other. Each screen keeps its own hallway display and quiet hours settings either way.

### On a hallway screen

Turn on **Use as a hallway display** in Settings, in the living room (or add `?kiosk=1` to the address). The glance card stays up on any size of screen, so the time, the next plan, what's left to do and the weather are always there in large type, and it turns to a dusk card after dark. The room buttons fade after 20 seconds without a touch; the first tap only wakes the screen. Everything drifts a few pixels over a couple of hours so nothing burns into the panel, and the screen dims during quiet hours (23:00 to 06:30 unless you change them). On a landscape screen of 1280×720 or more (the Raspberry Pi Touch Display 2, say) the card takes two columns, with type sized to read from a step or two away. The left column has the time, weather and the next three plans; the right has the to-do list and the shopping list written out. The room buttons say what each room holds. A sheet left open goes back to the card after 90 seconds untouched. A new version is put on in quiet hours, or after ten minutes without a touch. If the screen loses the hub or account for five minutes, the card says it's showing the last copy, and if something fails to draw, the screen reloads itself. It also runs in low-power mode, which suits a Raspberry Pi: fewer gradients and blends, no idle animation, and lighter rain. Add `?lowpower=0` to turn that off, or `?lowpower=1` to use it without the hallway display.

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

**Pairing a phone.** The screen on the hub's own machine needs nothing, as long as it opens the hub as `localhost` (a web page from anywhere else, even in that same browser, gets no such trust). Any other device must pair once: on the hallway screen open Settings and choose **Pair a phone**, then open the hub's address on the phone and enter the six digits. A code works once, lasts ten minutes, and is dropped after five wrong guesses. Paired devices are listed in Settings, where you can forget one. Each screen keeps its own hallway display and quiet hours settings, so a phone never turns into a hallway display.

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

Signed in to an account, all of these work anywhere with nothing more to set up. The website's [download page](https://ijacab.github.io/Lifeboard/download/) (also linked from Settings) shows the steps for whichever device opens it.

- **iPhone and iPad.** Open the site in Safari, tap **Share**, then **Add to Home Screen**. It opens full screen with its own icon, works offline, can send alerts (iOS 16.4 or later), and is always the newest version. A native App Store app isn't possible without Apple's US$99 a year developer programme, and the Home Screen version does everything it would.
- **The Android app.** Download it on the phone from the download page and open it. Android asks once to allow installs from your browser; Play Protect may say it doesn't know the developer, since it isn't on the Play Store (**Install anyway**). On first launch it asks you to sign in to your account (or to connect to a hub: give its address, `lifeboard.local:8080` at home or the Tailscale address, then the pairing code). Voice uses Android's own on-device recogniser. On Android 12 and later it never sends audio anywhere, but it needs English downloaded for offline speech: open Settings, search for "offline speech", and add English.
- **A computer.** Open the site and sign in. Chrome and Edge can install it as an app (the install button in the address bar); Safari on a Mac has File → **Add to Dock**.
- **With a home hub instead,** open the hub's address in the phone's browser (the Tailscale `https://` one works everywhere), pair with the code from the hallway screen, and use **Add to Home screen**. Voice works there if the hub has the speech model.

### Updates

Every copy of the app follows the website, so a change pushed to `main` reaches all of them:

- **The website, and the Home Screen app on iPhone or a computer,** keep a copy for offline use in a service worker (`vite-plugin-pwa`). Each new deploy is fetched in the background and switched to the next time the app is put away, or at once from the "new version" note's **Restart**.
- **The Android app** updates its website part by itself (`@capgo/capacitor-updater`, with its own cloud switched off: nothing goes to Capgo). Each deploy publishes `download/web.json`, the site's files with their SHA-256 hashes (`scripts/web-release.mjs`); the app downloads only the files it doesn't already have, from the website, and switches to them when it's next in the background. If an update fails to start, it rolls back.
- When the Android app's own code changes (anything under `android/`, `capacitor.config.ts`, `public/runners/`, or a Capacitor plugin's version: `scripts/native-hash.mjs`), a website update isn't enough. The app says so once the matching APK is on the website (if a deploy's Android build failed, it waits for the next one rather than offer the old APK), and **Update** downloads it and opens Android's installer (Android asks once to allow installs from Lifeboard). Settings shows the same under **This app**.

The APK on the website is signed with Lifeboard's own key, so only those builds can install over it. The app checks a downloaded APK before opening the installer: it must come from the website the app was built for, without a redirect, be a newer Lifeboard (the same package), and on Android 9 and later be signed with the same key. In this repository the build fails rather than sign with the debug key, and fails if the certificate isn't the one in the `APK_CERT_SHA256` repository variable, once that's set (copy it from a build's summary). The app keeps nothing in phone backups: signing in brings the lists back. The Android build makes the key the first time (`scripts/signing-key.mjs`) and keeps it in a Cloudflare D1 database of its own, `lifeboard-build`, which no Worker is bound to; it reaches it with the same Cloudflare secrets as the service. Each build prints the certificate's SHA-256 in its summary, and the download page shows it. Don't delete that database: a new key would mean every phone uninstalling the app once more. Builds without the Cloudflare secrets (a fork, or `./gradlew` on your own machine) use the public debug key in `android/app/debug.keystore`. Apps installed before December 2026 were signed with that debug key, so they need uninstalling once (after signing in, so nothing's lost) and installing afresh.

To build it yourself you need Android Studio (or its SDK) and JDK 21: `npm run android`, then `cd android && ./gradlew assembleDebug`. Each deploy of the site builds it afresh (see `.github/workflows/android.yml`, which `deploy.yml` runs). To build one without deploying, run **Android app** from the **Actions** tab and download it from that run's **Artifacts**.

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

Accounts switch themselves on: the first deploy makes the key that encrypts what they keep (`DATA_KEY`, 32 random bytes, put straight into the Worker's secrets and never shown), and later deploys leave it be. Don't delete or change it, or everything saved so far can no longer be read. See The admin, above, for `ADMIN_EMAIL`. Each home's lists live in a [Durable Object](https://developers.cloudflare.com/durable-objects/) (on SQLite storage, which the free plan includes), so the API token needs no more than step 3 gives it. Phone alerts switch themselves on the same way, with `VAPID_KEY` (the key push messages are signed with; changing it would stop every device's alerts until it's switched on again).

Coles specials need a ReefAPI key as well. Make a free account at [reefapi.com](https://reefapi.com/), copy the key from its dashboard, add it as a repository secret named `REEF_API_KEY`, and run **Neighbourhood service** again. Until then, Shopping says specials aren't switched on. The service never spends more than 60 searches a day, or 20 for one address.

To try it on your own machine with no account: `cd neighbourhood && npm install`, put keys for accounts and alerts in `neighbourhood/.dev.vars` (`echo "DATA_KEY=$(node ../scripts/make-key.mjs DATA_KEY)" > .dev.vars; echo "VAPID_KEY='$(node ../scripts/make-key.mjs VAPID_KEY)'" >> .dev.vars`), `npm run dev`, then open the app with `?hood=http://localhost:8787` (remembered after that; `?hood=` forgets it).

### Security

The workflows are set up so that something pushed to the repository can't easily reach the Cloudflare secrets (which deploy the service and hold the app's signing key):

- Only pushes to `main` and runs started by hand run anything. Nothing runs for pull requests or forks, and nothing that holds a secret runs for other branches.
- The jobs that use the Cloudflare secrets run in an environment called `production`. Limit it to `main` once: **Settings → Environments → production → Deployment branches and tags → Selected branches and tags → Add rule `main`**. Then move the secrets into it: add `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `REEF_API_KEY` and `ADMIN_EMAIL` under **Environment secrets** there, and delete them from **Settings → Secrets and variables → Actions → Repository secrets**. After that a workflow on any other branch gets no secrets, even if it's been rewritten. (The environment appears after the first run that uses it.)
- Each workflow's token can only read the code; only the step that publishes the site can publish it.
- Actions are pinned to exact commits (with the version in a comment), so a moved tag can't change what runs.
- `npm ci --ignore-scripts`: packages' install scripts never run in CI, so a bad package can't use one to read the secrets. Nothing here needs them (`@capacitor/background-runner`'s only edits `android/app/build.gradle`, and that change is already committed).
- Keep the Cloudflare token to what step 3 gives it, and turn on two-factor sign-in for GitHub and Cloudflare.

## How it's built

- `src/iso`: true isometric projection, plus primitives (faces, boxes and flat decals laid on walls and floors) that take each room's light.
- `src/scene`: the apartment. `geometry.ts` lays out the two floors, the upper one set back one room behind and above the lower, so the open dollhouse view hides nothing. `Tower.tsx` draws the building, the city and the mountains around it. Each room is its own component. `Scene.tsx` draws them back to front and glides the camera to the room you open.
- `src/data`: state and its reducer, dates, the calendar source, daylight, and weather. `commands.ts` understands a spoken or typed sentence. `game.ts` keeps the points inside the reducer, so every device and the hub agree on them; `catalogue.ts` lists what they buy.
- `src/data/sync.ts`, `src/data/hub.ts`, `src/data/cloud.ts`, `src/data/store.tsx`: keeping in step with the home hub, or with an account's home on the service; both speak the same messages (`protocol.ts`). A change shows at once and is held until it's confirmed; the view is always the confirmed state with the unconfirmed changes on top, so every device ends up the same. Each change carries the time zone it was made in, so "done today" means the same day wherever it's applied.
- `android`: the Android app, a Capacitor shell around the same build, with a small plugin (`LocalSpeechPlugin.java`) for on-device speech.
- `server`: the home hub. `core.ts` applies changes with the app's own reducer and numbers them; `disk.ts` keeps the files; `hub.ts` serves the app, pairs devices and passes changes on over a WebSocket.
- `neighbourhood/src/cloud.ts`, `home.ts`, `seal.ts`: accounts. `cloud.ts` signs devices in and out and handles invites; `home.ts` is a home's Durable Object, the hub's `core.ts` in the cloud, saving its state encrypted; `seal.ts` makes the encryption and HMAC keys from `DATA_KEY`. `src/sheets/Account.tsx` is the app's side.
- `neighbourhood`: the neighbourhood service. `service.ts` handles requests against a small store, kept in D1 (`d1.ts`) when deployed and in memory (`memory.ts`) for the tests. Each flat's secret is kept only as a hash, and only names, bought things, levels and avatar looks are accepted. `src/data/neighbourhood.ts` is the app's side; `src/scene/Neighbours.tsx` places friends' flats in the city. `specials.ts` looks up Coles specials through ReefAPI and keeps each answer until the next check, under a hash of the words and postcode; `src/data/specials.ts` decides which products are what you meant, and `public/runners/specials.js` is the Android app's background check (`src/notify.ts` keeps it told what to look for).
- `src/scene/Avatar.tsx`, `avatarSpot.ts`, `src/data/look.ts`, `src/data/visits.ts`: you and your visitors: how they look, where they are, and when friends drop by.
- `src/scene/usePixelArt.ts`, `pixelate.ts`, `pixelWorker.ts`: the pixel art. A snapshot of the scene's SVG is turned into pixel art in a worker and shown on a canvas behind the SVG's text, moved and scaled to follow the camera until the next snapshot.
- `src/sheets`: the panel each room opens.
- `src/voice`: the voice panel, what each command does (`outcome.ts`), and listening (`recognize.ts`, with Moonshine in `asr.worker.ts`).

# Lifeboard

A two-storey apartment at the top of a city tower that keeps your day. Each room is a part of your life you can step into:

| Room | Key | What it holds | What it shows from outside |
| --- | --- | --- | --- |
| Study | `1` | Tasks: overdue, today, coming up, whenever, done; tasks can repeat (daily, weekdays, weekly, fortnightly, monthly, or chosen days) | A note on the cork board for each thing to do, red-pinned when it's overdue |
| Kitchen | `2` | Calendar (month view, plans for each day) and the shopping list, grouped by aisle | Today on the fridge calendar, the next plan on the letter board, the list on the fridge and a tote bag that fills up |
| Terrace | `3` | Weather: UV and sun protection times, feels like, wind, rain, the day ahead, the next hours, the week | The thermometer, the washing out to dry, and the weather itself falling on it |
| Living room | `4` | Settings: the hallway display and its quiet hours, units, clock, lamps, backups | The clock on the wall |
| Bedroom | `5` | Korean: today's word with an example, a quick review, the last two weeks | Today's word brushed on the scroll |

The apartment follows the real world. The sky, sun and moon move with your local sunrise and sunset, and the weather outside (rain, snow, fog, storms) is the weather where you are. Lamps come on at dusk and on grey days. Switch one by hand and it stays that way until the light changes. The cat moves around the flat with the time and the weather. Pet it, or finish a task, and it's pleased.

On a tablet or anything bigger, a card beside the flat shows the time, today's Korean word, the weather with the UV index first, the next plan, the things most worth doing (overdue first, then today, then by date) and what's on the shopping list. Tap the circle to tick one off; tap again straight away to undo.

Everything you write stays in your browser's local storage. Nothing is sent anywhere except the weather lookup, which uses [Open-Meteo](https://open-meteo.com/) and needs no account. Save a backup from the living room if it matters to you.

### UV

UV comes first: in a Melbourne summer it's the number most worth acting on. The card shows the day's peak in the Bureau of Meteorology's colours (low, moderate, high, very high, extreme) and SunSmart's sun protection times: from when the UV index first reaches 3 until it falls below 3 again, worked out between the forecast's hourly figures. After dark it shows tomorrow's.

### Korean

A word a day for a lower-intermediate learner: 422 everyday words and set phrases, each with a short example sentence in polite style. The commonest words come first, roughly following the National Institute of Korean Language's learner grades, starting from the day you first open this version. Mark a word **I know this one** and it's skipped from then on. **Review** runs through past words as flashcards, shakiest first (a simple Leitner box per word).

Words and examples can be read aloud by the device's own Korean voice. Android and iPhone have good offline ones; most Linux browsers, including Chromium on a Raspberry Pi, have none, and there the speaker buttons don't appear. In the Korean sheet's settings you can add a speaker button to the hallway card and have the word said when you open the sheet. Both are off to start with.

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

On a Raspberry Pi, open it full screen with `chromium-browser --kiosk --noerrdialogs --disable-session-crashed-bubble <address>?kiosk=1`.

Pushing to `main` builds the site and publishes it with GitHub Pages (see `.github/workflows/deploy.yml`). Turn Pages on in the repository settings with "GitHub Actions" as the source.

## How it's built

- `src/iso`: true isometric projection, plus primitives (faces, boxes and flat decals laid on walls and floors) that take each room's light.
- `src/scene`: the apartment. `geometry.ts` lays out the two floors, the upper one set back one room behind and above the lower, so the open dollhouse view hides nothing. `Tower.tsx` draws the building, the city and the mountains around it. Each room is its own component. `Scene.tsx` draws them back to front and glides the camera to the room you open.
- `src/data`: state and its reducer, dates, the calendar source, daylight, and weather.
- `src/sheets`: the panel each room opens.

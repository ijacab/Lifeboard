# Lifeboard

A two-storey apartment at the top of a city tower that keeps your day. Each room is a part of your life you can step into:

| Room | Key | What it holds | What it shows from outside |
| --- | --- | --- | --- |
| Study | `1` | Tasks: overdue, today, coming up, whenever, done | A note on the cork board for each thing to do, red-pinned when it's overdue |
| Kitchen | `2` | Calendar: month view, plans for each day | Today on the fridge calendar, the next plan on the letter board |
| Terrace | `3` | Weather: now, the next hours, the week, and the place | The thermometer, the washing out to dry, and the weather itself falling on it |
| Living room | `4` | Units, clock, lamps, backups | The clock on the wall |
| Bedroom | `5` | The hallway display and its quiet hours | The bedside clock |

The apartment follows the real world. The sky, sun and moon move with your local sunrise and sunset, and the weather outside (rain, snow, fog, storms) is the weather where you are. Lamps come on at dusk and on grey days. Switch one by hand and it stays that way until the light changes. The cat moves around the flat with the time and the weather. Pet it, or finish a task, and it's pleased.

On a tablet or anything bigger, a card beside the flat shows the time, the weather, the next plan and the five things most worth doing (overdue first, then today, then by date). Tap the circle to tick one off; tap again straight away to undo.

Everything you write stays in your browser's local storage. Nothing is sent anywhere except the weather lookup, which uses [Open-Meteo](https://open-meteo.com/) and needs no account. Save a backup from the living room if it matters to you.

## Running it

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

To see the apartment in any weather or at any hour, add `?weather=snow&time=21:00` to the address. The weather can be `clear`, `partly`, `cloudy`, `fog`, `drizzle`, `rain`, `snow` or `storm`.

### On a hallway screen

Turn on **Use as a hallway display** in the bedroom (or add `?kiosk=1` to the address). The glance card stays up on any size of screen, so the time, the next plan, what's left to do and the weather are always there in large type, and it turns to a dusk card after dark. The room buttons fade after 20 seconds without a touch; the first tap only wakes the screen. Everything drifts a few pixels over a couple of hours so nothing burns into the panel, and the screen dims during quiet hours (23:00 to 06:30 unless you change them). It also runs in low-power mode, which suits a Raspberry Pi: fewer gradients and blends, no idle animation, and lighter rain. Add `?lowpower=0` to turn that off, or `?lowpower=1` to use it without the hallway display.

On a Raspberry Pi, open it full screen with `chromium-browser --kiosk --noerrdialogs --disable-session-crashed-bubble <address>?kiosk=1`.

Pushing to `main` builds the site and publishes it with GitHub Pages (see `.github/workflows/deploy.yml`). Turn Pages on in the repository settings with "GitHub Actions" as the source.

## How it's built

- `src/iso`: true isometric projection, plus primitives (faces, boxes and flat decals laid on walls and floors) that take each room's light.
- `src/scene`: the apartment. `geometry.ts` lays out the two floors, the upper one set back one room behind and above the lower, so the open dollhouse view hides nothing. `Tower.tsx` draws the building, the city and the mountains around it. Each room is its own component. `Scene.tsx` draws them back to front and glides the camera to the room you open.
- `src/data`: state and its reducer, dates, the calendar source, daylight, and weather.
- `src/sheets`: the panel each room opens.

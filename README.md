# Lifeboard

A small apartment at the top of a city tower that keeps your day. Each room is a part of your life you can step into:

| Room | Key | What it holds | What it shows from outside |
| --- | --- | --- | --- |
| Study | `1` | Tasks: overdue, today, coming up, whenever, done | A note on the cork board for each thing to do |
| Kitchen | `2` | Calendar: month view, plans for each day | Today on the fridge calendar, the next plan on the letter board |
| Balcony | `3` | Weather: now, the next hours, the week, and the place | The thermometer, and the weather itself falling on it |
| Living room | `4` | Units, clock, lamps, backups | The clock on the wall |

The apartment follows the real world. The sky, sun and moon move with your local sunrise and sunset, and the weather outside (rain, snow, fog, storms) is the weather where you are. Lamps come on at dusk and on grey days. Switch one by hand and it stays that way until the light changes. The cat moves around the flat with the time and the weather. Pet it, or finish a task, and it's pleased.

Everything you write stays in your browser's local storage. Nothing is sent anywhere except the weather lookup, which uses [Open-Meteo](https://open-meteo.com/) and needs no account. Save a backup from the living room if it matters to you.

## Running it

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

To see the apartment in any weather or at any hour, add `?weather=snow&time=21:00` to the address. The weather can be `clear`, `partly`, `cloudy`, `fog`, `drizzle`, `rain`, `snow` or `storm`.

Pushing to `main` builds the site and publishes it with GitHub Pages (see `.github/workflows/deploy.yml`). Turn Pages on in the repository settings with "GitHub Actions" as the source.

## How it's built

- `src/iso`: true isometric projection, plus primitives (faces, boxes and flat decals laid on walls and floors) that take each room's light.
- `src/scene`: the apartment. `geometry.ts` lays out the duplex: the lower floor in front, the upper floor set back above it, so the open dollhouse view hides nothing. `Tower.tsx` draws the building, the city and the mountains around it. Each room is its own component. `Scene.tsx` draws them back to front and glides the camera to the room you open.
- `src/data`: state and its reducer, dates, the calendar source, daylight, and weather.
- `src/sheets`: the panel each room opens.

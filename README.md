# Six Degrees of Kendrick

Find the shortest chain of musical collaborations between Kendrick Lamar and
another artist. Search by name, browse autocomplete suggestions, or try a random artist.

[Visit the website](https://sixdegreesofkendrick.com/)

## Demo

![App demo showing autocomplete, an artist search, and random selection](docs/demo.gif)

[Watch or download the MP4](docs/demo.mp4) or [view a static screenshot](docs/demo-poster.png).
Recorded locally using the saved dataset. Players load automatically; playback is not started.

## Run Locally

Requires **Node.js 22.19 or newer** and npm.

```sh
npm ci
npm run dev
```

Open [localhost:8787](http://localhost:8787). No API keys, Spotify account, Cloudflare
account, or database are needed. This builds the site once and previews it with
Wrangler; stop it and run it again after changing code or datasets.
The local preview is best viewed in Chrome or Firefox: the production headers upgrade
requests to HTTPS, which may break localhost in Safari (untested).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build the site and preview it locally |
| `npm test` | Run type checks, build, and regression tests |
| `npm run build` | Compile TypeScript, generate CSS, and write the site to `dist/` |

Cloudflare serves `dist/` as static files, with no server code. See
[deployment and dependency updates](docs/operations.md) before deploying.

## How It Works

The build loads saved artist and track data from `src/mocks/current_*.json`. A
breadth-first search from Kendrick finds every connected artist's shortest
collaboration path, and the build writes those paths to `paths.json`. The browser
downloads that file once, then does search, autocomplete and random itself, using
plain JavaScript and Tailwind CSS. Each result has its own address to share, such as
`/?artist=Drake`.

Results reflect this dataset, not every collaboration on Spotify. Results
automatically show Spotify players without starting playback. Players near the
viewport load first using browser-native lazy loading, with reserved space to avoid
layout jumps. Embeds contact Spotify, so viewing results sends requests to Spotify
even if you do not press play. They require internet access and may be blocked by
privacy extensions.

## Project Layout

- `src/`: browser UI, site build, graph logic, and saved datasets.
- `public/`: favicon and the response headers Cloudflare sends.
- `test/`: graph, search, artist link, build output and config regression tests.
- `wrangler.jsonc`: Cloudflare hosting configuration.
- `maintenance/`: optional Spotify/Supabase data tools with separate dependencies.
- `docs/`: demo files and operational notes.

To collect or update data, follow the [maintenance guide](maintenance/README.md).
Those tools need their own credentials and are not needed to run the website.

## Credits

Built by [Rishabh Tyagi](https://www.rishtyagi.com), inspired by six degrees of
separation. Data collection uses the [Spotify Web API](https://developer.spotify.com/documentation/web-api)
and [Spotify TypeScript SDK](https://github.com/spotify/spotify-web-api-ts-sdk).

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Yggster generates a printable, Hitster-style music trivia card deck. The
pipeline: Claude picks a list of songs -> a music provider resolves each song
to a scannable streaming link -> the tool renders double-sided SVG sheets
(song info on one side, QR code on the back) sized to line up when printed
front/back and cut into cards.

Lives at `~/Yggdrasil/Projects/ygg-games/Yggster` (public repo mozabes/ygg-ster). Parent maps:
`~/Yggdrasil/CLAUDE.md` and `../CLAUDE.md`. Hosting (nginx vhost, systemd units for the
game-server and redirect server) is in `~/Yggdrasil/Projects/ygg-platform`, which hardcodes
this path.

## Commands

```
npm run cli -- <command>       # run a CLI command via tsx (no build needed)
npm run cli -- run             # full pipeline: generate-list -> enrich -> build-cards
npm run cli -- generate-list   # Claude picks songs -> <pack>/songs.json
npm run cli -- enrich          # resolve songs to links via provider -> <pack>/enriched.json
npm run cli -- build-cards     # render SVG sheets -> <pack>/cards/page-NN-{info,qr}.svg
npm run cli -- <command> --help  # per-command options (-c/--config, -i/--in, -o/--out(-dir))

npm run server -- <redirect-map.json>   # serve QR redirect links (only if deck.redirect is set)
npm run build       # tsc -> dist/
npm run typecheck   # tsc --noEmit
```

There is no test suite or linter configured.

Every command takes `-c/--config <path>` pointing at a pack's config file
(default: `decks/base/deck.json`); `--in`/`--out`/`--out-dir` default to
living alongside that config in the same pack folder (see "Packs" below).
`.env` holds per-provider API keys, copied from `.env.example`.

### Packs

Each expansion/variant of the deck is a folder under `decks/`, containing
just a `deck.json` (deck name/count/decade range/prompt/provider, plus print
`layout`) — `generate-list`/`enrich`/`build-cards` write `songs.json`,
`enriched.json`, and `cards/` into that same folder, so a pack is fully
self-contained and disposable. Current packs: `base` (all decades/genres,
US-mainstream, largest card count), `jam-folk-rock`, `hiphop-soul-gospel`,
`jazz-funk-blues`, and `2000s-today` (all genres, recent era only, spread
year-by-year rather than decade-by-decade). To add a pack, copy an existing
folder and edit its `deck.json` — no code changes needed.

## Architecture

Three-stage pipeline, each stage is a CLI command and each reads/writes a JSON
file so stages can be run independently and inspected between steps:

1. **`generate-list`** (`src/commands/generateList.ts` + `src/lib/anthropic.ts`) —
   calls Claude with a forced tool call (`return_song_list`) in batches of up
   to 40, dedupes against songs already chosen (title+artist key), and retries
   batches (up to `MAX_ATTEMPTS`) until `deck.count` unique songs are reached.
   `src/lib/slug.ts` then assigns each song a stable `id` (slugified
   `artist-title`, deduped with a numeric suffix) — this id is the only stable
   handle used to reference a card across the rest of the pipeline (also used
   as the QR redirect key).

2. **`enrich`** (`src/commands/enrich.ts`) — resolves each song to a URL via
   whichever `MusicProvider` is configured. Providers live in
   `src/lib/providers/` and share the `MusicProvider` interface
   (`resolve(song) -> { url, matchedTitle?, matchedArtist? }`), registered in
   `src/lib/providers/index.ts`. A song that fails to resolve gets `url: null`
   rather than aborting the run — unresolved songs are logged and left for
   manual review before printing (the `build-cards` step and its "NO LINK
   FOUND" placeholder card handle that case explicitly).

   - `youtube-music` (default): no public search API exists for
     music.youtube.com, so this calls the same internal InnerTube endpoint the
     web client itself uses, filtering results to the "Song" category (not
     "Video") since arbitrary YouTube video IDs mostly aren't in the Music
     catalog and fail to play there. `WEB_REMIX_INNERTUBE_KEY` in
     `youtube.ts` is a public, non-secret key the web client ships in its own
     page source, not a leaked credential.
   - `youtube`: the real, public YouTube Data API `search` endpoint. Needs
     `YOUTUBE_API_KEY`.
   - `spotify`: client-credentials OAuth flow (`SPOTIFY_CLIENT_ID/SECRET`).
     Note the comment in `spotify.ts` — Spotify's Developer Policy prohibits
     building trivia games with their API, so this provider is present for
     reference but not the recommended default.
   - `apple-music`: signs its own ES256 MusicKit developer JWT from a private
     key file (`APPLE_MUSIC_TEAM_ID/KEY_ID/PRIVATE_KEY_PATH`), then hits the
     Apple Music catalog search API.

   Adding a provider = new file in `src/lib/providers/` + register in
   `index.ts` + add to `ProviderName` in `src/types.ts`.

3. **`build-cards`** (`src/commands/buildCards.ts` + `src/lib/layout.ts`) —
   renders one info sheet + one QR sheet per page of cards. The core trick is
   `mirroredPosition()` in `layout.ts`: the QR sheet places each card's back
   at a mirrored grid position (columns flipped for `flipAxis: "long-edge"`,
   rows flipped for `"short-edge"`) so that after physical duplex printing and
   cutting, each card's back lines up with its front. Getting `flipAxis`
   backwards is the classic failure mode — see the README's printing section.
   `src/lib/qr.ts` generates the QR code as raw SVG path data (via the
   `qrcode` package's `.create()`, not its SVG renderer) so it can be embedded
   directly inside the page's `<svg>` rather than nested as its own document.

   If `deck.redirect.baseUrl` is set, QR codes encode
   `<baseUrl>/r/<song.id>` instead of the provider URL directly, and
   `build-cards` also writes `redirect-map.json` (id -> real URL). This
   indirection exists so a printed deck's QR codes keep working even if a
   provider link later goes dead — you edit the map instead of reprinting.
   `src/server/redirectServer.ts` is a minimal standalone HTTP server that
   reads that JSON map and 302s `/r/<id>` to the stored URL; it reloads the
   map only on process restart.

Everything is plain Node/TypeScript (ESM, `NodeNext` module resolution) run
directly via `tsx`; `npm run build` only matters for producing the `dist/`
binary declared in `package.json`'s `bin`.

## Web game (`game-server/`, `game-client/`)

Separate npm packages, each with its own `node_modules`; not part of the CLI build.

- `game-server/src/index.ts`: `ws` room server on `PORT` (default **8788**; 8787 belongs to
  the redirect server). `HOST` unset = all interfaces (dev); production sets `127.0.0.1`.
  Rooms are in memory. `packs.ts` reads `../decks/*/enriched.json` relative to its cwd, so
  it must run from `game-server/`.
- `game-client/`: Vite + React, dev port 8000. `src/ws.ts` connects to `VITE_WS_PORT` (or
  8788 in dev), else same-origin `/ws` (nginx proxies it).

# Yggster

Generate a printable, Hitster-style music card deck: Claude picks the songs,
a music provider resolves each one to a scannable link, and the tool renders
double-sided SVG sheets (song info on one side, QR code on the other) that
line up when printed front/back and cut into cards.

Lives at `~/Yggdrasil/Projects/ygg-games/Yggster` ([mozabes/ygg-ster](https://github.com/mozabes/ygg-ster)).
Hosted at `ygg-ster.mikeobrien.io` by `~/Yggdrasil/Projects/ygg-platform`.

## Setup

```
npm install
cp .env.example .env   # fill in the keys for whichever provider(s) you use
```

Each pack lives in its own folder under `decks/`, e.g. `decks/base/deck.json`.
Edit that file to set the deck name, song count, decade range, any extra
guidance for Claude ("include Fleetwood Mac", "keep it mainstream", etc.),
which provider to resolve links against, and the print layout. To make a new
pack, copy an existing folder and adjust its `deck.json`.

## Providers

Set `deck.provider` in the pack's `deck.json` (or override with `--provider`
on the `enrich` command) to one of:

- `youtube-music` (default) — links to `music.youtube.com`. Needs `YOUTUBE_API_KEY`.
- `youtube` — same search, links to `www.youtube.com` instead.
- `spotify` — needs `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` (client-credentials flow, no user login).
- `apple-music` — needs a MusicKit private key: `APPLE_MUSIC_TEAM_ID`, `APPLE_MUSIC_KEY_ID`, `APPLE_MUSIC_PRIVATE_KEY_PATH`.

Adding a new provider is just a new file in `src/lib/providers/` implementing
the `MusicProvider` interface (`resolve(song) -> { url, matchedTitle?, matchedArtist? }`),
registered in `src/lib/providers/index.ts`.

## Usage

Every command takes `-c/--config <path>` pointing at a pack's `deck.json`
(default: `decks/base/deck.json`). Input/output files default to living
alongside that config, in the same pack folder.

Run the full pipeline for a pack:

```
npm run cli -- run                                    # decks/base/*
npm run cli -- run -c decks/jam-folk-rock/deck.json   # any other pack
```

Or step by step (useful for reviewing the song list or unresolved links before
spending time on the render step):

```
npm run cli -- generate-list -c decks/base/deck.json   # -> decks/base/songs.json
npm run cli -- enrich        -c decks/base/deck.json   # -> decks/base/enriched.json
npm run cli -- build-cards   -c decks/base/deck.json   # -> decks/base/cards/page-NN-{info,qr}.svg
```

`-i/--in` and `-o/--out` (or `--out-dir`) still let you override any of those
paths individually — run any command with `--help` for details.

## Printing

For each page pair, print `page-NN-info.svg`, flip the paper over, then print
the matching `page-NN-qr.svg` on the back. `layout.flipAxis` in the pack's
`deck.json` controls how card positions are mirrored on the back sheet so
they land behind the correct front card:

- `long-edge` (default) — matches most printers' duplex default for portrait
  pages; back-sheet columns are mirrored left/right.
- `short-edge` — back-sheet rows are mirrored top/bottom instead.

If your printed cards come out misaligned, your printer is flipping the
opposite way you expected — switch `flipAxis` and reprint the QR sheet.

`layout` also controls page size (`letter`/`a4`), grid `columns`/`rows`, and
margins/gutter (inches), so you can fit as many cards per sheet as your
printer's margins allow.

## Web game

Besides the printable deck there is a browser version of the game, playable on phones:

- `game-server/` — WebSocket room server (`ws`), port **8788**. Reads packs straight from
  `../decks/*/enriched.json`, so a pack must have been run through `enrich` to be playable.
- `game-client/` — Vite + React client, port **8000** (binds the LAN for phone testing).

```
cd game-server && npm install && npm run dev    # :8788
cd game-client && npm install && npm run dev    # :8000, connects to :8788 in dev
```

In production the client is built same-origin and connects to `wss://<host>/ws`, which nginx
proxies to the game-server; the QR redirect server (`npm run server`, port **8787**) answers
`/r/<id>`. Both servers bind `127.0.0.1` there via `HOST`. The systemd units and nginx vhost
live in ygg-platform.

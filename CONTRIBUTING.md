# Contributing

Thanks for your interest in `yggster`!

This is a personal project I build for myself. It scratches my own itches, follows my own opinions, and ships on my own timeline — which is to say, whenever I feel like it.

## Filing Issues

Absolutely feel free to open an issue. I might fix it. I might read it and think "hm, interesting" and then close the tab. I might not see it for six months. There is no SLA. There is no support contract. There is only me, a cup of coffee, and whatever I feel like working on that evening.

That said, a good bug report with a clear reproduction is genuinely appreciated and dramatically increases the odds that something actually happens. Include the command you ran and the pack's `deck.json`. Never paste your `.env` or API keys.

## Pull Requests

PRs are welcome in the same way that unsolicited advice is welcome: with cautious optimism and no guarantees.

If you want to fix a bug or add something, go for it. Just know that I may:

- Merge it immediately because it's exactly what I wanted
- Leave it open for an indeterminate amount of time while I think about it
- Close it because it conflicts with a direction I haven't documented anywhere
- Rewrite it completely and then merge it while feeling only slightly guilty

To maximize your chances of success:

1. **Open an issue first** for anything non-trivial. A quick "hey, I want to add X" saves everyone time.
2. **Keep it focused.** One thing per PR. A PR that fixes a bug AND redesigns the cards AND adds a new feature is a PR that sits open forever.
3. **Match the existing style.** TypeScript and npm.
4. **New decks are just folders.** Copy one in `decks/` and edit its `deck.json`; no code needed.
5. **New music providers** are one file in `src/lib/providers/` implementing `MusicProvider`, registered in its `index.ts`.
6. **Check the print layout.** If you change card rendering, make sure fronts and backs still line up.
7. **Run the checks.**

   ```bash
   npm run typecheck
   npm run build
   ```

## Expectations

None. Genuinely. This is not a community project. There is no milestone, no Discord, no office hours. It's a card deck generator I made because I wanted one.

If it's useful to you, wonderful. If you improve it and I merge your contribution, even better. If I never respond to your issue — nothing personal, I promise.

Good luck out there.

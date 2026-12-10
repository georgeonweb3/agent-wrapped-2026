# Agent Wrapped 2026

**Your year of building with AI, wrapped.** Point it at any GitHub account and
twelve months of commits, ships and receipts become a tap-through story that
ends on one card you can post.

Built for **Hackyard Yard #8 — "Wrapped"** (build window Mon Dec 7 → Fri
Dec 11, 2026). This repo was created after the 18:00 UTC kickoff and every
line of code was written inside the window.

**Live preview:** https://georgeonweb3.github.io/agent-wrapped-2026/ —
type your GitHub username, or open `?u=<username>` to regenerate anyone's
story live.

## What it runs on (real data only)

- **Live GitHub data.** Type any GitHub username and the app fetches that
  account's public 2026 activity straight from the GitHub REST API in your
  browser: profile, repositories, language bytes, and commit search
  (`author:<user> author-date:2026-01-01..2026-12-31`). Nothing is hard-coded
  per user and nothing is uploaded — there is no backend and no API key.
- **Your receipts.** GitHub cannot see bounties, bug reports, grants or
  off-platform wins, so you can import them as a JSON or CSV file
  (`date`, `title`, `type`, optional `amount` and `link`). The file is parsed
  locally in your browser and never leaves your device. A ready-made example
  with real 2026 receipts ships in [`public/sample-receipts.json`](public/sample-receipts.json).
- **Bundled sample snapshot.** So the story works instantly (and survives
  GitHub's unauthenticated rate limit), the app bundles a dated snapshot of
  [@georgeonweb3](https://github.com/georgeonweb3)'s real public data plus his
  receipts file. It is labelled as a sample snapshot wherever it appears, and
  any username you type replaces it with a live fetch.

Commit-derived screens (heatmap, shipping hours, streaks) are computed from
up to the latest 500 commits returned by GitHub commit search; the headline
commit total always uses the search API's full `total_count`. When sampling
applies, the story says so on screen.

## The story

1. **Your 2026 in one number** — total commits, animated, with repos touched.
2. **Your stack** — languages by bytes of code across your biggest repos.
3. **Your rhythm** — 52-week ship heatmap, longest streak, peak shipping hour.
4. **Your biggest ship** — the repo your year orbited.
5. **Your receipts** — the wins wall, from your imported file.
6. **Your builder persona** — a deterministic verdict computed from your
   commit hours, streaks and language mix (unit-tested, never random).
7. **The card** — one postable summary card: download the PNG, copy the
   share text, or share the link (`?u=<username>` regenerates the story live).

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # unit tests (receipts parser, aggregations, persona engine, card)
npm run build   # production build into dist/
```

Stack: Vite + TypeScript + vanilla DOM/canvas. No framework, no tracking, no
keys. Original design and code — no year-in-review branding from any other
company is used or imitated.

## Model declaration

Declared at submission time on the Hackyard yard page, per Yard #8 rules.

## License

MIT — see [LICENSE](LICENSE).

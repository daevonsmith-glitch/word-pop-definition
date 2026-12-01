# Word Pop: Definition – online server

The Cloudflare Worker that runs online games: matchmaking for 1 on 1, 2 on 2 and up to 4, and private games with a 5-letter code.

- `src/game.js` – the rules (word choice, answers, scores, misses, winning, matchmaking)
- `src/index.js` – connects the rules to Cloudflare (one Durable Object per game, one for matchmaking)
- `src/words.js` – the 1,200 words used in online games (a copy of the game's list)
- `wrangler.toml` – Cloudflare settings (free plan: SQLite-backed Durable Objects)

Setup steps are in the main `README.md`, section 4.

In online games the server picks every word and its choices and sends them to all the phones, so everyone sees exactly the same thing. To change the online word list, edit `src/words.js`. The list inside the game is only used for Solo, Battle and Teams.

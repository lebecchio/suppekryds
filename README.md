# Suppekryds

Football tic-tac-toe for the Danish Superliga, two players on one phone. See SPEC.md.

    python3 -m http.server 8791 -d docs     # play at http://localhost:8791
    node --test test/*.test.js              # tests
    python3 data/build.py --refresh         # new data after a transfer window

Club badges: `python3 data/logos.py`, then run the build again. They are the clubs' trademarks.
Each summer, update `CURRENT` in `data/build.py` with the season's 12 clubs.
Without `--refresh`, the build reuses the downloads in `data/raw/`.
Wikidata requests are spaced 65 seconds apart, so a refresh takes a few minutes.

To publish: push to `main`. GitHub Pages serves `docs/` at https://suppekryds.app.
After changing files in `docs/`, raise the cache version in `docs/sw.js` so phones pick up the change.

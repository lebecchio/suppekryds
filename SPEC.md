# Suppekryds: spec

A football trivia tic-tac-toe for the Danish Superliga. Private use with friends.

## Game
- Two players take turns on one phone. No online play, accounts or server.
- Danish interface. Web app, added to the home screen, works offline.
- Random 3x3 grid. With "Med lande" on (default), every grid has one or two countries, on the same side.
  With it off, clubs only.
- A player picks a square and answers through autocomplete.
- A wrong answer shows a red message, without revealing the player's clubs, and loses the turn. A footballer can be used more than once. No stealing.
- Optional 30-second timer.
- "Pas" button skips a turn. Only players in the list can be answered.
- "We accept it" button overrides a rejection for that turn only.
- "Give up" shows sample answers. A full board is a draw.
- Running score across rematches. "Nyt spil" on the start screen begins at 0-0. "New grid" button. No difficulty levels.
- Start screen with "Nyt spil", the rules and settings: clubs and countries can be switched off,
  with a preset for this season's Superliga clubs.
- Player eligibility is unchanged by the settings; only the grid is.
- Synthesised sounds (right, wrong, full-time whistle) with a "Lyd" toggle.
- 8-bit football style: pixel font (bundled, OFL), dribbling player, referee cards, goal celebration.
- Club badges (from Wikipedia, via `data/logos.py`) with the name underneath, flags for nationalities. Own name (not "Tiki Taka Toe").

## Rules for answers
- At least one senior first-team appearance, loans included, youth spells excluded.
  Where appearance data is missing, a registered senior spell counts.
- Players active from 2000 onwards. All their clubs count, including earlier spells.
- Clubs that have played in the Superliga since 2000, big clubs picked more often.
- Every square has at least 3 valid answers (tune after playtesting).

## Autocomplete
- Names only. Birth year shown only when two players share a name.
- "Brondby" matches "Brøndby" (same for æ, å, accents).

## Data
- `data/build.py`, rerun after each transfer window, merges
  transfermarkt-datasets (appearances from 2012) with Wikidata (CC0, older spells).
- No scraping of transfermarkt.com.

## Hosting
- GitHub Pages from `docs/` at https://suppekryds.app (domain and DNS at Cloudflare).

## Build order
1. Data, checked against known players (especially 2000-2012 and last summer's signings).
2. Grid generation, confirm enough good grids.
3. Game screen.
4. Offline, then publish.

Fallback: if pre-2012 coverage is poor, start the game at 2012.

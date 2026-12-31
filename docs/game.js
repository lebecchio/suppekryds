// Game rules. No DOM here, so it runs under Node for tests.
(function (root) {
  const MIN_ANSWERS = 3;
  const TWO_COUNTRIES = 0.35;
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

  const norm = s => s.toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae").replace(/å/g, "a")
    .normalize("NFKD").replace(/[^a-z0-9 -]/g, "").replace(/-/g, " ");

  const has = (player, cat) => cat.type === "club" ? player[2].includes(cat.id) : player[3].includes(cat.id);

  function create(data, random = Math.random) {
    const names = data.players.map(p => norm(p[0]));
    const shared = new Set(names.filter((n, i) => names.indexOf(n) !== i));
    const nations = [...new Set(data.players.flatMap(p => p[3]))];

    const memo = new Map();
    function answers(row, col) {
      const key = row.type + row.id + "|" + col.type + col.id;
      if (!memo.has(key)) memo.set(key, data.players.reduce(
        (out, p, i) => (has(p, row) && has(p, col) ? (out.push(i), out) : out), []));
      return memo.get(key);
    }

    function pick(items, weight) {
      let r = random() * items.reduce((sum, x) => sum + weight(x), 0);
      return items.find(x => (r -= weight(x)) < 0) ?? items[items.length - 1];
    }

    // clubs and countries limit what may appear. With countries on, a grid has one or two,
    // always on the same side so two never cross.
    function grid({ countries = true, clubs = data.clubs.map((c, id) => id), flags = nations } = {}) {
      const most = countries ? Math.min(flags.length, 2) : 0;
      // Decided up front: choosing per attempt would favour the easier club-only grids.
      let wanted = most === 2 && random() >= TWO_COUNTRIES ? 1 : most;
      // A narrow selection may not support that many countries, so step down.
      for (; wanted >= 0; wanted--) {
        const found = attempt(wanted, clubs, flags);
        if (found) return found;
      }
      throw new Error("No playable grid found");
    }

    // Countries are chosen first and clubs fitted to them, so that a country with few
    // suitable clubs still comes up.
    function attempt(wanted, clubs, flags) {
      for (let n = 0; n < (wanted ? 200 : 1); n++) {
        const left = [...flags];
        const chosen = Array.from({ length: wanted }, () =>
          ({ type: "nation", id: left.splice(Math.floor(random() * left.length), 1)[0] }));
        const suits = id => chosen.every(flag => answers(flag, { type: "club", id }).length >= MIN_ANSWERS);
        const opposite = wanted ? clubs.filter(suits) : clubs;
        if (opposite.length < 3 || clubs.length < 6 - wanted) continue;
        for (let tries = 0; tries < (wanted ? 100 : 3000); tries++) {
          const cols = draw(opposite, 3);
          const rest = draw(clubs.filter(id => !cols.some(c => c.id === id)), 3 - wanted);
          const mixed = [...chosen, ...rest].sort(() => random() - 0.5);
          if (mixed.every(r => cols.every(c => answers(r, c).length >= MIN_ANSWERS))) {
            return random() < 0.5 ? { rows: mixed, cols } : { rows: cols, cols: mixed };
          }
        }
      }
      return null;
    }

    // Distinct clubs, big ones more often.
    function draw(ids, count) {
      const pool = [...ids], out = [];
      while (out.length < count) {
        const id = pick(pool, x => data.clubs[x].weight ** 2);
        pool.splice(pool.indexOf(id), 1);
        out.push({ type: "club", id });
      }
      return out;
    }

    // Every typed word must start a word in the name, in any order.
    function search(query, limit = 8) {
      const words = norm(query).split(" ").filter(Boolean);
      if (words.join("").length < 2) return [];
      const hits = [];
      for (let i = 0; i < names.length; i++) {
        const parts = names[i].split(" ");
        if (words.every(w => parts.some(p => p.startsWith(w)))) hits.push(i);
      }
      const whole = i => words.filter(w => names[i].split(" ").includes(w)).length;
      return hits.sort((a, b) => whole(b) - whole(a)).slice(0, limit);
    }

    const label = i => {
      const [name, born] = data.players[i];
      return born && shared.has(names[i]) ? `${name} (${born})` : name;
    };

    const fits = (i, row, col) => has(data.players[i], row) && has(data.players[i], col);

    return { grid, answers, search, label, fits, nations };
  }

  const winner = board => {
    const line = LINES.find(([a, b, c]) => board[a] && board[a].mark === board[b]?.mark && board[a].mark === board[c]?.mark);
    return line ? { mark: board[line[0]].mark, line } : null;
  };

  const api = { create, winner, norm, MIN_ANSWERS };
  if (typeof module !== "undefined") module.exports = api; else root.Game = api;
})(this);

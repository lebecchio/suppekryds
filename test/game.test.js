const test = require("node:test");
const assert = require("node:assert");
global.window = {};
require("../docs/data.js");
const Game = require("../docs/game.js");
const data = window.DATA;
const game = Game.create(data);
const find = name => game.search(name)[0];
const club = name => ({ type: "club", id: data.clubs.findIndex(c => c.name === name) });

test("every grid is playable, with countries only when on", () => {
  for (const countries of [true, false]) {
    for (let n = 0; n < 500; n++) {
      const { rows, cols } = game.grid(countries);
      const cats = [...rows, ...cols];
      assert.strictEqual(new Set(cats.map(c => c.type + c.id)).size, 6);
      const inRows = rows.filter(c => c.type === "nation").length;
      const inCols = cols.filter(c => c.type === "nation").length;
      if (!countries) assert.strictEqual(inRows + inCols, 0);
      else assert.ok([1, 2].includes(inRows + inCols) && (!inRows || !inCols));
      for (const r of rows) for (const c of cols) assert.ok(game.answers(r, c).length >= Game.MIN_ANSWERS);
    }
  }
});

test("search ignores Danish letters and word order", () => {
  assert.strictEqual(data.players[find("jesper gronkjaer")][0], "Jesper Grønkjær");
  assert.match(data.players[find("rasmussen duncan")][0], /Duncan/);
  assert.deepStrictEqual(game.search("a"), []);
});

test("known careers", () => {
  assert.ok(game.fits(find("Grønkjær Jesper"), club("AaB"), club("F.C. København")));
  assert.ok(game.fits(find("Peter Møller"), club("Brøndby IF"), club("F.C. København")));
  assert.ok(!game.fits(find("Daniel Agger"), club("Brøndby IF"), club("F.C. København")));
});

test("winner finds lines", () => {
  const X = { mark: "X" }, O = { mark: "O" };
  assert.strictEqual(Game.winner([X, X, X, O, O, null, null, null, null]).mark, "X");
  assert.strictEqual(Game.winner([X, O, X, X, O, O, O, X, X]), null);
});

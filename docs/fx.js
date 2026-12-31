// 8-bit sprites and animations. Purely decorative: the game works without it.
(function () {
  const COLORS = { g: "#4a4a5a", k: "#14121f", s: "#f2b98a", h: "#6b3a1f", r: "#e53945", w: "#ffffff", b: "#2b59c3", y: "#ffd23f" };
  const HEAD = ["....hhhh....", "...hhhhhh...", "...hssss....", "...ssksk....", "...sssss....", "....sss....."];
  const RUN_A = [...HEAD, "..rrrrrr....", ".srrwwrrs...", ".s.rrrr.s...", "...bbbb.....", "..bb..bb....", ".ww....ww...", ".kk.....kk.."];
  const RUN_B = [...HEAD, "...rrrr.....", "..srwwrs....", "..srrrrs....", "...bbbb.....", "....bb......", "...wwww.....", "...kkkk....."];
  const CHEER = ["s...hhhh...s", "s..hhhhhh..s", "r..ssssss..r", "r..sksssk..r", ".r.sskkss.r.", "..r.ssss.r..",
    "..rrrrrrrr..", "...rrwwrr...", "...rrrrrr...", "...bbbbbb...", "..bb....bb..", "..ww....ww..", ".kk......kk."];
  const BALL = ["..kkkk..", ".kwwwwk.", "kwwkkwwk", "kwkkkkwk", "kwwkkwwk", "kkwwwwkk", ".kwkkwk.", "..kkkk.."];

  // Referee in black, arm down and then holding the card (c) up.
  const REF_TOP = ["...kkkk.....", "..kkkkkk....", "...ksss.....", "...ssksk....", "...sssss....", "....sss....."];
  const REF_LEGS = ["...kkkk.....", "...k..k.....", "...s..s.....", "...w..w.....", "..kk..kk...."];
  const REF_DOWN = [...REF_TOP, "..gggggg....", ".sggwwggs...", ".s.gggg.s...", "...gggg.....", ...REF_LEGS];
  const REF_UP = ["...kkkk..ccc", "..kkkkkk.ccc", "...ksss..ccc", "...ssksk.ccc", "...sssss..s.", "....sss..g..",
    "..gggggggg..", ".sggwwgg....", ".s.gggg.....", "...gggg.....", ...REF_LEGS];
  const SAD = ["............", "............", "....hhhh....", "...hhhhhh...", "...hhhhhh...", "...ssssss...",
    "..rrkssksrr.", ".srrrsskrrs.", ".s.rrrrrr.s.", "...bbbbbb...", "...bb..bb...", "...ww..ww...", "..kk....kk.."];

  function sprite(rows, scale) {
    const canvas = document.createElement("canvas");
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const ctx = canvas.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (!COLORS[c]) return;
      ctx.fillStyle = COLORS[c];
      ctx.fillRect(x, y, 1, 1);
    }));
    canvas.className = "sprite";
    canvas.style.width = canvas.width * scale + "px";
    canvas.setAttribute("aria-hidden", "true");
    return canvas;
  }

  const div = className => Object.assign(document.createElement("div"), { className });
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The strip under the title: a player dribbling back and forth.
  function dribbler(strip) {
    const runner = div("runner"), ball = div("ball");
    const a = sprite(RUN_A, 3), b = sprite(RUN_B, 3);
    b.classList.add("b");
    a.classList.add("a");
    ball.append(sprite(BALL, 2));
    runner.append(a, b, ball);
    strip.append(runner);
  }

  // Full-screen "MÅL!" with cheering players and pixel confetti. Tap to skip.
  function goal(mark) {
    const layer = div("goal " + mark);
    const text = div("goal-text");
    text.textContent = "MÅL!";
    const who = div("goal-who");
    who.textContent = mark + " vinder";
    const team = div("goal-team");
    team.append(sprite(CHEER, 5), sprite(CHEER, 7), sprite(CHEER, 5));
    layer.append(text, team, who);
    if (!calm()) for (let i = 0; i < 70; i++) {
      const bit = div("confetti");
      bit.style.left = Math.random() * 100 + "%";
      bit.style.background = [COLORS.y, COLORS.r, COLORS.w, "#4cc9f0"][i % 4];
      bit.style.animationDelay = Math.random() * 1.2 + "s";
      bit.style.animationDuration = 1.4 + Math.random() + "s";
      layer.append(bit);
    }
    const done = () => layer.remove();
    layer.onclick = done;
    setTimeout(done, 3200);
    document.body.append(layer);
  }

  // The referee books the player: red for a mistake, yellow for running out of time.
  function card(color) {
    COLORS.c = color === "red" ? COLORS.r : COLORS.y;
    const scene = div("card-scene"), ref = div("ref " + color), player = div("sad");
    const down = sprite(REF_DOWN, 7), up = sprite(REF_UP, 7);
    down.classList.add("down");
    up.classList.add("up");
    ref.append(down, up);
    player.append(sprite(SAD, 7));
    scene.append(ref, player);
    return scene;
  }

  const cheer = scale => sprite(CHEER, scale);

  window.FX = { dribbler, goal, card, cheer };
})();

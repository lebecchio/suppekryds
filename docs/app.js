(function () {
  const $ = id => document.getElementById(id);
  const game = Game.create(DATA);
  const TURN = 30;
  const FLAGS = {
    Danmark: "🇩🇰", Sverige: "🇸🇪", Norge: "🇳🇴", Island: "🇮🇸", "Færøerne": "🇫🇴", Finland: "🇫🇮", Holland: "🇳🇱",
    Tyskland: "🇩🇪", Polen: "🇵🇱", Nigeria: "🇳🇬", Ghana: "🇬🇭", USA: "🇺🇸", Australien: "🇦🇺", Brasilien: "🇧🇷",
    Kroatien: "🇭🇷", Bosnien: "🇧🇦", Senegal: "🇸🇳",
  };
  const saved = JSON.parse(localStorage.getItem("superliga-grid") || "{}");
  const score = saved.score || { X: 0, O: 0 };
  let starter = "O", grid, board, turn, over, cell, left, clock, placed;

  // Stored as what is switched off, so clubs added later start switched on.
  const offClubs = new Set(saved.offClubs || []), offNations = new Set(saved.offNations || []);
  const selection = () => ({
    countries: $("countriesOn").checked,
    clubs: DATA.clubs.map((c, id) => id).filter(id => !offClubs.has(DATA.clubs[id].name)),
    flags: game.nations.filter(n => !offNations.has(n)),
  });

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const save = () => localStorage.setItem("superliga-grid", JSON.stringify({ score, timer: $("timerOn").checked, countries: $("countriesOn").checked, sound: $("soundOn").checked,
    offClubs: [...offClubs], offNations: [...offNations] }));
  const title = cat => cat.type === "club" ? DATA.clubs[cat.id].name : cat.id;
  const at = i => [grid.rows[Math.floor(i / 3)], grid.cols[i % 3]];
  const open = () => board.map((c, i) => (c ? -1 : i)).filter(i => i >= 0);

  function head(cat) {
    const node = el("div", "head " + cat.type);
    node.setAttribute("role", "img");
    node.setAttribute("aria-label", title(cat));
    const club = cat.type === "club" && DATA.clubs[cat.id];
    if (!club) node.append(el("span", "flag", FLAGS[cat.id] || cat.id));
    else if (club.logo) {
      const img = el("img");
      img.src = club.logo;
      img.alt = "";
      node.classList.add("badge");
      node.append(img, el("span", "", club.name));
    } else {
      node.textContent = club.name;
      node.style.background = club.color;
    }
    return node;
  }

  function render() {
    const win = Game.winner(board);
    const nodes = [el("div"), ...grid.cols.map(head)];
    grid.rows.forEach((row, r) => {
      nodes.push(head(row));
      for (let i = r * 3; i < r * 3 + 3; i++) {
        const b = el("button", "cell");
        const mark = board[i];
        if (mark) {
          b.classList.add(mark.mark);
          if (win?.line.includes(i)) b.classList.add("win");
          if (i === placed) b.classList.add("new");
          b.append(el("b", "", mark.mark), el("span", "", mark.name));
        }
        b.disabled = over || !!mark;
        b.setAttribute("aria-label", `${title(at(i)[0])} og ${title(at(i)[1])}` + (mark ? `: ${mark.mark}, ${mark.name}` : ""));
        b.onclick = () => ask(i);
        nodes.push(b);
      }
    });
    $("board").replaceChildren(...nodes);
    placed = undefined; // animate a new mark only once
    for (const mark of ["X", "O"]) {
      const box = $("score" + mark);
      box.setAttribute("aria-label", `${mark}: ${score[mark]} point`);
      box.replaceChildren(el("span", "", mark), el("b", "", score[mark]));
    }
    $("pass").disabled = $("giveUp").disabled = over;
    status();
  }

  function status(message) {
    const timed = !over && $("timerOn").checked;
    $("clock").classList.toggle("on", timed);
    $("clock").classList.toggle("low", left <= 10);
    $("clock").firstChild.style.width = (100 * left) / TURN + "%";
    document.body.dataset.turn = over ? "" : turn; // colours the banner, board and score
    if (message) return ($("status").textContent = message);
    if (!over) $("status").textContent = `Din tur, ${turn}!` + ($("timerOn").checked ? ` · ${left} sek.` : "");
  }

  function startClock() {
    clearInterval(clock);
    left = TURN;
    if (!over && $("timerOn").checked) clock = setInterval(() => {
      if ($("start").open) return; // paused while the menu is open
      if (--left > 0) return status();
      verdict("Tiden er gået", [], null, "yellow");
    }, 1000);
    status();
  }

  function nextTurn() {
    turn = turn === "X" ? "O" : "X";
    startClock();
    render();
  }

  function newRound() {
    try {
      grid = game.grid(selection());
    } catch { // too little is switched on: send them to settings and keep the current grid
      if (!$("start").open) openMenu();
      if ($("settings").hidden) $("showSettings").click();
      return;
    }
    board = Array(9).fill(null);
    over = false;
    starter = starter === "X" ? "O" : "X";
    turn = starter;
    startClock();
    render();
  }

  function finish(message) {
    over = true;
    clearInterval(clock);
    render();
    status(message);
  }

  function ask(i) {
    cell = i;
    $("question").textContent = `${turn}: ${title(at(i)[0])} + ${title(at(i)[1])}`;
    $("query").value = "";
    suggest();
    $("answer").showModal();
    $("query").focus();
  }

  function suggest() {
    const query = $("query").value.trim();
    $("hits").replaceChildren(...game.search(query).map(i => {
      const li = el("li"), b = el("button", "", game.label(i));
      b.onclick = () => guess(i);
      li.append(b);
      return li;
    }));
  }

  function place(name) {
    board[cell] = { mark: turn, name };
    placed = cell;
    const win = Game.winner(board);
    if (win) {
      score[win.mark]++;
      save();
      finish(`${win.mark} vinder!`);
      Sound.fullTime();
      return FX.goal(win.mark);
    }
    if (!open().length) { // every square has answers, so only a full board is a draw
      Sound.fullTime();
      return finish("Uafgjort");
    }
    Sound.right();
    nextTurn();
  }

  function guess(i) {
    $("answer").close();
    const name = DATA.players[i][0];
    if (game.fits(i, ...at(cell))) return place(name);
    verdict("Forkert, øv!", [], () => place(name));
  }

  // accept: called if the group overrules a rejection, or null when there is nothing to overrule.
  function verdict(heading, lines, accept, card = "red") {
    clearInterval(clock);
    if ($("answer").open) $("answer").close();
    $("verdictTitle").textContent = heading;
    $("verdictTitle").classList.toggle("error", !lines.length);
    // No lines means a ruling (wrong or out of time), which gets the referee's card.
    $("verdictBody").replaceChildren(...(lines.length ? lines.map(t => el("p", "", t)) : [FX.card(card)]));
    $("verdictOk").textContent = over ? "OK" : "Næste tur";
    $("accept").hidden = !accept;
    $("verdictOk").onclick = () => { $("verdict").close(); if (!over) nextTurn(); };
    $("accept").onclick = () => { $("verdict").close(); accept(); };
    $("verdict").showModal();
    if (!lines.length) Sound.wrong();
  }

  $("verdict").addEventListener("cancel", e => e.preventDefault());
  $("query").oninput = suggest;
  $("close").onclick = () => $("answer").close();
  $("pass").onclick = nextTurn;
  $("giveUp").onclick = () => {
    if (!confirm("Giv op og se svarene?")) return;
    const lines = open().map(i => {
      const examples = game.answers(...at(i))
        .sort(() => Math.random() - 0.5).slice(0, 3).map(game.label);
      return `${title(at(i)[0])} + ${title(at(i)[1])}: ${examples.join(", ")}`;
    });
    finish("Opgivet");
    Sound.fullTime();
    verdict("Mulige svar", lines, null);
  };
  $("newGrid").onclick = () => {
    if (!over && board.some(Boolean) && !confirm("Start en ny plade?")) return;
    newRound();
  };
  $("reset").onclick = () => {
    if (!confirm("Nulstil stillingen?")) return;
    score.X = score.O = 0;
    save();
    render();
  };
  $("countriesOn").checked = saved.countries !== false;
  $("countriesOn").onchange = () => {
    if (!over && board.some(Boolean) && !confirm("Start en ny plade?")) {
      $("countriesOn").checked = !$("countriesOn").checked;
      return;
    }
    save();
    newRound();
  };
  $("timerOn").checked = !!saved.timer;
  $("timerOn").onchange = () => { save(); startClock(); };

  $("soundOn").checked = saved.sound !== false;
  Sound.mute(!$("soundOn").checked);
  $("soundOn").onchange = () => { Sound.mute(!$("soundOn").checked); Sound.unlock(); save(); };

  // The start screen opens first; later it doubles as the rules and menu.
  let started = false;
  function chip(off, key, name, art) {
    const b = el("button", "chip");
    b.setAttribute("aria-pressed", !off.has(key));
    b.setAttribute("aria-label", name);
    b.append(...art);
    b.onclick = () => {
      off.has(key) ? off.delete(key) : off.add(key);
      renderSettings();
    };
    return b;
  }

  function renderSettings() {
    $("clubChips").replaceChildren(...DATA.clubs.map(club => {
      const art = [el("span", "", club.name)];
      if (club.logo) art.unshift(Object.assign(el("img"), { src: club.logo, alt: "" }));
      return chip(offClubs, club.name, club.name, art);
    }));
    $("nationChips").replaceChildren(...Object.keys(FLAGS).filter(n => game.nations.includes(n))
      .map(n => chip(offNations, n, n, [el("span", "flag", FLAGS[n])])));
    let problem = "";
    try {
      game.grid(selection());
    } catch {
      problem = "Vælg flere klubber. Der kan ikke laves en plade med de valgte.";
    }
    $("settingsNote").textContent = problem || (started ? "Gælder fra næste plade." : "");
    $("settingsNote").classList.toggle("warn", !!problem);
    $("play").disabled = !!problem;
    save();
  }

  function preset(wanted) {
    offClubs.clear();
    DATA.clubs.forEach(club => { if (!wanted(club)) offClubs.add(club.name); });
    renderSettings();
  }
  $("presetCurrent").onclick = () => preset(club => club.current);
  $("presetAll").onclick = () => { offNations.clear(); preset(() => true); };
  $("showSettings").onclick = () => {
    const show = $("settings").hidden;
    $("settings").hidden = !show;
    $("showSettings").setAttribute("aria-expanded", show);
    if (show) { showRules(false); renderSettings(); }
  };

  function showRules(show) {
    if (show) {
      $("settings").hidden = true;
      $("showSettings").setAttribute("aria-expanded", false);
    }
    $("rules").hidden = !show;
    $("showRules").setAttribute("aria-expanded", show);
  }
  function openMenu() {
    $("settings").hidden = true;
    showRules(started);
    renderSettings(); // also disables "Nyt spil" if a saved selection is too narrow
    $("back").hidden = !started;
    $("start").showModal();
  }
  $("start").addEventListener("cancel", e => { if (!started) e.preventDefault(); });
  $("showRules").onclick = () => showRules($("rules").hidden);
  $("menu").onclick = openMenu;
  $("back").onclick = () => $("start").close();
  // "Nyt spil" is a new match from 0-0. "Ny plade" keeps the score.
  $("play").onclick = () => {
    const underway = started && (score.X || score.O || (!over && board.some(Boolean)));
    if (underway && !confirm("Start et nyt spil? Stillingen nulstilles.")) return;
    score.X = score.O = 0;
    save();
    started = true;
    $("start").close();
    Sound.unlock();
    newRound();
  };

  FX.dribbler($("pitch"));
  $("startArt").append(FX.cheer(5), FX.cheer(7), FX.cheer(5));
  openMenu();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
})();
